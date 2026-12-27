import { SetMetadata } from '@nestjs/common';

export type RateLimitPolicy =
  | 'PUBLIC_READ'
  | 'USER_WRITE'
  | 'PROTECTED_GET'
  | 'EXEMPT'
  | 'MESSAGE'
  | 'AI';

export const RATE_LIMIT_POLICY_KEY = 'smartmart_rate_limit_policy';

/**
 * SRS §12.10 proposed starting values.
 * MESSAGE and AI hooks are defined for future feature modules; no fake endpoints exist.
 */
export const RATE_LIMIT_LIMITS = {
  PUBLIC_READ: { limit: 120, windowMs: 60_000 },
  USER_WRITE: { limit: 60, windowMs: 60_000 },
  MESSAGE: { limit: 30, windowMs: 60_000 },
  AI: { limit: 10, windowMs: 60_000 },
} as const;

export const RateLimit = (policy: RateLimitPolicy) =>
  SetMetadata(RATE_LIMIT_POLICY_KEY, policy);
