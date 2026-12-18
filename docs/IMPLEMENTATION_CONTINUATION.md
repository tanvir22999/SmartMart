# SmartMart implementation continuation

Review timestamp: 18 December 2026 (Asia/Dhaka)

## Git state
- Repository: `tanvir22999/SmartMart`
- Latest main SHA: `81994b5eaeadebcafc4b42e9884072719401a532`
- Current branch: `feature/fr-adm-001-admin-mfa-dashboard`
- Current branch code sync commit: `a40dab890409fedfc644ee895571b0cf5272b3f6`
- PR: [#31](https://github.com/tanvir22999/SmartMart/pull/31), OPEN / DRAFT, base `main`, mergeable true at last API check.
- Latest CI: [run 50308010308](https://github.com/tanvir22999/SmartMart/actions/runs/50308010308), was IN PROGRESS at last check. Previous PR31 code CI [50299136142](https://github.com/tanvir22999/SmartMart/actions/runs/50299136142) succeeded before syncing #32/#33.
- No force push. Sync commit parent order: current main first parent, previous PR31 head second parent.

## Completed / merged
- PR #22 branch hours/discovery
- PR #23 shared bilingual UI/admin product review
- PR #24 customer profile/contact
- PR #26 profile shell
- PR #27 public schema RLS lockdown
- PR #28 listing media foundation
- PR #29 legacy listing-media fallback
- PR #30 customer address book
- PR #32 nearby-shop Leaflet multi-pin map (CI run 50299431938 SUCCESS)
- PR #33 server-priced persistent cart (CI run 50299987003 SUCCESS)

Do not duplicate PR #32 map or PR #33 cart.

## Current PR #31 changes / traceability
- FR-ADM-001 — PARTIAL: admin login, TOTP enrollment/verification, encrypted secret, replay protection, recovery code hashes, lockout, 30m idle session gate; Super Admin identity-verified reset remains.
- FR-ADM-002 — PARTIAL: currently available customer/seller/catalogue counts; metrics for orders, payments, revenue, complaints and reports absent until models/workflows exist.
- Added current-main sync preserving address/cart schema, Cart navigation and localization.
- Added RLS and anon/authenticated privilege revocation on AdminMfa.
- Corrected recent-active seller query and added AdminService regression test.
- Exact changed files are in PR #31's 29-file compare; new regression file: `apps/api/src/admin/admin.service.spec.ts`.

## Files in latest code change
- PR31 feature set: `.env.example`, Admin auth/MFA/dashboard API/controllers/service/DTO/tests, auth module exports, business-verification/catalogue E2E fixture updates, admin login/dashboard web routes/components, translations, SiteHeader, Prisma schema and MFA migration.
- New sync fixes: merged current `prisma/schema.prisma`, preserved current main `SiteHeader.tsx` cart links, additive merges of `apps/web/messages/en.json` and `bn.json`, RLS/revocation SQL in `prisma/migrations/20261218183000_admin_mfa_session_gate/migration.sql`, seller activity query fix and `apps/api/src/admin/admin.service.spec.ts`.
- No file deletions in the sync.

## Current blockers
1. Production Vercel `API_INTERNAL_URL` was empty and Preview has no API origin. Use distinct staging/production API origins; never direct preview to production DB.
2. NestJS API host must store `ADMIN_MFA_ENCRYPTION_KEY` (64 hex chars). API host/runtime connection is unavailable; no key configured.
3. Post-sync GitHub Actions run 50308010308 must complete green.
4. Supabase migration reconciliation is unsafe to apply yet (details below).
5. Vercel Preview code status success is not production API end-to-end verification.

## Supabase / Prisma state (read-only; no DDL executed)
- Supabase project `vexccodhnnfztyolahgq`: ACTIVE_HEALTHY, PostgreSQL 17.12, ap-south-1.
- Public schema has 11 tables, all RLS enabled; Category contains 5 rows; other tables have 0 rows.
- No anon/authenticated table privileges returned.
- Five Supabase history entries: four align with early migration names, fifth named `20261218_public_schema_rls_lockdown`, not the repo's `20261218113000_public_schema_rls_lockdown`.
- No `public._prisma_migrations`; Supabase history schema is `supabase_migrations.schema_migrations`.
- PostGIS and pg_trgm are not installed. Catalogue migration requires pg_trgm; customer-address migration runs `CREATE EXTENSION IF NOT EXISTS postgis`.
- Security advisor's 11 informational RLS-enabled-no-policy findings align with deny-by-default/no-client-privilege strategy; don't add broad policies.
- Repo has 20 Prisma migration directories. Do not blindly run migrations or baseline; reconcile actual schema, RLS/grants, constraints and migration SQL first.

## Tests already run
- PR31 pre-sync CI #50299136142: PASS for migrations/schema drift, API/Web typecheck, lint, unit tests, API E2E, Playwright and API/Web production builds.
- PR32 CI #50299431938: SUCCESS.
- PR33 CI #50299987003: SUCCESS.
- PR31 post-sync CI #50308010308: IN PROGRESS at last check.
- Supabase schema/history/extension/grant reads: completed; no writes.
- No local test run or production DB migration is claimed.

## Next exact task
1. Re-check PR #31 / run 50308010308; fix any real failures and update PR body/tracker.
2. Keep PR #31 draft until API backend URL and MFA key are configured and deployed login/MFA/admin API are verified.
3. Start FR-SEL-028 seller delivery settings on the pre-existing empty branch `feat/fr-sel-028-delivery-settings` (it pointed at current main at audit time; no PR exists).
4. First inspect the official SRS PDF's exact FR-SEL-028 wording/acceptance criteria and inspect ShopBranch delivery fields, seller ownership guards, cart API and checkout dependencies. Then implement only the SRS-required fields with tests.
5. After FR-SEL-028 passes, implement server-authoritative delivery fee totals in cart, then FR-CUS-034 checkout/order snapshots/stock reservation/idempotency/seller sub-orders/COD.
6. In parallel, complete a read-only Supabase migration reconciliation plan before seeking owner approval for any production DDL.

## Duplicate/obsolete branches
- Avoid duplicate feature branches for map/cart.
- Existing empty branch `feat/fr-sel-028-delivery-settings` can be reused for FR-SEL-028 after refresh.
- PR #31 feature branch remains the sole admin MFA implementation.
