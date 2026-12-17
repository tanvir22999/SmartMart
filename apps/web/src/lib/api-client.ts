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

const ACCESS_TOKEN_STORAGE_KEY = 'sm_access';

function readStoredAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

let accessToken: string | null = readStoredAccessToken();
let currentLocale: Locale = 'bn';

export const tokenStore = {
  get: () => accessToken,
  set: (token: string | null) => {
    accessToken = token;
    if (typeof window === 'undefined') return;
    try {
      if (token) window.localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token);
      else window.localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
    } catch {
      // Storage may be unavailable in privacy-restricted browser contexts.
    }
  },
};

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === ACCESS_TOKEN_STORAGE_KEY) accessToken = event.newValue;
  });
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

const configuredApiBase =
  (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL) ||
  'http://localhost:3001/api/v1';
const normalizedApiBase = configuredApiBase.replace(/\/+$/, '');
const API_BASE = normalizedApiBase.endsWith('/api/v1')
  ? normalizedApiBase
  : `${normalizedApiBase}/api/v1`;

export const API_ORIGIN = new URL(API_BASE).origin;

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
 * Coordinate refreshes across tabs as well as within this module instance.
 * The Web Lock ensures only one tab rotates the shared HttpOnly refresh cookie;
 * a waiting tab reuses the access token persisted by the tab that won the lock.
 */
function refreshAccessToken(observedToken: string | null): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const refreshUnderLock = async () => {
        const latestToken = readStoredAccessToken();
        if (latestToken && latestToken !== observedToken) {
          tokenStore.set(latestToken);
          return true;
        }
        return performRefresh();
      };

      if (typeof navigator !== 'undefined' && navigator.locks?.request) {
        return navigator.locks.request('smartmart-auth-refresh', refreshUnderLock);
      }
      return refreshUnderLock();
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

  const requestAccessToken = tokenStore.get();
  let response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: buildHeaders(),
    body: serializedBody,
    credentials: 'include',
  });

  if (response.status === 401 && !skipAuthRefresh) {
    const refreshed = await refreshAccessToken(requestAccessToken);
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
    const errObj = json?.error ?? json ?? {};
    throw new ApiError(response.status, {
      code: errObj.code,
      message:
        (Array.isArray(errObj.message) ? errObj.message.join(', ') : errObj.message) ||
        `Request failed (${response.status})`,
      details: errObj.details,
      requestId: json?.requestId ?? response.headers.get('x-request-id') ?? undefined,
    });
  }

  return (json?.data ?? json) as T;
}
