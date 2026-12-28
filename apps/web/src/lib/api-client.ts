export type Locale = 'bn' | 'en';

export interface ApiErrorPayload {
  code?: string;
  message: string;
  details?: Array<{ field?: string; message?: string }>;
  requestId?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: ApiErrorPayload['details'];
  readonly requestId?: string;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.status = status;
    this.code = payload.code;
    this.details = payload.details;
    this.requestId = payload.requestId;
  }
}

let accessToken: string | null = null;
let currentLocale: Locale = 'bn';

export const tokenStore = {
  get: () => accessToken,
  // SRS NFR-SEC: access tokens stay in memory and are never persisted in browser storage.
  set: (token: string | null) => {
    accessToken = token;
  },
};

// Remove the legacy localStorage token left by earlier client versions.
if (typeof window !== 'undefined') {
  try {
    window.localStorage.removeItem('sm_access');
    window.localStorage.removeItem('sm_refresh');
  } catch {
    // Storage may be unavailable in privacy-restricted browser contexts.
  }
}

export const localeStore = {
  get: () => currentLocale,
  set: (locale: Locale) => {
    currentLocale = locale;
  },
};

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  idempotencyKey?: string;
  skipAuthRefresh?: boolean;
}

// Browser requests use the same-origin Next.js proxy by default. A direct API
// origin remains available for deployments that intentionally opt out of it.
const configuredApiBase =
  (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL?.trim()) ||
  '/api/v1';
const normalizedApiBase = configuredApiBase.replace(/\/+$/, '');
const API_BASE = normalizedApiBase;
const browserOrigin =
  typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
export const API_ORIGIN = new URL(API_BASE, browserOrigin).origin;

let refreshInFlight: Promise<boolean> | null = null;

async function performRefresh(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Accept-Language': currentLocale },
    });
    if (!response.ok) {
      tokenStore.set(null);
      return false;
    }
    const data = await response.json().catch(() => null);
    const nextToken = data?.data?.accessToken ?? data?.accessToken ?? null;
    tokenStore.set(nextToken);
    return Boolean(nextToken);
  } catch {
    tokenStore.set(null);
    return false;
  }
}

/**
 * Coordinate refreshes across tabs with the browser Web Locks API. Each tab
 * refreshes after acquiring the lock, using the latest shared HttpOnly cookie;
 * access tokens never need to be persisted or copied between tabs.
 */
function refreshAccessToken(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      if (typeof navigator !== 'undefined' && navigator.locks?.request) {
        return navigator.locks.request('smartmart-auth-refresh', () => performRefresh());
      }
      return performRefresh();
    })();
  }

  const pending = refreshInFlight;
  return pending.finally(() => {
    if (refreshInFlight === pending) refreshInFlight = null;
  });
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { body, idempotencyKey, skipAuthRefresh, headers, ...rest } = options;

  const buildHeaders = (): Headers => {
    const h = new Headers(headers);
    h.set('Accept-Language', currentLocale);
    if (accessToken && !h.has('Authorization')) {
      h.set('Authorization', `Bearer ${accessToken}`);
    }
    if (idempotencyKey) {
      h.set('Idempotency-Key', idempotencyKey);
    }
    if (body instanceof Blob) {
      // Raw file upload: send the file's own type, not JSON.
      h.set('Content-Type', body.type || 'application/octet-stream');
    } else if (body !== undefined && !(body instanceof FormData) && !h.has('Content-Type')) {
      h.set('Content-Type', 'application/json');
    }
    return h;
  };

  const serializedBody =
    body === undefined || body instanceof FormData || body instanceof Blob
      ? (body as BodyInit | undefined)
      : JSON.stringify(body);

  let response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: buildHeaders(),
    body: serializedBody,
    credentials: 'include',
  });

  if (response.status === 401 && !skipAuthRefresh) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      response = await fetch(`${API_BASE}${path}`, {
        ...rest,
        headers: buildHeaders(),
        body: serializedBody,
        credentials: 'include',
      });
    }
  }

  const json = await response.json().catch(() => null);

  if (!response.ok) {
    // NestJS sends `error` as a category string beside `message`; only an object is an envelope.
    const errObj = (typeof json?.error === 'object' ? json.error : null) ?? json ?? {};
    throw new ApiError(response.status, {
      code: errObj.code,
      message:
        (Array.isArray(errObj.message) ? errObj.message.join(', ') : errObj.message) ||
        `Request failed (${response.status}) [${(rest.method ?? "GET").toUpperCase()} ${path}]`,
      details: errObj.details,
      requestId: json?.requestId ?? response.headers.get('x-request-id') ?? undefined,
    });
  }

  return (json?.data ?? json) as T;
}
