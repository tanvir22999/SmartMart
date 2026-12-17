# Development handoff

## Update, 17 December 2026: product catalogue and seller listings

- Branch: `feature/phase1-catalogue` (from `main` at `968188c`). PR #3 is superseded and must not be merged. PR #5 (`feature/phase1-auth-hardening`) is separate and not merged. `feature/phase1-web-api-alignment` (fixes the seller verification and admin queue screens to use the real API) is pushed but has no PR yet.
- Done: catalogue schema and migration, public search / product / offers / compare / brands APIs, seller listing APIs, admin brand / category / attribute / product-approval APIs, customer screens (`/search`, `/products/[id]`, `/compare`), seller screen (`/seller/listings`), homepage now reads live data.
- Not done: product images and videos (FR-SEL-008), stock adjust / write-off / history (Phase 2), delivery info and charges, ratings and reviews, shop pages and nearby shops, admin screens for categories / brands / product approval, plan limits.

### Database impact (migration `20261216130000_add_catalogue`)

Additive only: 9 new tables (`Brand`, `Attribute`, `Product`, `ProductVariant`, `Synonym`, `Listing`, `PriceHistory`, `Inventory`, `StockMovement`), 5 enums, indexes, foreign keys, CHECK constraints, an append-only trigger on `StockMovement`, 13 seed synonyms, and `CREATE EXTENSION IF NOT EXISTS pg_trgm`. No existing table is altered, and there is no DROP, DELETE, TRUNCATE or UPDATE. The SQL was written by hand and applied with `psql` to a disposable local database; Prisma's schema engine could not be downloaded in the cloud container, so `prisma migrate deploy` and the drift check were not run. Run `npx prisma migrate deploy` on your own database after reading the file. `pg_trgm` needs a role allowed to create extensions.

### Verification (cloud container, PostgreSQL 16)

| Check | Result |
|---|---|
| API `tsc --noEmit`, `npm run build` | Passed |
| API unit tests (`vitest run`) | 35 passed |
| `test/catalogue.e2e-spec.ts` with `TEST_DATABASE_URL` | 14 passed |
| Other e2e files | Passed; `app.e2e-spec.ts` fails when only `TEST_DATABASE_URL` is set because it needs `DATABASE_URL` (existing) |
| Web `vitest run` | 15 passed (6 existing, 9 new) |
| Web `tsc --noEmit`, `eslint src` | Passed |
| Web `next build` | Not run successfully: Google Fonts is unreachable here. Fixed in PR #5 (self-hosted font). |
| Browser check of the new screens against the API | Not done |

API paths are available under `/api/v1` and unprefixed. Seller screens need a signed-in business account; reload sign-in uses the refresh cookie from PR #5.

### Resume

```
git checkout feature/phase1-catalogue
pg_ctlcluster 16 main start    # local cluster, db smartmart_dev
export DATABASE_URL=postgresql://smartmart:smartmart@127.0.0.1:5432/smartmart_dev
export TEST_DATABASE_URL=$DATABASE_URL PRISMA_SCHEMA_ENGINE_BINARY=/bin/true
cd apps/api && npx vitest run && npx vitest run --config ./vitest.config.e2e.ts test/catalogue.e2e-spec.ts
cd ../.. && npx vitest run --root apps/web
```

### Next task

Merge order suggestion: PR #5, then `feature/phase1-web-api-alignment`, then this branch. Then run the whole flow in a browser (register seller, verify as admin, add listing, search and compare as customer), add admin screens for product approval and categories, then product images (FR-SEL-008).

---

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
