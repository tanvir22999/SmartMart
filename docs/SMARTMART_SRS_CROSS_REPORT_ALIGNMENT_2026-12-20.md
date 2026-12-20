# SmartMart — SRS and Cross-Agent Report Alignment
**Review date:** 20 December 2026 (Asia/Dhaka)  
**Repository:** `tanvir22999/SmartMart`  
**Code baseline reviewed by the reports:** `6b2a89336dd7c3a8b0057329bb446dab5df03cc2`  
**Documentation home:** PR #41 — `docs/central-agent-coordination`  
**Classification:** Documentation synthesis; not a policy approval, schema approval, implementation authorization, merge authorization, or runtime verification.

## 1. Purpose and source set

This report brings the SRS and the currently recoverable Agent 1–4 / joint reports into one navigable coordination record. It distinguishes requirements, Owner-approved policy, verified baseline facts, open-PR claims, proposals, and missing evidence.

### 1.1 SRS source verified

The canonical SRS is `docs/SmartMart_Software_Requirements_Specification_SRS.pdf` on `main`, blob `11117389f0d419778e277ee432c37180526320fa`.

- Title: SmartMart Software Requirements Specification.
- Version 1.0, dated 12 December 2026.
- Status: **draft for review**; its document-control page says it specifies requirements and does not describe an already implemented system.
- 151 PDF pages (150 printed pages plus cover).
- 17 numbered chapters and appendices A–E.
- Reported inventory: 136 functional requirements, 56 non-functional requirements, 83 database entities/tables, 200 API endpoints, 19 diagrams and 287 traceability statements.

The SRS is a requirements/design baseline. It is not proof of code, API, database or UI implementation, and it is not Agent 2's later Physical Schema Specification V2 or the complete Payment & Reservation Contract v1.

### 1.2 Reports available in the central PR

The following current coordination reports are in this PR:

| Report | Purpose | Evidence limitation |
|---|---|---|
| `docs/agents/AGENT_1_CUSTOMER_FRONTEND_STATUS.md` | Customer frontend ownership, PR #35/#37, dependencies and gaps | PR metadata / prior handoff summary; not a fresh full UI/API acceptance run |
| `docs/agents/AGENT_2_SCHEMA_COMPATIBILITY_REPORT.md` | Baseline schema, D1–D18/R-01–R-05 compatibility, PR #35/#36 lineage and DB blockers | Read-only report; exact V2 and Contract v1 absent |
| `docs/agents/AGENT_3_BACKEND_LIFECYCLE_STATUS.md` | Backend baseline, lifecycle, API/transaction dependencies and blockers | Exact J-01–J-14 report not recovered; no new tests run |
| `docs/agents/AGENT_4_SELLER_ADMIN_UI_AUDIT.md` | Seller/Admin UI evidence, dependencies and acceptance gaps | Coordination summary; exact Seller/Admin UI Acceptance Audit not recovered |
| `docs/agents/SMARTMART_AGENT2_AGENT3_FINAL_TECHNICAL_RECONCILIATION_V5_SRS_INTEGRATED.md` | Joint schema/backend reconciliation with SRS addendum | Preserve as historical source; its older D17 wording is not current |

### 1.3 Additional recoverable SRS / Agent reports

- PR #39, [SRS traceability, gap analysis and roadmap](https://github.com/tanvir22999/SmartMart/pull/39), contains `SRS_IMPLEMENTATION_STATUS.md`, `SRS_GAP_ANALYSIS.md` and `IMPLEMENTATION_ROADMAP.md`. It is **open, Draft and unmerged**. Its static requirement inventory is useful, but its roadmap contains stale assumptions identified in Section 5 below. Do not treat PR #39 as mainline or follow its stale sequencing/ownership statements.
- Library handoff copies include `AGENT3_SCHEMA_API_COMPATIBILITY_REVIEW.md`, `AGENT3_BACKEND_API_CONTRACT.md` and `AGENT3_IMPLEMENTATION_PLAN.md`. These are useful source reports/proposals; the latter two are not approved policy or proof of implementation. Their exact versions should be retained as source material when separately added to the repository.
- A Library copy of `AGENT1_CUSTOMER_API_CONTRACT_REVIEW.md` exists, but it is not the requested final Customer API Reconciliation / Frontend-Backend Gap Matrix.
- Agent 2 archives and predecessor schema proposals are historical source material, not the exact revised V2.
- The exact Agent 3 J-01–J-14 final lifecycle report, exact Agent 4 Seller/Admin UI Acceptance Audit, and exact Agent 1 final API/gap matrix remain **NOT RECOVERED** as complete standalone originals.

## 2. Authority and evidence rules

Apply these rules to every report and every agent handoff:

1. Exact Owner-approved specifications and explicit Owner decisions govern policy.
2. The supplied SRS v1.0 is the requirements baseline, but its draft text cannot override later Owner-approved decisions.
3. The exact Physical Schema Specification V2 and complete Payment & Reservation Technical Contract v1 remain **NOT RECOVERED**. The SRS, predecessor proposals, PR schema drafts and decision summaries are not substitutes.
4. Merged `main` at the stated SHA is evidence of baseline implementation only. Open PRs are proposals until GitHub reports them merged.
5. CI claims copied from PR descriptions are not fresh verification. Reported test names are not proof that every acceptance criterion is covered.
6. Agent reports are evidence/coordination records, not policy approvals.
7. Never silently resolve a missing policy clause, invent schema fields, or convert a proposal into an approved contract.

Evidence labels used here:
- `SRS_REQUIREMENT`: requirement text directly stated in the supplied SRS v1.0.
- `OWNER_APPROVED_POLICY`: Owner decision preserved in the current project context.
- `VERIFIED_FROM_BASELINE_SOURCE`: source inspected at the exact baseline SHA.
- `OPEN_PR_PROPOSAL`: code or claim exists only on an unmerged PR.
- `REPORT_SUMMARY`: agent coordination summary, not the missing exact original report.
- `PROPOSED`: technical recommendation awaiting required review/approval.
- `NOT_RECOVERED` / `UNVERIFIED` / `NOT_PERFORMED`: evidence is absent or the relevant test/action was not executed.

## 3. Owner-approved decisions that refine the SRS

These are preserved policy directions, not reopened by this report:

| Decision | Binding direction for report alignment |
|---|---|
| D1 | Canonical purchase aggregate is **Checkout → Order → OrderItem**. Do not introduce a parallel CustomerOrder/SellerOrder aggregate. |
| D2 | One canonical Order per distinct `(checkoutId, shopId, branchId)`; `Order.branchId` is mandatory; same-Shop multi-Branch Checkout is allowed. |
| D3 | Checkout placement is all-or-nothing in one atomic transaction, including grouped Orders, OrderItems, reservation, Inventory and StockMovement effects. |
| D4 | PR #36 is the logical schema/migration starting point, **not approved unchanged**. PR #35 is excluded as a competing migration lineage. Any consolidation must be reconciled with D1/D2 and approved; migrations remain forward-only with unique timestamps. |
| D5 | Agent 1: Customer frontend. Agent 2: Prisma/schema/migrations/database constraints. Agent 3: NestJS backend/API/transactions. Agent 4: Seller/Admin frontend. Owner: policy and approvals. |
| D6 | Release 1 is COD-first. Do not simulate successful online payment. |
| D7 | Quote does not reserve stock; reservation occurs only in successful placement after revalidation. |
| D8 / O-01 / B-01 | Exactly one Checkout-scoped Payment per Checkout. Checkout and its PENDING Payment are created atomically at the trusted NestJS transaction boundary; UNIQUE(Payment.checkoutId) enforces at-most-one. |
| D9 | Preserve the approved D9 direction; expiry and failed-delivery reservation release details remain unresolved in the available exact source. Do not invent them or reuse the temporary reservation worker as policy. |
| D12 | NestJS is the authoritative application database write layer. |
| D13 / R-04 | Versioned canonical quote fingerprint and scoped durable idempotency: same key + same canonical payload replays; same key + different payload conflicts. Exact canonical inputs, retention and replay persistence still need technical definition against approved contract. |
| D17 | Conditional implementation authorization was granted by the Owner on 20 December 2026. It is not blanket permission. Technical readiness is not established; separate schema, migration, shared DB, PR merge and deployment gates remain. |
| D18 | Failed delivery: refund only if customer requests it; otherwise redeliver without collecting an already-paid amount again. Seller sets the redelivery date; product must be available. |
| R-01 | Keep temporary `InventoryReservation` distinct from order-linked `OrderReservation`. |
| R-02 | Preserve OrderReservation history; at most one active row per OrderItem. Exact active-state predicate remains blocked by missing V2. |
| R-03 | No automatic time-based expiry for OrderReservation. |
| R-05 | COD collection evidence is recorded through `PaymentEvent`, not a separate `CODCollection` model/table. Order-level collection events remain associated with the Checkout Payment. Payment stays PENDING until all applicable Order collections succeed, then becomes PAID. |

The above decision register does not reconstruct missing full clauses. Where an exact clause is not present, preserve the approved direction without inventing its implementation details.

## 4. SRS-to-agent responsibility map

The SRS contains requirements across Customer, Seller/Business, Administrator, AI and Additional modules. The mapping below is an ownership/navigation map; use PR #39's per-requirement tracker for the detailed 136-FR / 56-NFR status rows, subject to the stale-item corrections in Section 5.

| SRS area | Primary owner | Supporting owners | Required cross-agent contract |
|---|---|---|---|
| Customer identity, profile, addresses, cart, search, product details, comparison, checkout, order history and customer-side order actions | Agent 1 | Agent 3 API; Agent 2 schema; Agent 4 where seller state is displayed | Versioned API DTOs, branch allocation, quote/fingerprint/idempotency, status/error/loading states |
| Seller onboarding, business/branch profile, catalogue, listing, inventory, offline sales, online order inbox, fulfilment, COD collection, seller reports | Agent 4 for UI; Agent 3 for backend | Agent 2 schema; Agent 1 customer lifecycle | Tenant/branch-scoped APIs, lifecycle transitions, immutable financial/stock evidence |
| Admin users, MFA, sellers, taxonomy, complaints, disputes, payments, audit, settings and monitoring | Agent 4 for UI; Agent 3 for backend/authorization | Agent 2 schema/RLS/grants; Owner for privileged policy | Server-side role/MFA enforcement, audit contract, least privilege, admin action matrix |
| AI assistant, search interpretation, voice, seller AI actions and usage | Agent 3 for backend integration; frontend ownership by consuming surface | Agent 1 customer UI; Agent 4 seller/admin UI; Agent 2 persistence | Tool-backed facts, explicit confirmation for writes, usage limits, privacy, fallback and audit |
| Database, entity integrity, indexes, constraints, triggers, migrations, RLS and grants | Agent 2 | Agent 3 transaction/runtime integration; Agents 1/4 consumers | Approved physical schema, exact migration lineage, disposable DB replay and DB access matrix |
| NFRs: performance, reliability, security, privacy, accessibility, localisation, observability, backup/restore | Shared by layer; each agent owns its layer | Agent 2 DB; Agent 3 API/security; Agents 1/4 UI; Owner release gate | Named measurable acceptance tests and evidence per NFR |

### 4.1 Key SRS workflow dependencies

- Verified seller/business and approved listings → public discovery/search/product details.
- Customer identity + saved address + cart + branch delivery settings → quote → atomic Checkout placement.
- Checkout → branch-specific Orders → customer history/tracking and seller inbox/fulfilment.
- Successful Order delivery + COD collection evidence → Checkout Payment completion according to approved policy.
- Delivered Order → review/return/dispute workflows under their own approved lifecycle.
- Admin MFA/authorization → all privileged Admin pages and endpoints.
- Notifications, messaging and AI depend on their own event, privacy, authorization and usage contracts; they must not be represented as complete merely because a UI placeholder exists.

## 5. Conflicts and stale statements that agents must not follow

### 5.1 PR #39 roadmap contains stale ownership and checkout lineage statements

PR #39 is an earlier SRS Stage 2 draft and remains open/unmerged. Its roadmap text says #35 is canonical, #36 is superseded, and assigns backend order code to Agent 1. Those statements conflict with the later preserved Owner decisions D4 and D5. Therefore:
- Do not follow PR #39's #35-canonical / #36-superseded recommendation.
- Do not assign NestJS backend ownership to Agent 1.
- Use D4 and D5 as the current approved direction.
- PR #39's requirement inventory and gap analysis may be used as static reference only after correcting stale status/ownership assumptions.
- Do not merge PR #39 or #35/#36 on the strength of the roadmap.

### 5.2 SRS general wording is refined by later Owner decisions

- Where SRS checkout wording is less specific, D2 governs: one Order per `(checkoutId, shopId, branchId)`, not merely one per Shop.
- Where older proposals use a separate COD collection table, R-05 governs: PaymentEvent is the collection evidence; no CODCollection table/model.
- Where SRS or old implementation plans describe generic Payment per Order, O-01/B-01 govern: one Payment per Checkout.
- Where a legacy temporary reservation worker expires InventoryReservation, R-01/R-03 prohibit treating that as OrderReservation expiry policy.
- Where older drafts imply another COD collection on D18 redelivery, D18 prohibits collecting again for an already-paid amount.

### 5.3 Historical report wording

The supplied V5 report retains historical D17 wording that said implementation authorization was not granted. The later Owner correction grants D17 conditionally. Preserve the original V5 wording as historical evidence, but the central current status is **D17 CONDITIONALLY AUTHORIZED; implementation readiness NOT ESTABLISHED**.

## 6. Current baseline and open-PR status

The central reports use baseline `6b2a89336dd7c3a8b0057329bb446dab5df03cc2`. The V5/Agent 2 reports say that baseline Prisma schema contains 36 models and 18 enums, but does not contain the canonical Checkout, Order, OrderItem, Payment, PaymentEvent, Refund or OrderReservation models. Existing `InventoryReservation` is temporary and is not OrderReservation.

- PR #41: current central documentation PR; open Draft; documentation-only.
- PR #39: SRS traceability/gap/roadmap documentation; open Draft and unmerged.
- PR #35/#36: checkout/order candidates with conflicting migration lineage; neither is merged-main implementation.
- PR #31/#38/#40: open-PR work described in the Agent reports; do not treat PR descriptions or historical CI claims as current acceptance.

Always fetch current GitHub PR head, changed files, CI and review status before making a PR decision. The snapshots in the Agent reports are dated 20 December 2026 and can become stale.

## 7. Consolidated blockers and acceptance evidence

| Gate | Current status | Evidence needed to close |
|---|---|---|
| Exact Physical Schema Specification V2 | **NOT RECOVERED** | Original complete 18-section file/message and verifiable Owner approval provenance |
| Complete Payment & Reservation Technical Contract v1 | **NOT RECOVERED** | Original complete contract including clauses/appendices and verifiable Owner approval provenance |
| Agent 3 J-01–J-14 exact report | **NOT RECOVERED** | Original report/version |
| Agent 4 exact Seller/Admin UI Acceptance Audit | **NOT RECOVERED** | Original acceptance matrix, evidence and test mapping |
| Agent 1 final Customer API reconciliation/gap matrix | **NOT RECOVERED** | Exact final report and evidence |
| D9 / R-02 / R-04 exact physical and lifecycle mapping | **BLOCKED** where exact predicates/clauses are needed | Map approved wording to schema/API/tests; do not infer missing policy |
| Checkout/Payment/COD/OrderReservation schema acceptance | **NOT ESTABLISHED** | Exact V2 + Contract review and Agent 2 compatibility evidence |
| API lifecycle and transaction acceptance | **NOT ESTABLISHED** | Agent 3 contract/lock graph, transaction-client propagation, idempotency and concurrency tests |
| Customer/Seller/Admin UI acceptance | **PARTIAL / NOT FULLY VERIFIED** | FR-by-FR screen/action/test evidence, accessibility, tenant isolation and real API integration |
| Migration readiness | **NOT ESTABLISHED** | Exact migration lineage, migration-history reconciliation, fresh disposable PostgreSQL replay, upgrade/drift/rollback evidence |
| Live DB/RLS/grants state | **UNVERIFIED in this review** | Separately authorized read-only inspection and evidence |
| Runtime/CI/load/security/accessibility/restore tests | **NOT PERFORMED by this documentation update** | Named test runs at frozen commit SHA with results |

## 8. Required agent update protocol

Every agent should use this PR and its linked reports as the shared handoff:

1. Read this report, the central index, the SRS and the latest report for their role.
2. Read the current Owner-approved decision register; do not rely on stale PR #39 roadmap wording.
3. Confirm the current `main` SHA, own branch/head, dirty worktree, open PRs and overlapping file ownership before changing anything.
4. Update only their owned report and assigned paths; one editor per shared file.
5. For every claimed requirement, record SRS FR/NFR ID, relevant screen/route/model, exact implementation SHA/PR, test name/run and evidence status.
6. Keep `MERGED_MAIN`, `OPEN_PR_PROPOSAL`, `SUPPLIED_REPORT`, `OWNER_APPROVED_POLICY`, `PROPOSED` and `NOT_VERIFIED` distinct.
7. Link dependencies and blockers to the other agents' reports and PRs. Do not create parallel or duplicate checkout/payment models.
8. Stop any task whose correctness depends on missing exact V2/Contract clauses; request the original source rather than reconstructing it.

## 9. Authorization and execution statement

This is a documentation synthesis based on the supplied SRS, recoverable reports and preserved Owner decisions. It does not claim full runtime conformance or implementation readiness.

- D17 remains conditionally authorized, not blanket permission.
- Exact V2 and Contract v1 remain NOT RECOVERED.
- Implementation readiness remains NOT ESTABLISHED.
- No Prisma schema, migration SQL, application source, shared database, tests, deployment configuration or production data was changed by this report.
- No migration, shared database write, implementation PR merge or deployment is authorized by this report.
