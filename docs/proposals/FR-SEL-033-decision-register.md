# FR-SEL-033 — Owner Decision Register

**Status:** Proposal only. No schema, migration, API, UI, or shared database implementation is authorized.
**Coordination source:** SmartMart Issue #45 (2026-12-21).
**Proposal:** [FR-SEL-033 expenses and estimated profit](./FR-SEL-033-expenses-schema-proposal.md)
**Evidence baseline:** main `6b2a89336dd7c3a8b0057329bb446dab5df03cc2`; migration history previously inspected through `20261218203000_add_seller_delivery_settings`.

## Decision register

| ID | Topic | Evidence / current finding | Current disposition | Owner decision still required |
|---|---|---|---|---|
| D-01 | Expense categories | SRS §7.4 specifies `category varchar(30)`; it does not define an authoritative controlled vocabulary. | **PROVISIONAL:** trimmed free text, max 30; no enum. | Confirm whether this is acceptable or supply an authoritative category list. |
| D-02 | Edit/delete/correction | Expense changes affect historical profit and audit evidence; no accepted correction/void lifecycle is supplied. | **PROVISIONAL:** create + read only; no edit/delete. Keep immutable audit evidence. | Define correction/void process and whether corrections are append-only, soft-deleted, or otherwise represented. |
| D-03 | Applicable expenses / period | SRS does not define branch allocation of shop-wide expenses. `spentOn` is the proposed seller-selected date. | **PROVISIONAL:** period filter by `spentOn`; keep `branchId IS NULL` shop-wide amounts separate from branch-specific amounts; no silent allocation. | Confirm period semantics, branch-filter behavior, and any allocation rule. |
| D-04 | Four report figures | Revenue after refunds and received payments depend on refund/payment models that remain blocked by D17 and missing approved originals. Online order lines are not present in current schema. | **PROVISIONAL:** explicitly label offline-sale-only figures; mark refund-adjusted revenue and received-payment figures partial/unavailable until source models exist. No fabricated online figures. | Approve exact definitions and source-of-truth models for gross sales, revenue, estimated profit, and received payments. |
| D-05 | Historical cost backfill | Current `Listing.purchaseCost` is not a historical sale-time snapshot. Existing `OfflineSaleLine` rows lack cost. | **PROVISIONAL:** do not backfill; retain NULL and report missing-cost counts. | Confirm whether NULL historical costs are accepted, or provide an explicitly labelled historical reconstruction policy. |
| D-06 | Physical table mapping | Existing proposal uses Prisma model `SellerExpense`; SRS names physical table `expenses`. Existing project conventions do not establish the intended mapping for this feature. | **UNRESOLVED:** keep `SellerExpense` model proposal; do not add `@@map` yet. | Confirm the accepted physical naming convention / whether mapping to `expenses` is required. |
| D-07 | Plan gating | FR-SEL-032 references advanced analytics by plan, but no authoritative subscription entitlement model/contract is available for this decision. | **PROVISIONAL:** no plan gate in this proposal; entitlement integration is a later dependency. | Supply the authoritative entitlement model/contract and decide which report capabilities are gated. |
| D-08 | Migration timestamp / lineage | Main's latest migration is `20261218203000_add_seller_delivery_settings`. PR #31's MFA migration is timestamped `20261218183000`; PR #35 and PR #36 both propose `20261218210000` under different migration directory names and incompatible schemas. Owner direction D4 makes PR #36 only a logical starting point, not an approved schema or implementation authority. | **DEFERRED:** do not select a timestamp. Any eventual migration timestamp must be unique and after the final main migration head. | Resolve #31 ordering and Checkout migration lineage first; then approve a unique forward timestamp with the migration. |

## Evidence and limitations

1. The current proposal and companion SQL are under `docs/proposals/`; they are not executable Prisma migrations.
2. The proposal records prior disposable-PostgreSQL checks (constraint and trigger behavior). Those historical checks do not approve the design or establish application/API behavior.
3. No new PostgreSQL test was run as part of this decision-register update.
4. No live/shared database, production database, or Supabase project was accessed or modified for this update.
5. The four SRS report figures cannot be represented as fully implemented while refund/payment source models remain absent or blocked.
6. The migration timestamp decision is coupled to PR #31 and the unresolved Checkout migration lineage; a clean standalone proposal SQL test cannot settle that ordering question. PR #36 remains a logical starting point only under D4, not approval to implement its schema.
7. A recursive repository-tree filename check did not locate either exact D17 original on `main`, `feature/fr-cus-034-checkout-orders`, `feature/fr-cus-034-checkout-order-foundation`, or `docs/central-agent-coordination`. This repository search does not establish that no external Owner-held copy exists; both originals must still be supplied and verified.

## Dependencies and ownership

- **Agent 2:** schema design and migration ownership, only after explicit Owner approval.
- **Agent 3:** seller expense API, sale-time cost snapshot, report calculations and tenant-scoped behavior, only after schema/contract approval.
- **Agent 4:** bilingual expense/report UI and acceptance, only after API/schema approval.
- **D17:** Checkout, Order, Payment, PaymentEvent, OrderReservation and dependent transaction work remains blocked until the exact Owner-approved `SMARTMART_PHYSICAL_SCHEMA_SPECIFICATION_V2.md` and complete Payment & Reservation Technical Contract v1 are located and verified. Do not substitute `ORDER_API_CONTRACT.md`.

## Approval record

**No approval is recorded by this document.** Each item above remains provisional, unresolved, or deferred exactly as labelled. This register does not authorize schema edits, migration creation/execution, API/UI implementation, merge, or deployment.
