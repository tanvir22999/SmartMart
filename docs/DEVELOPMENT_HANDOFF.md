# Development handoff

## Current state (16 December 2026)

- `main` at `968188c` already contains PRs #1, #2 and #4: seller business registration, business verification (API) and a second web implementation (marketplace homepage, onboarding, seller verification forms, admin review queue, web tests) written in another session.
- This branch, `feature/phase1-auth-hardening`, starts from that `main`. It adds only what `main` lacked:
  - Refresh token in an HttpOnly SameSite=Strict cookie, accepted by `/auth/refresh` and `/auth/logout` without a request body (the `main` web client already calls them that way).
  - CORS limited to `WEB_ORIGIN`, with credentials.
  - Self-hosted Bengali font in `layout.tsx` (the Google Fonts import broke the production build without internet access).
- PR #3 (`feature/phase1-web-onboarding`) is **superseded**: its web pages duplicate the ones on `main`. Its API changes are re-applied here. Please close PR #3 without merging; I did not close it or delete the branch.
- The web screens on `main` have **not been audited by me**. Their statuses in `IMPLEMENTATION_STATUS.md` are unchanged until they are checked (including whether their API paths and response shapes match the API; the client expects an optional `data` envelope the API does not use).

## Verification (cloud container, PostgreSQL 16)

| Check | Result |
|---|---|
| API type check and build | Passed |
| API unit tests | 26 passed |
| API end-to-end tests (`TEST_DATABASE_URL`) | 16 passed (includes cookie rotation, reuse and logout) |
| API lint | Passed |
| Web build, type check, lint | Passed |
| Web unit tests (vitest) | 5 passed |
| Web Playwright test (`apps/web/e2e`) | **Not run** |
| Real-browser sign-up flow | Passed earlier against my own pages, not against the `main` pages |
| `prisma migrate deploy` and drift check | **Not run** (Prisma engine download blocked here); migrations were applied by hand with `psql` |

## Resume commands (PowerShell)

```powershell
git fetch origin
git switch feature/phase1-auth-hardening
npm install; cd apps/api; npm install; cd ../web; npm install; cd ../..
npx prisma migrate deploy
npx prisma generate
cd apps/api; npm test
```

## Known issues

- OTP delivery: check `email-otp.service.ts` on `main`; SMS is still console only.
- Registration and OTP resend reveal whether an account exists; no rate limit on them.
- Reuse of an old refresh token revokes only that token, not the whole session family.
- Suspended users are told to verify their account.
- API errors use NestJS defaults, not the SRS error envelope.

## Exact next task

1. Audit the `main` web screens against the API (run the Playwright test with both servers up) and update `IMPLEMENTATION_STATUS.md`.
2. Catalogue and listings: FR-ADM-010/011, FR-SEL-006 to 009, then search and comparison (FR-CUS-008 to 018, FR-ADD-001), to reach the Phase 1 goal.

## Needed later from the owner

PostGIS in PostgreSQL (map search, FR-CUS-016), email and SMS provider accounts, production file storage, Applink credentials, Gemini API key, payment merchant approval.
