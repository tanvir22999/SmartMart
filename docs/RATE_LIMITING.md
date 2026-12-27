# SmartMart Rate Limiting (NFR-SEC-04 / SRS §12.10)

> **Production enforcement status:** **Disabled by default** (`RATE_LIMIT_ENABLED=0`). Do **not** enable in production until Owner runtime verification of client IP forwarding (`TRUST_PROXY`) on a Vercel preview deployment is complete.

## SRS §12.10 Coverage Matrix

| Requirement / Group | SRS Limit | Implementation | Status |
|---|---|---|---|
| **Login** (`POST /auth/login`, `POST /admin/auth/login`) | 5 / 15 min per account AND IP | `LoginAttemptService` + `AuthService.login`: `401` invalid credentials, `423 ACCOUNT_LOCKED`, `429 RATE_LIMITED` + `Retry-After`. Successful login clears only `ACCOUNT`. | `PARTIALLY_VERIFIED` |
| **Password forgot** (`POST /auth/password/forgot`) | 5 / 15 min per account AND IP *(SRS §12.10)* | `PasswordService.requestReset`: checks IP before account (prevents throttled IPs from consuming an account's bucket), `202` generic response (known/unknown identical), `429 RATE_LIMITED` + `Retry-After`, 60 s cooldown. | `PARTIALLY_VERIFIED` |
| **Password reset** (`POST /auth/password/reset`) | 5 / 15 min per account AND IP *(SRS §12.10)* | `PasswordService.resetPassword`: checks IP before account, `204` success, `400` invalid, `410 CODE_EXPIRED`, `429 RATE_LIMITED` + `Retry-After`. | `PARTIALLY_VERIFIED` |
| **OTP send** (`POST /auth/register`, `POST /auth/resend-otp`) | 5 / hour per phone | `AuthService.resendOtp`: shared 5/hr counter across `PHONE` and `PHONE_CHANGE` per normalized phone, 60 s cooldown, `Retry-After`. Email OTPs excluded from SMS bucket. | `PARTIALLY_VERIFIED` |
| **OTP verify** (`POST /auth/verify-otp`) | `200`, `400`, `410`, `429` | `AuthService.verifyOtp`: `200` success, `400` invalid, `410 CODE_EXPIRED`, `429 RATE_LIMITED`. Normalizes `pendingEmail`/`pendingPhone`. | `PARTIALLY_VERIFIED` |
| **Daily platform SMS cap** | Daily cap (no numeric value in SRS) | Not implemented — **requires explicit Owner numeric decision and SMS provider**. | `BLOCKED` |
| **Search & public reads** (`GET` catalogue/categories, **`POST /compare`**) | 120 / min per IP *(SRS §12.10)* | `RateLimitGuard` + `@RateLimit('PUBLIC_READ')` (opt-in `RATE_LIMIT_ENABLED=1`). | `PARTIALLY_VERIFIED` |
| **Authenticated writes** | 60 / min per verified user *(SRS §12.10)* | `RateLimitGuard` + `@RateLimit('USER_WRITE')` keyed by verified JWT `sub` + active session (ignores body `userId`; revoked sessions never consume a user bucket). | `PARTIALLY_VERIFIED` |
| **Protected GET routes** (`PROTECTED_GET`) | **Owner-approved extension (NOT in SRS §12.10):** 120 / min per verified user; 120 / min per IP fallback for unauthenticated, forged-token, or revoked-session requests | `RateLimitGuard` + `@RateLimit('PROTECTED_GET')` verifying JWT `sub` + `sid` + active `userSession` for an `ACTIVE` user. Preserves `AuthGuard`, `RolesGuard`, `AdminMfaGuard`. | `PARTIALLY_VERIFIED` |
| **Anonymous write endpoints** (`/auth/register`, `/auth/resend-otp`, `/auth/verify-otp`, `/auth/refresh`, `/auth/logout`) | Not defined in SRS 60/min/user rule | No invented fallback policy. **Requires Owner policy decision.** | `BLOCKED` |
| **Messages** | 30 / min per user | Reusable `MESSAGE` policy constant in `rate-limit.decorator.ts`; routes do not exist yet. | `BLOCKED` |
| **AI requests** | 10 / min + plan quota | Reusable `AI` policy constant in `rate-limit.decorator.ts`; routes do not exist yet. | `BLOCKED` |

## Architecture & Counter Design

- **Backing store:** Existing `LoginAttempt` Prisma model (no new models, migrations, or Redis).
- **Keying:** `HMAC-SHA256(LOGIN_ATTEMPT_SECRET, "<scope>:<value>")` stored as 64-char hex `keyHash`. Raw IPs, emails, phones, and user IDs are never persisted or logged.
- **Atomicity:** Single PostgreSQL `INSERT ... ON CONFLICT ("keyHash") DO UPDATE ... RETURNING` fixed-window update shared across API instances.
- **Failure mode:** Fails closed (`503 RATE_LIMIT_UNAVAILABLE`) when counter persistence fails or `LOGIN_ATTEMPT_SECRET` is missing/short.
- **Fixed-window boundary note:** Up to 2× limit can occur briefly across an exact window boundary (standard fixed-window trade-off documented without adding Redis).
- **DB cost:** When `RATE_LIMIT_ENABLED=1`, classified requests add 1 DB round-trip (`consumeRateLimit`).
- **Cleanup:** Reuses `SessionCleanupService` (24-hour retention on `LoginAttempt.updatedAt` and `VerificationCode.createdAt`). Note: startup cleanup and in-process daily `setInterval` are **not** durable schedules in serverless deployments.

## Proxy / Client IP Validation (Owner Preview Checklist)

- `configure-app.ts` sets `trust proxy` to `1` **only** when `TRUST_PROXY=1`; default ignores client-supplied `X-Forwarded-For`.
- Local Supertest tests **cannot** prove Vercel proxy-hop behavior.
- Before setting `RATE_LIMIT_ENABLED=1` on Vercel:
  1. Deploy a preview build with `RATE_LIMIT_ENABLED=0` and inspect which hop populates `request.ip`.
  2. Confirm injecting a forged leading `X-Forwarded-For` value does not change the rate-limit bucket.
  3. Confirm two distinct client networks receive distinct buckets and IPv4-mapped IPv6 (`::ffff:x.x.x.x`) normalizes consistently.

## Remaining Owner Decisions

1. Numeric value and provider for the **daily platform SMS cap**.
2. Rate-limit policy for **anonymous write endpoints** (`/auth/register`, `/auth/resend-otp`, `/auth/verify-otp`, `/auth/refresh`, `/auth/logout`).
3. PostGIS-enabled disposable database (or CI Testcontainer) for running `TC-NFR-SEC-04` and `password-recovery.e2e-spec.ts` fresh + reused DB suites.
4. Preview verification of `TRUST_PROXY` before enabling `RATE_LIMIT_ENABLED=1`.
