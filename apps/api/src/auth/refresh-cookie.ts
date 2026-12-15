import type { CookieOptions, Request } from 'express';

export const REFRESH_COOKIE = 'smartmart_refresh';

export function refreshCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/v1/auth',
  };
}

export function refreshLifetimeMs(): number {
  return Number(process.env.JWT_REFRESH_TTL ?? 604800) * 1000;
}

export function readRefreshCookie(request: Request): string | undefined {
  const prefix = `${REFRESH_COOKIE}=`;
  return request.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);
}
