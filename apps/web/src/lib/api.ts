const BASE =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';

export type User = { id: string; name: string; roles: string[] };

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

// The access token stays in memory. The refresh token is an HttpOnly cookie
// that page scripts cannot read.
let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;

async function send(path: string, method: string, body?: unknown) {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  try {
    return await fetch(`${BASE}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'network');
  }
}

/** One refresh at a time, because each refresh token works only once. */
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    const response = await send('/auth/refresh', 'POST', {});
    if (!response.ok) {
      accessToken = null;
      return false;
    }
    accessToken = (await response.json()).accessToken;
    return true;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function api<T>(
  path: string,
  method: 'GET' | 'POST' = 'GET',
  body?: unknown,
): Promise<T> {
  let response = await send(path, method, body);

  if (response.status === 401 && accessToken && (await refreshSession())) {
    response = await send(path, method, body);
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, String(data?.message ?? ''));
  }
  return data as T;
}

export async function signIn(identifier: string, password: string) {
  accessToken = null;
  const result = await api<{ accessToken: string; user: User }>(
    '/auth/login',
    'POST',
    { identifier, password },
  );
  accessToken = result.accessToken;
  return result.user;
}

export async function signOut() {
  await api('/auth/logout', 'POST', {});
  accessToken = null;
}
