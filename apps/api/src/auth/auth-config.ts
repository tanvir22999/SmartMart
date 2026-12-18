const DEFAULT_ACCESS_TTL_SECONDS = 15 * 60;
const DEFAULT_REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;
const DEFAULT_REUSE_GRACE_SECONDS = 10;

function readSeconds(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    // Fail fast instead of silently signing tokens that never expire or expire at once.
    throw new Error(`${name} must be a whole number of seconds between ${min} and ${max}.`);
  }
  return value;
}

/** Single source for token lifetimes, so JWTs, sessions and the cookie agree. */
export function getAuthTtls() {
  const accessSeconds = readSeconds('JWT_ACCESS_TTL', DEFAULT_ACCESS_TTL_SECONDS, 60, 24 * 60 * 60);
  const refreshSeconds = readSeconds('JWT_REFRESH_TTL', DEFAULT_REFRESH_TTL_SECONDS, 300, 90 * 24 * 60 * 60);
  if (refreshSeconds <= accessSeconds) {
    throw new Error('JWT_REFRESH_TTL must be longer than JWT_ACCESS_TTL.');
  }
  return { accessSeconds, refreshSeconds };
}

/**
 * Two requests may present the same refresh token at nearly the same time (two
 * tabs, a retry). Inside this window the loser is rejected without revoking the
 * session; after it, a repeated token is treated as theft and the session ends.
 */
export function getReuseGraceSeconds(): number {
  return readSeconds('REFRESH_REUSE_GRACE_SECONDS', DEFAULT_REUSE_GRACE_SECONDS, 0, 60);
}
