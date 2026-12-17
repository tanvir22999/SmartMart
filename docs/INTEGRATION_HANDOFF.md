# SmartMart Integration Review Handoff

Branch: `integration/phase1-review-fixes`
Base: `main` at `ddd94ce6ef3f5a91df36658ce622f6bdd418994d`
Latest integration commit before this handoff: `f38922db41344cce7534ad6cbb44bf075b812136`

## Purpose

This branch consolidates selected code from PR #5 (auth hardening), PR #6 (catalogue/listings), and PR #7 (verification web/API alignment), with targeted fixes. PR #3 is intentionally excluded because it is stacked on the older business-verification branch and duplicates onboarding/auth work.

Do not merge to main without a full local test run and human review. Do not close or merge the source PRs as part of continuing this work.

## Changes integrated

- PR #5 auth controller, cookie helpers, CORS/API prefix middleware, environment example, offline-safe font/layout changes, and related package changes.
- Removed `refreshToken` from login and refresh JSON responses while retaining HttpOnly cookie setting.
- Added E2E assertions that login/refresh JSON do not expose the refresh token.
- Password verification now happens before returning the distinct pending-verification response, reducing account-state disclosure to callers without the correct password.
- Refresh JWTs are signed before the one-time database hash rotation, avoiding consuming the current refresh token before signing succeeds.
- PR #7 verification upload/review UI, API client and tests; admin document opening now creates a blank tab synchronously before awaiting the protected URL.
- PR #6 catalogue APIs, seller listing APIs, frontend catalogue screens, migration and schema.
- Catalogue fixes: compare distinct product IDs rather than variant IDs; honor both `inStock=true` and `inStock=false`; calculate nearest distance only from active branches with available inventory; validate category attribute type and product-vs-variant placement when publishing/reactivating; revalidate attributes when reactivating; allow archived listings to appear in the explicit archived filter; make product approval a conditional update inside a transaction.
- Stock movement history: Prisma relation and migration now use RESTRICT for inventory deletion; append-only trigger blocks both UPDATE and DELETE.

## Important items still requiring work/review

1. Run formatting, lint, API/web type-checks, unit tests, production build, and both E2E suites against a disposable `TEST_DATABASE_URL`.
2. Run Prisma migration status and schema drift checks on a fresh disposable PostgreSQL database. Never use a production or personal database for E2E.
3. Verify all configured deployment values of `NEXT_PUBLIC_API_URL`. Client now normalizes an API origin to `/api/v1`; verify local, preview and production routing and cookie path.
4. Review refresh-token family revocation/reuse handling, token TTL configuration (auth service currently uses fixed 15m/7d values in parts), logout behavior, and session cleanup.
5. Review Resend delivery failure semantics. `EmailOtpService.sendOtpEmail` returns false on failure; registration/resend currently do not surface delivery failure to the user. Confirm production behavior and safe retry/resend UX.
6. Review OTP rate limiting and ensure no OTP values are logged in production.
7. Catalogue offer highlights: `deliveryCharge` is currently null; `LOWEST_TOTAL` cannot be meaningful until delivery cost is sourced. `BEST_RATED` requires real rating/review data and query support.
8. Verify seller product-creation UI exposes category-defined dynamic attributes; required attributes may otherwise prevent publishing.
9. Upload metadata cleanup/expiry remains unresolved. Do not delete pending uploads on an arbitrary age until a documented upload TTL and client behavior are agreed. Consider an explicit expiresAt and cleanup job plus tests.
10. Verify append-only stock history migration on an existing disposable database, not just a fresh schema.
11. Check catalogue admin audit behavior and concurrency with real DB tests.
12. Refresh concurrency must be tested with parallel 401 requests in a browser/client test; single-flight logic has been added but not independently executed here.

## Source branch provenance

- PR #5: `feature/phase1-auth-hardening`
- PR #6: `feature/phase1-catalogue`
- PR #7: `feature/phase1-web-api-alignment`
- PR #3 intentionally not integrated.

## Instructions for Claude continuation

Continue from this branch, not from an old source PR branch. First inspect `git status`, `git log`, and the complete diff against `origin/main`. Do not reset, force-push, merge, or overwrite untracked user files. Run tests in small batches against a disposable database. Fix the outstanding items above, add regression tests for every behavior change, update the SRS implementation matrix with only verified evidence, then commit and push to this same branch. Do not merge to main until the user explicitly approves.
