# Agent 2 — Schema Compatibility & Database Coordination Report

**Review date:** 20 December 2026 (Asia/Dhaka)  
**Repository:** `tanvir22999/SmartMart`  
**Required baseline / current main:** `6b2a89336dd7c3a8b0057329bb446dab5df03cc2`  
**Baseline Prisma schema blob:** `d66b5aa040a112f68628d2a757981387af6082b8`  
**Baseline Prisma config blob:** `555d63360e656d8fea4eeb005a3783c325824e66`

## 1. Executive status

**Schema compatibility: BLOCKED for Checkout/Order/Payment acceptance.** The exact approved Physical Schema Specification V2 and complete Payment & Reservation Technical Contract v1 were not recovered from the inspected repository/project sources. Do not reconstruct them or substitute the SRS, predecessor proposals, PR schema drafts or V5 summary.

**D17:** Conditional implementation authorization is **GRANTED** by the Owner correction recorded 20 Dec 2026 (conversation-derived), superseding the earlier V5 status prospectively. The exact D17 condition wording/source attachment was not recovered and must not be reconstructed. Earlier Owner context identified prerequisite decision gates to verify before dependent implementation: (1) physical schema approval; (2) D9 reservation lifecycle resolution; (3) defined/approved D13 quote-fingerprint and idempotency contract; (4) approved COD representation/API; and (5) D18 settlement-policy confirmation. The list is the previously identified gate set, not a substitute for the missing exact D17 wording. Exact specification verification remains BLOCKED and technical readiness is NOT ESTABLISHED. D17 does not itself approve schema, migrations, shared DB execution/data changes, PR merges or deployment; each remains separately gated.

Evidence labels:
- **VERIFIED_FROM_BASELINE_SOURCE:** exact repository file/tree at `6b2a89336dd7c3a8b0057329bb446dab5df03cc2`.
- **VERIFIED_FROM_SUPPLIED_DOCUMENT:** supplied V5 reconciliation report and SRS source.
- **OWNER_INSTRUCTION (conversation-derived):** D17 conditional authorization stated in this latest task.
- **PROPOSAL:** candidate design/implementation claim in an open PR; not approved or merged.
- **UNRESOLVED / NOT RECOVERED:** required exact source or technical decision unavailable.

## 2. Exact specification recovery

| Required source | Result |
|---|---|
| `SMARTMART_PHYSICAL_SCHEMA_SPECIFICATION_V2.md` (exact revised 18-section V2) | **NOT RECOVERED — VERIFICATION BLOCKED.** Not in baseline repository tree; V5 report says exact V2 was not in inspected attachment/Library set. |
| Payment & Reservation Technical Contract v1 (complete exact approved standalone source) | **NOT RECOVERED — VERIFICATION BLOCKED.** Owner policy summaries are available, but are not a replacement for full contract clauses. |
| SRS v1.0 PDF | Recovered and present at `docs/SmartMart_Software_Requirements_Specification_SRS.pdf`; requirements/design source, not proof of implementation or exact V2. |
| Agent 2 + Agent 3 V5 reconciliation | Preserved unchanged at `docs/agents/SMARTMART_AGENT2_AGENT3_FINAL_TECHNICAL_RECONCILIATION_V5_SRS_INTEGRATED.md`. Its D17 NOT GRANTED statement is historical and superseded by the later D17 instruction recorded above. |
| Agent 3 J-01–J-14 lifecycle report | Exact standalone report not recovered. V5 is related but is not a substitute for the exact J report. |
| Agent 2 predecessor schema reconciliation / proposal | Supplied Library material exists; historical proposal only. Not promoted to approved V2. |

## 3. Baseline Prisma and migration evidence

At `6b2a89336dd7c3a8b0057329bb446dab5df03cc2`, `prisma/schema.prisma` blob `d66b5aa040a112f68628d2a757981387af6082b8` is the inspected schema. The V5 reconciliation reports 36 models and 18 enums. Existing physical concepts include `Inventory`, `InventoryReservation`, `OfflineSale`, `OfflineSaleLine` and `StockMovement`.

Baseline does **not** contain canonical `Checkout`, `Order`, `OrderItem`, `Payment`, `PaymentEvent`, `Refund` or `OrderReservation` models. This is a baseline fact, not a statement about open PR heads.

Verified existing constraints summarized by the V5 baseline inspection:
- Inventory unique logical key `(listingId, branchId)`; quantity CHECK enforces nonnegative onHand/reserved and reserved ≤ onHand.
- Listing partial unique index for one live listing per shop/variant/condition.
- StockMovement unique `opKey` and append-only update/delete trigger.
- InventoryReservation unique `(customerId, reference)`, positive quantity and existing expiry fields.
- OfflineSale unique `(sellerId, reference)`; OfflineSaleLine quantity/amount CHECKs.
- Trigger guards Listing/ShopBranch shop consistency for Inventory.
- Existing `InventoryReservation` is a temporary reservation model and must not be silently renamed or treated as R-01 `OrderReservation`.

The repository baseline includes 21 migration directories through `20261218203000_add_seller_delivery_settings`. The exact V2 migration sequence is unavailable; no migration readiness finding is issued.

## 4. D1–D18 compatibility register

| Decision | Compatibility / evidence |
|---|---|
| D1 | Checkout → Order → OrderItem required; absent on baseline. Blocked pending exact V2. |
| D2 | Unique Order per `(checkoutId, shopId, branchId)`, mandatory branch, DB shop/branch consistency. Not implemented on baseline; exact composite unique/FK must be inspected in V2. |
| D3 | Atomic all-or-nothing placement including grouped Orders, items, reservations, Inventory and StockMovement. No canonical placement transaction on baseline. |
| D4 | PR #36 logical starting point only, not approved unchanged; PR #35 excluded from same migration lineage under the earlier approved direction. Both currently open Draft PRs. PR #35 latest body claims consolidation; this is a proposal requiring Owner/Agent2/Agent3 reconciliation, not a policy change. |
| D5 | Agent 1 owns customer frontend; Agent 2 owns Prisma schema/config, migrations, DB constraints/indexes, RLS and grants; Agent 3 owns NestJS backend/API/DTO/guards/services and transaction orchestration; Agent 4 owns Seller/Admin frontend; Owner owns policy decisions and approval gates. |
| D6 | COD-first; no simulated online payment. |
| D7 | No quote-time reservation; reserve only during successful placement after revalidation. |
| D8 | Checkout-scoped Payment starts PENDING; PaymentEvent COD collection is auditable/idempotent; PAID only after approved delivery/collection completion condition. Models absent on baseline. |
| D9 | Cancellation release is approved. Expiry and failed-delivery release remain unresolved. Legacy 15-minute InventoryReservation worker is not authority for OrderReservation or COD policy. |
| D10 | Payment, PaymentEvent, Transaction, Refund and ReturnRequest are distinct. Financial models absent on baseline. |
| D11 | Idempotent/auditable stock and financial operations; existing StockMovement is append-only with unique opKey but is not a financial ledger. |
| D12 | NestJS authoritative database access layer. |
| D13 | Versioned canonical quote fingerprint + durable scoped idempotency; exact payload/scope/retention/replay storage unresolved. |
| D14 | Agent 3 owns reservation backend business rules; Agent 2 owns physical constraints. |
| D15 | Agent 3 owns seller backend rules; Agent 2 owns DB constraints. |
| D16 | Server-side Admin authorization, tenant isolation, sensitive-action audit and ordinary-user audit immutability. Verify MFA and audit retention details against exact approved source. |
| D17 | **CONDITIONALLY GRANTED**; exact condition wording unavailable. Previously identified prerequisite decision gates: physical schema approval, D9 resolution, D13 quote/idempotency contract, COD representation/API approval and D18 settlement-policy confirmation. Technical readiness not established. Separate schema/migration/DB/merge/deploy gates remain. |
| D18 | Refund only on customer request; otherwise redelivery without second collection; seller selects date; product must be available. No invented restock or refund rules. |

## 5. R-01–R-05 compatibility

| Rule | Assessment |
|---|---|
| R-01 | Separate InventoryReservation (temporary) and OrderReservation (order-linked). Baseline only has InventoryReservation; OrderReservation absent. |
| R-02 | Preserve OrderReservation history; max one active per OrderItem. Exact active-state set and partial unique predicate blocked by missing V2. |
| R-03 | No automatic OrderReservation expiry. Do not reuse legacy temporary reservation expiry worker. |
| R-04 | Versioned canonical fingerprint + durable scoped idempotency; same key/same payload replay; changed payload conflict. Exact identity, canonical fields, retention and replay result schema blocked. |
| R-05 | PaymentEvent sole COD collection evidence; multiple partial Order-level events allowed; no CODCollection. Exact enum, order/checkout relation, same-checkout FK, append-only and duplicate constraints blocked. |

## 6. Open PR/schema reconciliation

- [PR #36](https://github.com/tanvir22999/SmartMart/pull/36): open Draft, head `b6f40d374a85939283249019c24fe09b002df961`, two files (Prisma schema + `20261218210000_add_checkout_orders/migration.sql`). Logical starting point only, not approved unchanged.
- [PR #35](https://github.com/tanvir22999/SmartMart/pull/35): open Draft, head `f6593065338bcbc5cd51ecf361f1db64d905c446`, includes Prisma schema, `20261218210000_multi_shop_checkout_orders/migration.sql`, order API/services/tests and customer UI. Latest description says it consolidates selected PR #36 schema work; this conflicts with the prior D4 same-lineage exclusion and needs explicit reconciliation. Do not assume the PR body is verified.
- Both PRs use the same migration timestamp prefix `20261218210000` in their separate branches; do not combine or apply both. Exact V2 migration order and D4-approved lineage remain blocked.
- No canonical schema approval SHA is established by these PR heads.

## 7. Agent 3 evidence reconciliation

V5 supplied report and prior Agent 3 ownership manifest establish these baseline boundaries:
- Agent 3 owns NestJS service/transaction ordering, idempotency workflow, PaymentEvent/reservation lifecycle, API DTO/guards/services/tests.
- Agent 2 owns DB schema, constraints, migrations, triggers, RLS and grants.
- Existing `InventoryReservation` lifecycle and inventory/offline-sale transaction paths exist on baseline; they do not implement OrderReservation or Checkout placement.
- Baseline test inventory has existing auth/cart/catalogue/customer/seller/upload/storage and selected E2E tests. The prior manifest reports no dedicated reservation lifecycle spec/E2E, no Checkout/Order placement/idempotency concurrency suite, and no COD PaymentEvent/refund tests. These are prior inventory findings, not freshly rerun tests.
- J-01–J-14 exact Agent 3 lifecycle report was not recovered. Do not invent its findings or claim all lock-cycle conclusions have been accepted.

## 8. Outstanding technical questions and required evidence

1. Recover exact V2 and contract; verify approval provenance/version and all 18 original headings.
2. Confirm exact Checkout/Order/OrderItem fields, mandatory branch, composite FKs, uniqueness and referential actions.
3. Confirm Payment cardinality, PaymentEvent taxonomy, nullable Order association rules, same-Checkout composite FK, CHECKs and append-only enforcement.
4. Confirm OrderReservation active-state predicate, predecessor/successor fields, replacement terminal state, stock transfer/release semantics and no-expiry enforcement.
5. Define R-04 exact idempotency scope, canonical payload/version, key uniqueness, claim timing, retention, replay storage and changed-payload error.
6. Reconcile PR #35/#36 lineage and migration timestamp conflict against D4/V2.
7. Confirm runtime database role, RLS and grants for application access; do not infer from admin inspection identity.
8. Obtain Agent 3 lock-order matrix and J-01–J-14 evidence, including explicit/implicit FK/unique-index/trigger waits and retry semantics.
9. Obtain migration-upgrade, schema-drift, rollback/restore and concurrency test evidence from final approved branch head.
10. Obtain Owner approval for exact schema and exact migration SQL before any shared DB execution.

## 9. Required next actions

1. Owner supplies/re-points to exact Physical Schema Specification V2 and Contract v1 source files.
2. Agent 2 publishes exact section-by-section V2 compatibility matrix without modifying approved source documents.
3. Agent 3 supplies J-01–J-14 report and transaction lock/idempotency evidence.
4. Agent 2 and Agent 3 reconcile cross-boundary items in a jointly signed report; proposals stay labelled proposals.
5. Owner approves schema separately, then approves migration plan/SQL separately, then grants environment-specific database operation separately.
6. Keep PR #35/#36 open and unmerged until exact lineage decision and CI/acceptance are complete.

## 10. Approval boundaries

D17 is conditionally granted, but exact condition wording was not recovered. The prerequisite decision gates above remain to be verified; no missing wording is inferred. Technical readiness is not established. This report and the documentation PR do not authorize:
- applying any migration to shared/production Supabase or PostgreSQL;
- writing or modifying shared database data;
- merging any implementation PR;
- deploying any artifact;
- changing approved policies by editing a report.

## 11. Update history

- 20 Dec 2026: created from required baseline and current GitHub PR metadata. Earlier V5 status retained as historical source; latest task instruction recorded as current conditional D17 grant.
