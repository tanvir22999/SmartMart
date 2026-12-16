# Development handoff

## Current state (14 December 2026)

- Branch: `feature/phase1-business-verification`, stacked on `feature/phase1-seller-business` (PR #1). Neither is merged; `main` is untouched. Merge PR #1 first.
- Requirement status: see `IMPLEMENTATION_STATUS.md`. No requirement is complete end to end yet, because the web app has no screens.

## Done on this branch

- SRS audit.
- FR-SEL-001 backend: business registration, draft shop and primary branch, Business role, seller agreement consent.
- Category list with initial categories (part of FR-ADM-010).
- `/api/v1` base path (old paths still work).
- `/health/database` no longer returns database error details.
- FR-SEL-002 and FR-ADM-007 backend: private uploads, verification submission, admin decision, audit log. Migration `20261214140000_add_business_verification`.

Main files: `prisma/schema.prisma`, `prisma/migrations/20261214130000_add_seller_business/`, `apps/api/src/{seller,categories,common}/`, `apps/api/src/configure-app.ts`.

## Verification

Run in a cloud Linux container with PostgreSQL 16:

| Check | Result |
|---|---|
| `tsc --noEmit` and `npm run build` (API) | Passed |
| `npm test` | 21 passed |
| `npm run test:e2e` with `TEST_DATABASE_URL` | 15 passed |
| `npm run lint` (API) | Passed, 1 existing warning (`resend-otp.dto.ts`) |
| `prisma validate` and `prisma generate` | Passed |
| Migration SQL applied with `psql` after the earlier migrations | Passed |
| `prisma migrate deploy`, `status`, drift check | **Not run** (Prisma schema engine download blocked) |
| Web production build | **Failed** in the container only: Google Fonts is blocked |
| Web lint | Passed |

The migration SQL was written by hand, so check it on your machine before merging.

## Resume commands (PowerShell)

```powershell
git fetch origin
git switch feature/phase1-business-verification
npm install; cd apps/api; npm install; cd ../web; npm install; cd ../..
npx prisma migrate deploy
npx prisma generate
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script   # expect an empty migration
cd apps/api; npm test
```

## Known issues

- OTPs are only printed to the server console; no email or SMS delivery.
- Registration and OTP resend reveal whether an account exists; no rate limit on them.
- Refresh token is returned in the response body, not an HttpOnly cookie, and reuse does not revoke the session.
- Suspended users are told to verify their account.
- API errors use NestJS defaults, not the SRS error envelope.

## Exact next task

1. Web foundation in `apps/web` (read `apps/web/AGENTS.md` and the bundled Next.js docs first): self-hosted fonts including Bangla (this also fixes the build where Google Fonts is blocked), Bangla and English messages, API client with CORS on the API, then register, verify, sign in, business registration, document upload and admin review screens.
2. Then catalogue and listings: FR-ADM-010/011, FR-SEL-006 to 009, followed by search and comparison (FR-CUS-008 to 018, FR-ADD-001).

## Needed later from the owner

PostGIS in PostgreSQL (map search, FR-CUS-016), email and SMS provider accounts, production file storage, Applink credentials, Gemini API key, payment merchant approval.
