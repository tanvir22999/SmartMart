# SmartMart implementation continuation

Review date: 18 December 2026 (Asia/Dhaka)

## Current Git state
- Repository: `tanvir22999/SmartMart`
- Main before this documentation update: `d8d1346ac82bd5fe23a0e23aaadf1ba9bbccf437`
- Latest PR #34 merge: `d8d1346ac82bd5fe23a0e23aaadf1ba9bbccf437`
- PR #34: merged, [link](https://github.com/tanvir22999/SmartMart/pull/34)
- PR #34 full CI: [50311119631](https://github.com/tanvir22999/SmartMart/actions/runs/50311119631) SUCCESS on `99cff23e522abb45713c869549c985d705a79ef9`.
- PR #31: open/draft, [link](https://github.com/tanvir22999/SmartMart/pull/31), branch `feature/fr-adm-001-admin-mfa-dashboard`, previous head `7e080bde524e7697c2e6bee9e35b07aa0c0f7691`. GitHub currently reports dirty/mergeable=false because main advanced by PR #34. Sync against docs-updated main before any merge review.
- PR #31 previous code CI [50308010308](https://github.com/tanvir22999/SmartMart/actions/runs/50308010308) and docs CI [50308712804](https://github.com/tanvir22999/SmartMart/actions/runs/50308712804) passed before PR34 merge.

## Merged features: don't duplicate
- PR #22 branch hours/discovery
- PR #23 shared responsive bilingual UI/admin product review
- PR #24 customer profile/contact
- PR #26 profile shell
- PR #27 public-schema RLS lockdown
- PR #28 listing media foundation
- PR #29 legacy media compatibility
- PR #30 customer delivery addresses
- PR #32 nearby-shop multi-pin map
- PR #33 server-priced persistent cart
- PR #34 seller delivery settings foundation

## PR #34 — FR-SEL-028 (PARTIAL)
Merge: `d8d1346ac82bd5fe23a0e23aaadf1ba9bbccf437`.
CI run: `50311119631` SUCCESS.
Implements:
- DeliveryMethod: HOME_DELIVERY, PICKUP, LOCAL_DELIVERY, COURIER.
- BranchDeliverySettings with branch methods/default free threshold/ETA.
- DeliveryZone with method/district/area/fee/threshold/ETA/active and unique/index.
- InventoryDeliveryException with blocked methods per inventory.
- Owner-scoped seller GET/PATCH settings, DTO validation, inventory/branch ownership, transactional replacement and locking.
- Responsive seller UI and Bangla/English nav/translations.
- RLS and revoked anon/authenticated table grants.
Remaining FR-SEL-028 acceptance criteria: determine address zone; outside all delivery areas show pickup only; calculate free delivery threshold and area fees on the server; snapshot delivery charge and ETA on order. Do not mark VERIFIED.

## PR #31 — FR-ADM-001/002 (PARTIAL, still draft)
- Branch `feature/fr-adm-001-admin-mfa-dashboard`
- Head before PR34 sync: `7e080bde524e7697c2e6bee9e35b07aa0c0f7691`
- Previous merge sync commit `a40dab890409fedfc644ee895571b0cf5272b3f6` included main before PR34.
- Next: add current main first parent, merge current #34 Prisma enum/models/Inventory relation/ShopBranch relation/migration/UI route/nav/translation, preserve AdminMfa schema and migration. Keep PR31's admin auth/MFA controllers/services/guards/admin UI/API module and MFA E2E fixture changes. Use main's current cart/map/site header; don't overlay stale PR31 map/cart files.
- Preserve RLS + anon/authenticated revokes on AdminMfa.
- Then full CI.
- Keep draft pending real backend runtime config and deployed auth verification:
  * Vercel Production API_INTERNAL_URL was found empty; Preview unset.
  * Nest API host needs ADMIN_MFA_ENCRYPTION_KEY (32 random bytes hex encoded to 64 chars).
  * Never expose/commit secrets. Backend host not connected to available tools.
- Admin metrics limited to current data models. Admin recovery/reset, session UI, suspension, complaints, finance and reporting remain missing.

## Supabase read-only audit (no production writes)
Project `vexccodhnnfztyolahgq`:
- ACTIVE_HEALTHY, PostgreSQL 17.12, ap-south-1.
- 11 public tables; all 11 have RLS; Category holds 5 rows; 10 other tables empty.
- No direct anon/authenticated grants returned.
- 5 Supabase migration history entries; fifth is `20261218_public_schema_rls_lockdown`, differs from repo directory `20261218113000_public_schema_rls_lockdown`.
- No `public._prisma_migrations`; history is `supabase_migrations.schema_migrations`.
- PostGIS and pg_trgm are not installed.
- Repo has 21 Prisma migrations after PR34. Must reconcile all actual schema, history, extensions, indexes, constraints and grants; do not blindly baseline, reset or run `prisma migrate deploy`.
- No production DDL, reset or delete has been executed.

## Next exact dependency order
1. Sync PR #31 to updated latest main and rerun CI; keep draft.
2. Implement cart delivery eligibility and server pricing on latest main from PR34 settings. Use server-selected area/method/fee/threshold/ETA; pickup only when outside areas; account for per-inventory exceptions and multi-shop grouping. Add tests for threshold boundaries, no matching zone, pickup, blocked method and tampered totals. Do not accept any client price.
3. Implement checkout FR-CUS-034 with address/order snapshots, idempotency, atomic stock reservations, seller sub-orders and COD, using the server delivery quote.
4. Then order history/tracking and seller fulfilment.
5. Readonly Supabase reconciliation plan then owner-approved, staged migrations.

## Verification facts
- PR #34 full CI run 50311119631: PASS.
- PR #31 pre-PR34 sync runs 50308010308 / 50308712804: PASS; not evidence for current head.
- Supabase checked read-only. No production migration executed.
- Do not say all SRS requirements are complete; Release 1 requires all Must Have FRs Phases 1–3 including COD.
