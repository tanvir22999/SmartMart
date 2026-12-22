import type { CookieOptions, Request } from 'express';

export const REFRESH_COOKIE = 'smartmart_refresh';

const DEFAULT_ACCESS_TTL_SECONDS = 15 * 60;
const DEFAULT_REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60;

function readPositiveTtl(value: string | undefined, fallback: number): number {
  if (!value || !/^[0-9]+$/.test(value)) return fallback;
  const seconds = Number(value);
  return Number.isSafeInteger(seconds) && seconds > 0 ? seconds : fallback;
}

/** SRS FR-CUS-002: 15-minute access tokens by default. */
export function accessLifetimeSeconds(): number {
  return readPositiveTtl(process.env.JWT_ACCESS_TTL, DEFAULT_ACCESS_TTL_SECONDS);
}

/** SRS FR-CUS-002: 30-day rotating refresh tokens by default. */
export function refreshLifetimeSeconds(): number {
  return readPositiveTtl(process.env.JWT_REFRESH_TTL, DEFAULT_REFRESH_TTL_SECONDS);
}

export function refreshCookieOptions(): CookieOptions {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    path: '/auth',
  };
}

export function refreshLifetimeMs(): number {
  return refreshLifetimeSeconds() * 1000;
}

export function readRefreshCookie(request: Request): string | undefined {
  const prefix = `${REFRESH_COOKIE}=`;
  return request.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);
}

