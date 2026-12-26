# SmartMart — Central Documentation & Agent Coordination Index

**Repository:** [tanvir22999/SmartMart](https://github.com/tanvir22999/SmartMart)  
**Baseline:** `6b2a89336dd7c3a8b0057329bb446dab5df03cc2`  
**Index version:** 1.0 — 20 December 2026  
**Status:** Proposed central index; subject to this documentation PR review. It does not approve or amend project policy.

## 1. Start here — mandatory agent workflow

Before starting or continuing work, every agent must:

1. Read this index and the latest report for their ownership area.
2. Read the exact approved specification(s) relevant to the task; if the source is marked missing below, stop specification-dependent work and request recovery.
3. Read dependent agents' latest reports and linked PR descriptions/diffs.
4. Inspect current `main`, relevant branch heads, open PRs and changed-file overlap.
5. State the baseline SHA and classify evidence as merged-main, open-PR, supplied-document, conversation-derived, proposal or unresolved.
6. Update the agent report with new evidence, exact commit/PR links, tests and remaining blockers.
7. Link the specification, report, dependencies and acceptance criteria from the implementation PR.
8. Notify dependent agents through report updates and PR references. Do not rely on an undocumented chat-only handoff.

**Do not infer that an open PR is implemented on main.** An open, draft, mergeable PR remains unmerged until GitHub reports `merged=true` and a merge timestamp/commit.

## 2. Baseline and architecture

- Required baseline and current `main` at index creation: `6b2a89336dd7c3a8b0057329bb446dab5df03cc2` (verified through GitHub ref).
- Stack: Next.js 16 / React 19 frontend in `apps/web`; NestJS / TypeScript REST API in `apps/api`; PostgreSQL with Prisma 7 in `prisma/schema.prisma` and `prisma/migrations/**`.
- Root configuration: `prisma.config.ts`; environment template `.env.example`.
- Main application boundary: frontend consumes versioned API contracts; NestJS is the authoritative application database access layer. Database constraints, indexes, migrations and RLS/grants are owned by Agent 2.
- SRS baseline: Version 1.0 dated 12 December 2026; the PDF is preserved at [`docs/SmartMart_Software_Requirements_Specification_SRS.pdf`](./SmartMart_Software_Requirements_Specification_SRS.pdf), blob `11117389f0d419778e277ee432c37180526320fa`.
- Requirement traceability: [`docs/SRS_IMPLEMENTATION_STATUS.md`](./SRS_IMPLEMENTATION_STATUS.md), [`docs/SRS_GAP_ANALYSIS.md`](./SRS_GAP_ANALYSIS.md) and [`docs/IMPLEMENTATION_ROADMAP.md`](./IMPLEMENTATION_ROADMAP.md) are introduced/updated by separate PR #39; do not count PR #39 content as merged-main until merged. Existing main tracker remains authoritative for mainline status until then.

## 3. Specification and policy register

| Exact document / version | Approval / evidence status | Source and GitHub path |
|---|---|---|
| SmartMart Software Requirements Specification v1.0, 12 Dec 2026 | Present; SRS is requirements baseline, not implementation proof. | Existing baseline file: [`docs/SmartMart_Software_Requirements_Specification_SRS.pdf`](./SmartMart_Software_Requirements_Specification_SRS.pdf). |
| Physical Schema Specification V2 — exact filename expected: `SMARTMART_PHYSICAL_SCHEMA_SPECIFICATION_V2.md` | **NOT RECOVERED — VERIFICATION BLOCKED.** Do not reconstruct. | Not in baseline repository tree or inspected project-file set. No GitHub path. |
| Payment & Reservation Technical Contract v1 — exact standalone source | **NOT RECOVERED — VERIFICATION BLOCKED** as a complete document. Binding decision summaries below are not a substitute for the original contract. | Not in baseline repository tree or inspected project-file set. No GitHub path. |
| Agent 2 + Agent 3 V5 SRS-integrated reconciliation, 20 Dec 2026 | Original supplied report preserved unchanged in this PR. Historical V5 status says D17 NOT GRANTED; current Owner instruction in this task supersedes that status prospectively. Not itself an approval of schema or migrations. | [`docs/agents/SMARTMART_AGENT2_AGENT3_FINAL_TECHNICAL_RECONCILIATION_V5_SRS_INTEGRATED.md`](./agents/SMARTMART_AGENT2_AGENT3_FINAL_TECHNICAL_RECONCILIATION_V5_SRS_INTEGRATED.md). |
| Agent 3 Backend Lifecycle & Transaction Reconciliation Report J-01–J-14 | **NOT RECOVERED — VERIFICATION BLOCKED** as a standalone exact report. | No GitHub path; only related V5 reconciliation and baseline evidence available. |
| Agent 2 V5 reconciliation report | Preserved as supplied, exact original contents; see V5 entry above. | `docs/agents/SMARTMART_AGENT2_AGENT3_FINAL_TECHNICAL_RECONCILIATION_V5_SRS_INTEGRATED.md`. |
| Agent 4 Seller & Admin UI Acceptance Audit | **NOT RECOVERED — VERIFICATION BLOCKED** as a standalone audit. PR descriptions provide limited implementation/CI evidence only. | No exact report path; Agent 4 coordination status is in `docs/agents/AGENT_4_SELLER_ADMIN_UI_AUDIT.md`. |
| Agent 1 Final Customer API Reconciliation & Frontend-Backend Gap Matrix | **NOT RECOVERED — VERIFICATION BLOCKED** as a complete exact report. A prior `AGENT1_CUSTOMER_API_CONTRACT_REVIEW.md` was found in Library material, not as a repository file. | No exact canonical GitHub path. Current status is `docs/agents/AGENT_1_CUSTOMER_FRONTEND_STATUS.md`. |
| Existing development and integration handoffs | Historical snapshots; verify dates/SHAs before relying on them. | `docs/DEVELOPMENT_HANDOFF.md`, `docs/IMPLEMENTATION_CONTINUATION.md`, `docs/INTEGRATION_HANDOFF.md`, `docs/IMPLEMENTATION_STATUS.md`. |
| UI foundation mapping | Existing main document; limited UI foundation scope, not complete acceptance. | `docs/UI_UX_SRS_MAPPING.md`. |

### 3.1 Owner D1–D18 decision register — approved direction and unresolved elements

The entries below summarize the latest available Owner-decision context; they are not substitutes for the unrecovered original specifications. Items explicitly marked unresolved remain unresolved. Do not expand any entry beyond its stated direction.

| ID | Current direction / status |
|---|---|
| D1 | Checkout is the canonical customer purchase aggregate: Checkout → Order → OrderItem. |
| D2 | Exactly one Order per distinct `(checkoutId, shopId, branchId)`; `Order.branchId` mandatory; same-Shop multi-Branch Checkout allowed; database-enforced shop/branch consistency required. |
| D3 | Checkout placement is all-or-nothing in one transaction, including Orders, OrderItems, reservations, Inventory and StockMovement effects after revalidation. |
| D4 | PR #36 is the logical schema/migration starting point, **not approved unchanged**. PR #35 is not to be applied as a competing migration lineage. Any later consolidation proposal requires explicit reconciliation against D1/D2 and Owner approval. Migrations are forward-only with unique timestamps. |
| D5 | Agent 1: customer frontend. Agent 2: Prisma schema, migrations, database constraints/RLS/grants. Agent 3: NestJS backend/API/transaction orchestration. Agent 4: Seller/Admin frontend. Owner: policy and separate approval gates. |
| D6 | COD-first Release 1; never simulate successful online payment. |
| D7 | Quote does not reserve stock. Reservation occurs only in successful atomic placement after revalidation. |
| D8 | Checkout-scoped Payment begins PENDING. COD collection must be auditable/idempotent; Payment becomes PAID only after the approved completion condition (all applicable Orders' successful delivery and confirmed collection). |
| D9 | Partially resolved: approved cancellation releases its linked reservation. Expiry and failed-delivery release behavior remain unresolved; do not infer from the legacy 15-minute temporary-reservation worker. |
| D10 | Payment, PaymentEvent, Transaction, Refund and ReturnRequest are distinct concepts; do not conflate financial evidence with order/return workflow. |
| D11 | Idempotent, auditable stock/financial operations; preserve historical evidence and do not silently rewrite it. |
| D12 | NestJS is the authoritative application DB access layer. |
| D13 | Versioned canonical quote fingerprint, server-side request validation, durable scoped idempotency, same-request replay and changed-request conflict. Exact scope/retention/payload remains technical work. |
| D14 | Agent 3 owns reservation backend business rules; Agent 2 owns physical constraints. |
| D15 | Agent 3 owns seller backend business rules; server-side tenant/shop/branch authorization and Agent 2 database integrity are both required. |
| D16 | Privileged Admin actions require server authorization, tenant isolation, sensitive-action audit and ordinary-user audit immutability. MFA/retention details must be verified against approved source. |
| D17 | **CONDITIONAL IMPLEMENTATION AUTHORIZATION GRANTED** by the Owner correction recorded 20 Dec 2026 (conversation-derived). The exact D17 condition wording/source attachment was not recovered; do not invent it. Earlier Owner context identified prerequisite decision gates that must be verified before dependent implementation: physical schema approval; resolution of D9; a defined/approved D13 quote-fingerprint and idempotency contract; approved COD representation/API; and D18 settlement-policy confirmation. Technical readiness and exact specification verification remain NOT ESTABLISHED/BLOCKED. This grant does not itself approve a schema, migration, shared DB operation/data write, PR merge or deployment. Preserve the earlier V5 `NOT GRANTED` wording as historical evidence. |
| D18 | On failed delivery, refund only if the customer requests it; otherwise preserve the original payment and arrange redelivery without collecting the already-paid amount again. Seller determines date; product must be available. Do not invent restocking duties, refund formulas or extra policy. |

### 3.2 Owner R-01–R-05 decision register

| ID | Binding direction |
|---|---|
| R-01 | Keep temporary `InventoryReservation` separate from order-linked `OrderReservation`. |
| R-02 | Preserve OrderReservation history; at most one active row per OrderItem. Exact active-state predicate/SQL must come from the recovered approved specification. |
| R-03 | OrderReservation has no automatic time-based expiry. Do not reuse the legacy InventoryReservation expiry worker for it. |
| R-04 | Versioned canonical quote fingerprint and durable scoped idempotency; same identity + same payload replays; changed payload conflicts. |
| R-05 | PaymentEvent is the sole COD collection evidence model; multiple partial Order-level collection events allowed; do not create CODCollection. |

## 4. Document/report authority and precedence

1. Exact Owner-approved specification/contract and explicit Owner decisions control policy.
2. Current merged `main` source and migrations establish what is implemented in the baseline.
3. Open PRs establish proposed work only; their PR descriptions and CI claims are not merged implementation.
4. Agent reports are evidence and coordination records, not policy approvals.
5. This index is navigation/coordination only. It cannot amend policy, approve schema, approve migration SQL, or authorize a merge/deployment.

## 5. Current GitHub PR snapshot (20 Dec 2026)

All listed open PRs below are unmerged at snapshot time; check GitHub live before acting.

| PR | Scope / owner evidence | State and head | Coordination |
|---|---|---|---|
| [#31](https://github.com/tanvir22999/SmartMart/pull/31) | Admin MFA/dashboard; backend and Admin UI; PR body claims Agent 3 backend. | Open, Draft; `f931469f427bc2733363e5353b758b83f5bedca4`. | Admin privileged operations depend on MFA; current main does not include this PR. |
| [#35](https://github.com/tanvir22999/SmartMart/pull/35) | Checkout/order backend + customer checkout/order UI files; PR description labels it Agent 1 backend consolidation, conflicting with D5 frontend/backend split. | Open, Draft; head `f6593065338bcbc5cd51ecf361f1db64d905c446`. | Do not treat as canonical/merged. Changed files include `prisma/schema.prisma`, a checkout migration, `apps/api/src/orders/**`, and customer checkout/order UI. Requires ownership clarification and D1/D2/D4/V2 reconciliation. |
| [#36](https://github.com/tanvir22999/SmartMart/pull/36) | Checkout/order schema foundation. | Open, Draft; `b6f40d374a85939283249019c24fe09b002df961`. | D4 logical starting point only, not approved unchanged. |
| [#37](https://github.com/tanvir22999/SmartMart/pull/37) | Customer marketplace discovery UI; PR description says Agent 2 customer UI audit/work. | Open, Draft; `3e4b16c465d082ef7b977c9e862a487f0fe06682`. | Not evidence of Agent 1 delivery; contains `docs/AGENT2_CUSTOMER_UI_AUDIT.md` and customer homepage changes. |
| [#38](https://github.com/tanvir22999/SmartMart/pull/38) | Seller dashboard and offline sales history; PR body says Agent 3 backend + Seller UI slice. | Open, Draft; `28cf8235ae5178011439e158e4005d32d1401cf9`. | Online seller order workflow depends on Checkout/Order API; PR body reports CI success run 50326020341. |
| [#39](https://github.com/tanvir22999/SmartMart/pull/39) | SRS traceability/gap/roadmap documentation. | Open, Draft; `f432eb51bbe8f005ff8ac36502136d71d6083576`. | Documentation-only; changes SRS tracker, gap analysis and roadmap. Keep this coordination PR separate. |
| [#40](https://github.com/tanvir22999/SmartMart/pull/40) | Admin Category/Brand/Attribute management; PR body says Agent 3 backend + Agent 4 Admin UI. | Open, Draft; `531c237d53197e3c37ea024de947f85a38175fdb`. | PR body reports CI run 50521207012 success; Admin MFA dependency on #31 remains; do not mark VERIFIED until integrated and re-tested. |

Merged PR #34 added Seller branch delivery settings (delivery methods/zones/exceptions) and is already on baseline. It is not to be duplicated. PR #32 nearby shop map and #33 cart are also recorded as merged in existing docs; baseline includes their work.

## 6. Agent ownership and coordination map

| Agent | Primary ownership | Must coordinate with | Report |
|---|---|---|---|
| Agent 1 | Customer frontend: customer-facing cart, quote/checkout/order screens and customer journey. | Agent 3 for API contracts; Agent 2 for approved Checkout/Order/Payment schema; Owner for unresolved policy. | [Agent 1 status](./agents/AGENT_1_CUSTOMER_FRONTEND_STATUS.md) |
| Agent 2 | Prisma schema/config, migration design/SQL, DB constraints/indexes/FKs/triggers, RLS/grants and schema compatibility evidence. | Agent 3 for service/transaction model; Agents 1/4 for consumer needs; Owner for schema/migration approvals. | [Agent 2 report](./agents/AGENT_2_SCHEMA_COMPATIBILITY_REPORT.md) |
| Agent 3 | NestJS backend APIs, DTOs, authorization, services, transaction orchestration, idempotency, lifecycle and backend tests. | Agent 2 for persistence constraints; Agent 1 customer contracts; Agent 4 seller/admin contracts; Owner for policy. | [Agent 3 status](./agents/AGENT_3_BACKEND_LIFECYCLE_STATUS.md) |
| Agent 4 | Seller/Admin frontend acceptance and implementation. | Agent 3 for API/role/error contracts; Agent 2 for schema-backed fields; Owner for Admin/security decisions. | [Agent 4 audit](./agents/AGENT_4_SELLER_ADMIN_UI_AUDIT.md) |
| Owner | Approves policies, exact specifications, schema/migrations, PR merges and deployments via separate gates. | All agents. | Owner decisions are recorded in approved source documents and PR references. |

## 7. Existing reports and source paths

### Mainline repository documents

- `docs/DEVELOPMENT_HANDOFF.md`
- `docs/IMPLEMENTATION_CONTINUATION.md`
- `docs/IMPLEMENTATION_STATUS.md`
- `docs/INTEGRATION_HANDOFF.md`
- `docs/SRS_IMPLEMENTATION_STATUS.md`
- `docs/UI_UX_SRS_MAPPING.md`
- `docs/SmartMart_Software_Requirements_Specification_SRS.pdf`
- `docs/UPLOAD_LIFECYCLE.md`
- `docs/SESSION_LIFECYCLE.md`

### Reports available outside repository (not yet canonical GitHub paths)

- `SMARTMART_AGENT2_AGENT3_FINAL_TECHNICAL_RECONCILIATION_V5_SRS_INTEGRATED.md` — preserved by this PR.
- `AGENT3_BACKEND_FILE_OWNERSHIP_MANIFEST.md` — Library source; findings are not all freshly reverified in this PR.
- `AGENT3_BACKEND_READINESS_AUDIT.md` and `AGENT3_API_CONTRACT_RECONCILIATION.md` — prior handoff sources; use report-level limitations.
- `AGENT1_CUSTOMER_API_CONTRACT_REVIEW.md` — Library source, not a repository file.
- Exact Agent 1 Final Customer API Reconciliation, Agent 3 J-01–J-14 report, and Agent 4 Seller/Admin UI Acceptance Audit — not recovered as exact standalone sources.

## 8. Current implementation status (do not overstate)

- Main baseline includes the existing auth, customer, catalogue, cart, seller business/branch, verification, listing, inventory, offline-sales and delivery-settings foundations described by mainline reports.
- Main baseline Prisma schema blob: `d66b5aa040a112f68628d2a757981387af6082b8`. Baseline has no canonical Checkout, Order, OrderItem, Payment, PaymentEvent, Refund or OrderReservation model, according to the inspected V5 baseline evidence.
- Checkout/order/payment work in #35/#36 remains open-PR work, not merged-main implementation. PR #35 description currently claims broad checkout/order functionality and test coverage, but must be evaluated at its live head and reconciled to approved V2/contract.
- PR #31 Admin MFA/dashboard is open/draft; #40 Admin catalogue management is open/draft and says MFA is a dependency.
- PR #38 Seller dashboard/sales history is open/draft; online seller order workflow is dependent on the order API.
- PR #37 Customer marketplace homepage improvement is open/draft and is described as Agent 2 work.
- PR #39 SRS Stage 2 documentation is open/draft.
- No claim of full SRS acceptance or production readiness.

## 9. Separate approval gates

| Gate | What it approves | Does not approve |
|---|---|---|
| Policy/specification approval | Exact business rules and authoritative source version. | Schema, migration execution, merge or deployment. |
| Schema approval | Exact Prisma models, fields, relations, constraints and indexes. | Migration execution or production DB writes. |
| Migration approval | Exact ordered migration SQL and target-environment plan. | Execution itself unless separately granted. |
| Database-operation approval | Explicit execution against named DB/environment, rollback/backup/verification plan. | PR merge or deployment. |
| PR merge approval | Specific PR/head/base after review and checks. | Production deployment. |
| Deployment approval | Specific artifact/environment and release/rollback plan. | Any unapproved database operation. |

D17 is conditionally granted, but its exact condition wording was not recovered. The previously identified prerequisite decision gates listed in D17 remain to be verified; this index does not assert that the list is exhaustive or quote the missing condition text. Technical readiness remains unestablished. All separate schema, migration, database-operation, merge and deployment gates above remain. No shared DB migration, shared-data mutation, merge or deployment is authorized by this documentation PR.

## 10. Outstanding blockers and dependencies

1. Recover exact Physical Schema Specification V2 and full Payment & Reservation Technical Contract v1; verify version, approval provenance and exact text.
2. Recover the exact Agent 3 J-01–J-14 lifecycle report and Agent 4 Seller/Admin acceptance audit; recover Agent 1 final reconciliation/gap matrix.
3. Reconcile PR #35 and #36 migration lineage against D1/D2/D4 and the recovered V2. No schema head is approved merely because it is open or mergeable.
4. Resolve D9 expiry/failed-delivery behavior (cancellation release is approved; expiry and failed-delivery release remain unresolved).
5. Verify exact R-02 active-state set and partial unique index predicate from approved V2.
6. Resolve R-04 idempotency scope, canonical payload/version, retention, replay-result storage and concurrency behavior.
7. Resolve R-05 PaymentEvent event taxonomy, Order/Checkout integrity, append-only enforcement and duplicate prevention.
8. Agent 3 must provide backend transaction/lock/idempotency evidence and test matrix; Agent 2 must map exact DB enforcement.
9. Agent 1 and Agent 4 need stable, versioned API contracts and dependency reports before checkout/order/seller-order UI acceptance.
10. PR #31 MFA and PR #40 Admin catalogue must be integrated/retested together before Admin security acceptance.
11. PR #38 Seller dashboard depends on online order lifecycle API for online-order reporting and order management.
12. No production migration/DB write, merge or deployment without the corresponding separate Owner gate.

## 11. Documentation maintenance

Every report update must include: date (Asia/Dhaka), baseline/head SHA, source type, exact paths, PR/commit links, test run ID + status, known overlap, unresolved dependencies and next task. Mark superseded reports as historical; never delete or silently rewrite an approved original. This index is maintained in a dedicated documentation-only PR and must not be merged with implementation changes.


## 12. SRS and cross-agent report alignment (20 Dec 2026)

The consolidated SRS-to-Agent 1/2/3/4 alignment, source authority rules, Owner decision precedence, stale PR #39 corrections, cross-agent dependencies and evidence gates are recorded in [SMARTMART_SRS_CROSS_REPORT_ALIGNMENT_2026-12-20.md](./SMARTMART_SRS_CROSS_REPORT_ALIGNMENT_2026-12-20.md).

**All agents must read this report before checkout, payment, reservation, Seller/Admin UI or customer-order work.** In particular:
- PR #39 remains open Draft/unmerged; its older #35-canonical / #36-superseded and Agent 1 backend ownership statements conflict with later Owner-approved D4/D5 and must not be followed.
- D2 branch-level Order grouping, O-01/B-01 Checkout-scoped Payment, R-05 PaymentEvent COD evidence, R-01/R-03 reservation separation, D18 redelivery policy and conditional D17 authorization govern over older SRS wording/proposals.
- Exact Physical Schema V2 and complete Payment & Reservation Contract v1 remain NOT RECOVERED. The SRS and decision summaries do not replace them.
- Detailed per-requirement SRS tracking remains in PR #39 until separately reviewed/merged; its status is not mainline while the PR remains open.
- This index/report does not authorize implementation beyond D17's conditions, schema/migration execution, shared DB operations, PR merges or deployment.


## 13. Agent 2 consolidated schema/database compatibility audit (20 Dec 2026)

The complete read-only inventory, SRS entity mapping, D1–D18/R-01–R-05 compatibility matrix, PR #35/#36 lineage conflict, constraint/index/security gap register, missing-specification dependencies, safe preparation backlog, Agent 1/3/4 integration requirements, and migration acceptance/rollback checklist are recorded in [AGENT_2_CONSOLIDATED_SCHEMA_DATABASE_COMPATIBILITY_AUDIT_2026-12-20.md](./agents/AGENT_2_CONSOLIDATED_SCHEMA_DATABASE_COMPATIBILITY_AUDIT_2026-12-20.md).

**Status:** schema/migration readiness NOT ESTABLISHED. The audit is read-only; exact Physical Schema V2 and complete approved Payment & Reservation Contract v1 remain NOT RECOVERED. This report does not approve schema changes, migration execution, shared DB writes, PR merges or deployment. All evidence limitations and separate Owner approval gates remain binding.
