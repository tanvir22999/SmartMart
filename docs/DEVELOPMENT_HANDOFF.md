# SmartMart development handoff

## Current repository state — 18 December 2026

- Repository: `tanvir22999/SmartMart`
- Default branch: `main`
- Current main SHA: `81994b5eaeadebcafc4b42e9884072719401a532`
- Active feature branch: `feature/fr-adm-001-admin-mfa-dashboard`
- Latest branch sync commit: `a40dab890409fedfc644ee895571b0cf5272b3f6`
- Active PR: [#31 — Admin TOTP MFA and dashboard](https://github.com/tanvir22999/SmartMart/pull/31), still **open / draft**.
- PR #32 nearby-shop multi-pin map and PR #33 persistent server-priced cart are merged. Do not recreate either feature.
- Existing empty branch `feat/fr-sel-028-delivery-settings` currently points to the same SHA as main; no PR exists for FR-SEL-028.

## PR #31 implementation and verification

PR #31 adds:
- Dedicated administrator password login.
- TOTP setup/verification with AES-256-GCM-encrypted secrets, replay protection and lockout.
- Ten one-time recovery codes stored as hashes.
- An MFA-verified server-side session gate with 30-minute idle timeout.
- Basic date-filtered customer, seller and catalogue dashboard metrics, leaving non-existent finance/order/reports data unavailable rather than fabricated.
- Bangla/English admin login/dashboard UI and navigation.

Sync/security fixes in `a40dab890409fedfc644ee895571b0cf5272b3f6`:
- Merged current main (including PR #32/#33) as first parent without force-pushing.
- Preserved CustomerAddress/Cart models and cart navigation while merging MFA schema and admin navigation/translations.
- Enabled RLS on public.`AdminMfa` and revoked `anon`/`authenticated` grants.
- Corrected active-seller activity query to use session `lastUsedAt` (falling back to recent session creation when it is null).
- Added `apps/api/src/admin/admin.service.spec.ts` regression coverage.

CI:
- Pre-sync run [50299136142](https://github.com/tanvir22999/SmartMart/actions/runs/50299136142) on `cf3efacc6999f77162eb2036a78365ed9e5175ca`: SUCCESS.
- Post-sync run [50308010308](https://github.com/tanvir22999/SmartMart/actions/runs/50308010308) on the sync commit: was IN PROGRESS at last check; re-check before describing it as passed.
- Current Vercel Preview status context returned success, but this is not proof of production API connectivity.
- PR remains draft and must not be merged/deployed to production until API origin and encryption secret are configured and login/MFA/admin API flow verified.

External config blockers:
- Vercel project Production `API_INTERNAL_URL` was audited as empty; Preview has no `API_INTERNAL_URL`. Do not send Preview traffic to production data.
- NestJS API runtime needs `ADMIN_MFA_ENCRYPTION_KEY` as 32 random bytes encoded to 64 hex characters. Configure in the API host's secret manager only; never commit or send the value in chat.
- Backend host/runtime is not connected to available deployment integrations.

## Supabase production read-only audit

Project `SmartMart`, ref `vexccodhnnfztyolahgq`:
- Status ACTIVE_HEALTHY; PostgreSQL 17.12, region ap-south-1.
- 11 public tables; all 11 have RLS enabled. Current table data: 5 Category rows, 0 rows in the other ten tables.
- No direct table privileges for Supabase `anon` or `authenticated` roles were returned.
- Supabase migration history contains five records: identity, age-consent, login-attempt, seller-business, and a fifth RLS entry named `20261218_public_schema_rls_lockdown` (different from repo migration directory `20261218113000_public_schema_rls_lockdown`).
- `public._prisma_migrations` does not exist; Supabase migration history is `supabase_migrations.schema_migrations`.
- PostGIS and pg_trgm are currently not installed.
- Supabase security advisor reports 11 informational `rls_enabled_no_policy` findings. This is consistent with the current API-only model plus revoked Data API grants; do not add broad policies without an explicit client-access requirement.

Migration reconciliation is **not complete**. The repository has 20 Prisma migration directories, while Supabase history has five differently named/timestamped records and current public tables match only the early schema. In particular, current DB has no catalogue, media, branch-hours, address or cart tables; address migration requires PostGIS and catalogue requires pg_trgm. No production SQL/DDL was executed and no baseline was written.

## SRS status

Authoritative matrix: `docs/SRS_IMPLEMENTATION_STATUS.md`.

- FR-ADM-001: PARTIAL — MFA foundation on open PR #31; Super Admin identity-verified reset/recovery and runtime verification remain.
- FR-ADM-002: PARTIAL — counts available from current domain models; orders, finance, subscriptions, complaints and reporting models/features remain.
- FR-CUS-016: PARTIAL — multi-pin map merged; production tile provider/attribution and staging validation remain.
- FR-CUS-033: PARTIAL — server-priced cart merged; delivery charges and checkout remain.
- FR-SEL-028: NOT IMPLEMENTED — seller branch delivery settings are the next dependency-ready implementation.
- FR-CUS-034: NOT IMPLEMENTED — depends on delivery rules, order/address snapshots, idempotency, atomic stock reservations, seller sub-orders and COD.
- Full SRS and Release 1 are **not complete**.

## Exact next task

Implement **FR-SEL-028 — seller delivery settings** on the existing branch `feat/fr-sel-028-delivery-settings` after refreshing `main`, open PRs and CI.

Before coding:
1. Read the exact FR-SEL-028 source requirement and acceptance criteria from the official SRS PDF and compare with tracker.
2. Inspect seller dashboard routes, seller branch ownership, existing ShopBranch.deliveryAvailable fields, and current pricing/cart contracts.
3. Define per-branch methods (home delivery/pickup/local/courier), service areas, fees, free-delivery threshold, estimated time and product exceptions only to the level required by the SRS.
4. Add DTO validation, owner-scoped APIs and transactional persistence/migrations with RLS/revocation.
5. Add API unit/E2E and bilingual responsive UI tests.
6. Update cart delivery-charge calculations only after seller delivery data is authoritative; do not enable checkout until full FR-CUS-034 safeguards are implemented.
7. Update SRS tracker and continuation record, push a focused PR and report actual CI.

## Known hazards / do not repeat

- Do not recreate PR #32's map or PR #33's cart.
- Do not merge PR #31 until API runtime configuration and deployed admin flow work.
- Do not run `prisma migrate deploy` against the current Supabase project until its five-entry history and missing Prisma baseline have been reconciled and verified against every migration.
- Do not blindly rename/baseline migrations or assume the existing fifth Supabase entry maps to the repo RLS migration without verifying SQL effects.
- Do not install extensions or apply DDL to production without a reviewed, owner-approved reconciliation plan.
- Do not expose database URLs, API keys, MFA encryption secrets or any service-role credentials.
