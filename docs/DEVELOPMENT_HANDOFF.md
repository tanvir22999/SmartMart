# SmartMart development handoff

## Current repository state — 18 December 2026

- Repository: `tanvir22999/SmartMart`
- Default branch: `main`
- Latest main SHA at this handoff: `d8d1346ac82bd5fe23a0e23aaadf1ba9bbccf437`
- Merged PR #34: [seller branch delivery settings](https://github.com/tanvir22999/SmartMart/pull/34), squash commit `d8d1346ac82bd5fe23a0e23aaadf1ba9bbccf437`.
- PR #34 CI: [50311119631](https://github.com/tanvir22999/SmartMart/actions/runs/50311119631) — SUCCESS on head `99cff23e522abb45713c869549c985d705a79ef9).
- PR #32 nearby-shop multi-pin map and PR #33 persistent server-priced cart are merged. Do not recreate either feature.
- PR #31 Admin MFA/dashboard remains open and draft on `feature/fr-adm-001-admin-mfa-dashboard`; it is behind latest main by PR #34 and GitHub reports merge conflict/dirty status. Sync and rerun CI before any merge review.

## PR #34 — FR-SEL-028 delivery settings foundation

Merged implementation:
- New `DeliveryMethod` enum: home delivery, pickup, local delivery, courier.
- New `BranchDeliverySettings`, `DeliveryZone`, `InventoryDeliveryException` models and migration `20261218203000_add_seller_delivery_settings`.
- Seller-owned GET/PATCH branch delivery settings APIs. Validates branch ownership, inventory belongs to branch, enabled method/zone consistency, unique areas and ETA ranges; replaces settings transactionally under branch row lock.
- Branch default free-delivery threshold/ETA; area-specific fee/threshold/ETA; enabled/disabled zones; product-level blocked methods.
- Legacy `ShopBranch.deliveryAvailable` stays synchronized for existing consumers.
- Responsive Bangla/English delivery settings page and seller navigation.
- RLS enabled and `anon`/`authenticated` grants revoked on all new tables.
- E2E covers read/write, product exceptions, invalid method/zone and seller isolation.

**FR-SEL-028 remains PARTIAL**, not VERIFIED: customer address eligibility, pickup-only fallback outside configured areas, server-side free-delivery/area charge calculation, and order-time fee/ETA snapshots are not yet integrated. Those are the next cart/checkout dependency.

## PR #31 — Admin MFA/dashboard

- Branch: `feature/fr-adm-001-admin-mfa-dashboard`
- PR: [#31](https://github.com/tanvir22999/SmartMart/pull/31), open/draft.
- Previous head: `7e080bde524e7697c2e6bee9e35b07aa0c0f7691`.
- Previous sync commit: `a40dab890409fedfc644ee895571b0cf5272b3f6` merged then-current main (before PR #34) as first parent.
- Pre-PR34 CI: code run [50308010308](https://github.com/tanvir22999/SmartMart/actions/runs/50308010308) SUCCESS; docs run [50308712804](https://github.com/tanvir22999/SmartMart/actions/runs/50308712804) SUCCESS.
- PR #31 must now be synced with current main (including PR #34's Prisma delivery schema, seller navigation, translations, API/service changes and docs) while retaining AdminMfa schema/migration, guards/controllers, authentication, MFA UI/tests. Keep cart changes from main; do not copy stale PR31 versions of map/cart files.
- Admin MFA includes dedicated password login, TOTP AES-256-GCM encrypted secret, replay protection, one-time hashed recovery codes, rate lockout and server-side MFA session gate with 30-minute idle timeout.
- Basic dashboard only reports data available in existing models. Admin reset/recovery, session-management UI, suspension/reactivation, complaints, finance/subscriptions and advanced reports remain incomplete.
- PR #31 remains PARTIAL and must stay draft until the API origin and `ADMIN_MFA_ENCRYPTION_KEY` secret are configured in the API host and real deployed login/MFA/protected admin APIs are verified.

### Deployment blockers for Admin MFA
- Vercel project Production `API_INTERNAL_URL` was audited empty; Preview had no API origin. Configure distinct production and staging API origins. Never send Preview writes to production DB.
- NestJS API runtime needs `ADMIN_MFA_ENCRYPTION_KEY` as a 64-character hex key (32 random bytes). Configure it only in API host secret manager; never commit or share it in chat.
- The backend hosting provider/runtime is not connected to available deployment tools, so no API secret/origin has been set here.

## Supabase / Prisma read-only audit

Project `SmartMart`, ref `vexccodhnnfztyolahgq`:
- ACTIVE_HEALTHY, PostgreSQL 17.12, ap-south-1.
- 11 public tables, all RLS-enabled; 5 Category rows, other 10 tables empty.
- No direct table privileges for `anon` or `authenticated` were returned.
- 5 Supabase migration history entries. The fifth is named `20261218_public_schema_rls_lockdown`, which differs from repo migration directory `20261218113000_public_schema_rls_lockdown`.
- No `public._prisma_migrations`; history lives at `supabase_migrations.schema_migrations`.
- PostGIS and pg_trgm are not installed; repo migrations require these extensions (customer addresses and catalogue search).
- Repo has 21 Prisma migration directories after PR #34. Supabase history only reflects the initial five. The live schema aligns broadly with the early identity/consent/login-attempt/business tables, but later catalogue/media/branch-hour/address/cart/delivery tables are not all present in the audited project.
- RLS-without-policy advisor findings align with API-only access and revoked client grants; do not add public policies without an explicit client requirement.
- No production DDL was executed, no data was deleted, no Prisma baseline was written. Keep the 5 Category rows.

**Reconciliation not complete.** Next: compare all migrations chronologically with every live table/column/index/constraint/function/extension; verify the fifth RLS migration's actual SQL effects; plan a safe Supabase migration-history mapping and Prisma baseline in a disposable/staging project; install/verify required extensions in the approved order; owner-approve production DDL; apply in controlled batches; validate grants/RLS/drift afterwards. Never blindly run `prisma migrate deploy` or reset Supabase.

## SRS status

Authoritative source/tracker: `docs/SRS_IMPLEMENTATION_STATUS.md`.
- FR-CUS-016: PARTIAL — multi-pin map merged; production tile URL/attribution and staging verification remain.
- FR-CUS-033: PARTIAL — persistent server-priced cart merged; delivery-option eligibility, delivery charge and final payable total remain.
- FR-SEL-028: PARTIAL — seller configuration merged; checkout area rules, pickup-only fallback, free-delivery fee calculation and order fee/ETA snapshot remain.
- FR-CUS-034: NOT IMPLEMENTED — checkout, order/address snapshots, idempotency, atomic stock reservation, per-shop sub-orders and COD remain.
- FR-ADM-001/002: PARTIAL — PR #31 remains draft pending current-main sync, deployment configuration and remaining admin workflows.
- Full SRS and Release 1 are **not complete**.

## Exact next tasks

1. Sync PR #31 with latest `main` safely (keep all PR34 delivery settings, Cart, CustomerAddress, mainline map/cart frontend and updated docs; add only missing MFA/auth/admin code, schema, migration, translations and MFA test fixtures). Rerun full CI; keep draft pending real API secret/origin.
2. Start a focused cart delivery-pricing branch from latest main. Extend current Cart API to compute available methods per branch and customer address from `BranchDeliverySettings`, active `DeliveryZone` and `InventoryDeliveryException`; outside all configured areas expose pickup only. Calculate fees/free thresholds and ETA server-side, never accept a client-supplied charge. Add unit/E2E for zones/threshold boundaries, method/product exceptions, outside-area fallback, multi-shop carts and tampered client totals.
3. Then implement FR-CUS-034 checkout: address/order snapshots, idempotent order creation, atomic inventory reservation, separate seller sub-orders, server-recalculated delivery fees, COD workflow and customer/seller tests. Snapshot delivery method, fee and ETA per order/sub-order.
4. In parallel, complete safe Supabase migration reconciliation before any production migration.

## Known hazards
- Do not recreate #32 map, #33 cart or #34 delivery settings.
- Do not merge PR #31 until it is synced, green and API runtime configuration is verified.
- Do not blindly run Prisma migrations or baseline the current Supabase project.
- Do not fabricate prices, reviews, stock, order metrics or revenue.
- Do not commit or share any provider/database/API secret.
