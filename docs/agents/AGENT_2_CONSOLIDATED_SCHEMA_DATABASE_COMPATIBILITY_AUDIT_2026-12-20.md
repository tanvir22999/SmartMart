# Agent 2 — Consolidated Schema & Database Compatibility Readiness Audit

**Review date:** 20 December 2026 (Asia/Dhaka)  
**Repository:** tanvir22999/SmartMart  
**Required baseline:** 6b2a89336dd7c3a8b0057329bb446dab5df03cc2  
**Baseline Prisma schema blob:** d66b5aa040a112f68628d2a757981387af6082b8  
**Baseline Prisma config blob:** 555d63360e656d8fea4eeb005a3783c325824e66  
**Status:** READ-ONLY EVIDENCE AUDIT — SCHEMA/MIGRATION READINESS NOT ESTABLISHED  
**Target:** Existing documentation PR #41, branch docs/central-agent-coordination.

## 0. Executive summary

This report consolidates the Agent 2 baseline schema inventory, SRS entity mapping, D1–D18/R-01–R-05 compatibility, PR #35/#36 migration-lineage conflicts, constraint/index/relation gaps, missing specification dependencies, safe preparation backlog, and migration acceptance/rollback evidence requirements.

**Conclusion:** the inspected baseline does not contain the canonical Checkout → Order → OrderItem and Payment/PaymentEvent/OrderReservation structures required by the available decision context. PR #36 is only the logical starting point under D4 and is not approved unchanged. PR #35 must not be combined with #36 as a competing migration lineage. Exact Physical Schema Specification V2 and the complete approved Payment & Reservation Technical Contract v1 were not recovered. Checkout/Order/Payment schema compatibility is therefore BLOCKED and migration readiness is NOT ESTABLISHED.

This is a documentation/evidence report, not an implementation proposal. It does not reconstruct missing specifications, resolve policy gaps by inference, authorize schema edits, generate or execute migrations, write to a database, merge PRs, or deploy.

### Evidence labels

- **BASELINE SOURCE:** repository content inspected at the stated baseline; not a claim about a later main tip.
- **SUPPLIED REPORT / SRS:** supplied documents or prior evidence reports.
- **OWNER DECISION CONTEXT:** summarized decision context available in conversation; not a substitute for exact source text or provenance.
- **OPEN-PR PROPOSAL:** branch content or PR description; not merged-main implementation or approved schema.
- **HISTORICAL SNAPSHOT:** earlier inspection; not fresh live verification.
- **UNRESOLVED / NOT RECOVERED:** required evidence or exact policy is unavailable.

## 1. Scope, authority and limitations

### 1.1 Scope
1. Baseline Prisma model/enum/configuration inventory.
2. SRS conceptual-entity-to-Prisma mapping.
3. D1–D18 and R-01–R-05 compatibility classification.
4. PR #35/#36 schema and migration-lineage conflict.
5. Existing/missing constraints, indexes, relations, tenant controls and database evidence.
6. Exact missing-specification dependencies.
7. Read-only preparation tasks.
8. Migration acceptance, rollback, restore and verification evidence checklist.

### 1.2 Source availability

| Source | Audit treatment |
|---|---|
| SRS v1.0 PDF, 12 Dec 2026 | Available requirements baseline; not implementation proof and not a replacement for V2. |
| Central Documentation Index on PR #41 branch | Inspected; source register and decision summaries used with stated limitations. |
| Agent 2 Schema Compatibility Report on PR #41 branch | Inspected; expanded by this report. |
| Agent 2/3 V5 SRS-integrated reconciliation | Available supplied evidence; not exact V2 or complete Contract v1. |
| SMARTMART_SRS_CROSS_REPORT_ALIGNMENT_2026-12-20.md | Referenced by the index, but exact file content was not independently retrieved in this audit. |
| Exact Physical Schema Specification V2 | NOT RECOVERED. Do not reconstruct its 18 sections from summaries or drafts. |
| Complete approved Payment & Reservation Technical Contract v1 | NOT RECOVERED. Decision summaries are not exact clause text or provenance. |
| PR #35 and #36 | Open-PR proposals only; neither is merged-main implementation or an approved schema head. |
| Live database | Prior historical snapshot exists; no fresh live DB verification or test rerun is claimed. |

### 1.3 Authority rules
1. Exact Owner-approved specifications and explicit Owner decisions control policy.
2. Merged baseline source establishes what was implemented at that baseline.
3. Open PRs establish proposed work only.
4. Reports and summaries are evidence/coordination artifacts, not approvals.
5. Missing clauses must remain missing; do not invent field names, state sets, predicates, SQL or lifecycle behavior.
6. D17 conditional authorization is not schema approval, migration execution approval, shared-DB write approval, PR merge approval or deployment approval.

## 2. Baseline schema and configuration inventory

### 2.1 Inspected artifacts

| Artifact | Baseline blob SHA | Finding |
|---|---|---|
| prisma/schema.prisma | d66b5aa040a112f68628d2a757981387af6082b8 | Inspected baseline Prisma schema. |
| prisma.config.ts | 555d63360e656d8fea4eeb005a3783c325824e66 | Prisma schema/migration configuration inspected. |
| Current main tip SHA | Not independently confirmed in this audit | Do not state that baseline SHA is necessarily current main tip. |

The Prisma configuration points to the schema and prisma/migrations, uses DATABASE_URL and supports optional SHADOW_DATABASE_URL.

### 2.2 Model inventory — 36 models

| Domain | Models |
|---|---|
| Identity/access | User, UserRole, CustomerProfile, CustomerAddress, UserSession, VerificationCode, ConsentRecord, LoginAttempt |
| Seller/business | SellerProfile, Shop, ShopBranch, BranchOpeningHour, BranchClosure, BusinessVerification, VerificationDocument |
| Files/audit | StoredFile, AuditLog |
| Catalogue | Category, Brand, Attribute, Product, ProductVariant, Synonym |
| Listings | Listing, ListingMedia, PriceHistory |
| Inventory | Inventory, InventoryReservation, StockMovement |
| Cart/sales | Cart, CartItem, OfflineSale, OfflineSaleLine |
| Delivery | BranchDeliverySettings, DeliveryZone, InventoryDeliveryException |

The baseline report counts 18 enums. No canonical Checkout/Order/Payment lifecycle enum family was identified.

### 2.3 Required purchase/financial models absent from baseline

Checkout, Order, OrderItem, Payment, PaymentEvent, Transaction, Refund, ReturnRequest and OrderReservation.

This is a finding about the inspected baseline schema only, not open PR branches or later unverified commits.

## 3. SRS conceptual entity-to-model mapping

The V5 reconciliation reports 83 conceptual SRS entities and 36 Prisma models. This is a domain-level coverage classification, not a declaration that every SRS concept is required in Release 1.

| SRS area / concept | Baseline model coverage | Classification / note |
|---|---|---|
| User, role, session, verification, consent | User, UserRole, UserSession, VerificationCode, ConsentRecord, LoginAttempt | Present; fields and behavior need separate traceability. |
| Customer profile/address | CustomerProfile, CustomerAddress | Present; geospatial physical dependency needs verification. |
| Seller, shop, branch | SellerProfile, Shop, ShopBranch | Present. |
| Branch hours/closures | BranchOpeningHour, BranchClosure | Present. |
| Business verification/documents | BusinessVerification, VerificationDocument, StoredFile | Present. |
| Category, brand, attributes | Category, Brand, Attribute | Present. |
| Product and variants | Product, ProductVariant, Synonym | Present. |
| Listing, media, price history | Listing, ListingMedia, PriceHistory | Present. |
| Inventory and stock audit | Inventory, InventoryReservation, StockMovement | Present; temporary InventoryReservation is not OrderReservation. |
| Cart | Cart, CartItem | Present; not a canonical Checkout. |
| Offline/POS sale | OfflineSale, OfflineSaleLine | Present; not online Checkout/Order. |
| Checkout | None | Missing. |
| Grouped Order/OrderItem | None | Missing. |
| Order status history | None identified | Missing from inspected schema; release scope needs traceability. |
| Payment/PaymentEvent | None | Missing. |
| Transaction/Refund/ReturnRequest | None | Missing. |
| OrderReservation | None | Missing; must remain distinct from InventoryReservation. |
| Subscription/payout | None identified | Missing; release scope not inferred. |
| Favorites/alerts/reviews/messaging/notifications | None identified | Missing; release scope not inferred. |
| Complaints/moderation/advertising | None identified | Missing; release scope not inferred. |
| Coupons/loyalty/referrals | None identified | Missing; release scope not inferred. |
| AI usage/reports/POS API keys | None identified | Missing; exact SRS/API mapping needed. |

“Missing” means no corresponding model was identified in the inspected Prisma schema. It does not automatically mean a release blocker.

### 3.1 Physical database requirements needing verification

- SRS §6.7 describes PostGIS geography/GiST and trigram/full-text search requirements.
- CustomerAddress.location is declared Unsupported("geography(Point,4326)")? in Prisma.
- Schema comments refer to SQL-level partial indexes, CHECK constraints and trigger enforcement; comments do not prove exact migration SQL or live application.
- A prior Supabase snapshot reported PostGIS and pg_trgm absent. This is historical, not a fresh check.
- Money precision must be reconciled per entity against approved V2/contract; do not apply a blanket change based only on a PR proposal.

## 4. D1–D18 compatibility matrix

| Decision | Required direction | Baseline compatibility / evidence | Status |
|---|---|---|---|
| D1 | Canonical Checkout → Order → OrderItem | All three models absent. | BLOCKED |
| D2 | Exactly one Order per distinct (checkoutId, shopId, branchId); branch mandatory; shop/branch consistency enforced | No baseline Order model or corresponding unique/composite FK. | BLOCKED |
| D3 | Atomic all-or-nothing placement, grouped Orders/items/reservations/inventory movement after revalidation | Inventory and StockMovement exist, but no canonical Checkout placement transaction. | NOT IMPLEMENTED |
| D4 | PR #36 logical starting point only, not approved unchanged; PR #35 not to be combined as competing lineage | Both open-PR heads need reconciliation; shared timestamp collision and differing structures exist. | UNRESOLVED LINEAGE |
| D5 | Agent 1 customer UI; Agent 2 DB/schema; Agent 3 backend; Agent 4 Seller/Admin UI; Owner policy/approval | Ownership recorded in central index; conflicting PR descriptions do not override D5. | COORDINATION RULE |
| D6 | COD-first Release 1; no simulated successful online payment | No canonical Payment model in baseline. | NOT IMPLEMENTED |
| D7 | No quote-time reservation; reserve only during successful placement after revalidation | Temporary InventoryReservation exists but is not integrated with Checkout placement. | NOT IMPLEMENTED |
| D8 | Checkout-scoped Payment starts PENDING; PAID only after approved delivery/collection completion | Payment and PaymentEvent absent. | BLOCKED |
| D9 | Cancellation release approved; expiry and failed-delivery release unresolved | Existing InventoryReservation expiry fields/worker are not OrderReservation policy. | PARTIAL / POLICY GAP |
| D10 | Payment, PaymentEvent, Transaction, Refund and ReturnRequest distinct | All absent from baseline. | NOT IMPLEMENTED |
| D11 | Idempotent/auditable stock and financial operations | StockMovement has unique opKey and append-only trigger evidence; financial idempotency absent. | PARTIAL |
| D12 | NestJS authoritative application DB access layer | Architectural direction recorded; schema alone cannot prove runtime identity/access path. | NOT PROVEN BY SCHEMA |
| D13 | Versioned canonical quote fingerprint and durable scoped idempotency | No canonical Checkout idempotency persistence identified. Exact scope/payload/version/retention unresolved. | BLOCKED |
| D14 | Agent 3 reservation backend; Agent 2 DB constraints | OrderReservation absent; responsibility boundary recorded. | DEPENDENCY OPEN |
| D15 | Agent 3 seller backend; Agent 2 DB integrity | Some seller/shop relations exist; complete cross-tenant integrity not proven. | PARTIAL |
| D16 | Privileged Admin authorization, tenant isolation, sensitive-action audit, ordinary-user audit immutability | AuditLog exists and append-only trigger is documented; full tenant/MFA/runtime role evidence not established. | PARTIAL / NOT PROVEN |
| D17 | Conditional implementation authorization under Owner-stated conditions; separate gates remain | Conditional grant in conversation-derived context; exact condition wording/source attachment not recovered. | CONDITIONAL ONLY |
| D18 | Failed-delivery refund only on customer request; otherwise redelivery without second collection; seller selects date; product available | No Payment/Refund/Order model in baseline; do not infer settlement/restocking rules. | BLOCKED ON MODEL + POLICY DETAIL |

D17 prerequisite gates previously identified in Owner context include physical schema approval, D9 resolution, D13 quote/idempotency contract, COD representation/API approval and D18 settlement-policy confirmation. This is not a reconstructed quotation of missing D17 wording and is not asserted to be exhaustive.

## 5. R-01–R-05 compatibility matrix

| Rule | Binding direction | Baseline evidence / gap | Status |
|---|---|---|---|
| R-01 | InventoryReservation and OrderReservation are separate models/lifecycles | InventoryReservation exists; OrderReservation absent. | NOT IMPLEMENTED |
| R-02 | Preserve OrderReservation history; at most one active row per OrderItem | No OrderReservation or partial unique active-row enforcement. Exact active predicate unavailable. | BLOCKED |
| R-03 | No automatic time-based OrderReservation expiry | Existing InventoryReservation expiry must not be copied or treated as authority. | POLICY/SCHEMA GUARD |
| R-04 | Versioned canonical fingerprint and durable scoped idempotency; same request replays, changed payload conflicts | No canonical Checkout idempotency implementation identified. Scope, canonical payload, retention and replay persistence unresolved. | BLOCKED |
| R-05 | PaymentEvent is COD collection evidence; partial Order-level events allowed; no CODCollection | PaymentEvent absent. Event taxonomy, exact relation constraints and duplicate prevention need approved source. | BLOCKED |

## 6. PR #35 / PR #36 migration lineage and conflict report

### 6.1 Recorded PR state

| PR | Head | Proposed shape | Status |
|---|---|---|---|
| #35 | f6593065338bcbc5cd51ecf361f1db64d905c446 | CustomerOrder/SellerOrder/OrderItem proposal, COD-focused structures and related API/UI work; SellerOrder.branchId nullable in inspected proposal evidence. | Open Draft; unmerged |
| #36 | b6f40d374a85939283249019c24fe09b002df961 | Checkout/SellerOrder/OrderItem schema foundation; SellerOrder.branchId required in inspected proposal evidence. | Open Draft; unmerged |

Links: https://github.com/tanvir22999/SmartMart/pull/35 and https://github.com/tanvir22999/SmartMart/pull/36

Both PR branches use migration timestamp prefix 20261218210000 in separate migration directories. Do not combine or apply both migrations.

### 6.2 Material differences and gaps

1. #35 uses CustomerOrder/SellerOrder grouping; #36 uses Checkout/SellerOrder grouping.
2. #35 SellerOrder.branchId is nullable; #36 requires it. D2 requires mandatory branch.
3. #36 still lacks unique (checkoutId, shopId, branchId) and the composite shop/branch ownership FK in inspected proposal evidence.
4. #36 proposal uses InventoryReservation.orderItemId as nullable unique with ON DELETE SET NULL; this does not establish R-01/R-02 OrderReservation semantics.
5. PR proposals do not establish the complete Checkout-scoped Payment, PaymentEvent, Transaction, Refund and ReturnRequest model set.
6. #36 Decimal(14,2) differs from cited SRS NFR-DB-03 Decimal(12,2); exact per-entity precision must be reconciled against approved V2/contract.
7. Neither proposal proves D2, O-01/B-01 Payment cardinality, R-02 active uniqueness, R-04 durable idempotency or R-05 PaymentEvent rules.
8. #35's later description claiming selected #36 consolidation is proposal-level; it does not supersede D4 without explicit Owner reconciliation.
9. Shared migration timestamp means branches cannot be combined as-is into one ordered migration history.

### 6.3 Historical database migration evidence

A prior inspection reported 21 Prisma migration directories and five Supabase migration-ledger rows. The fifth Supabase ledger entry used version 20261218112938, while repository migration #16 was 20261218113000_public_schema_rls_lockdown. The historical comparison reported differing name/version and materially different SQL shape (unconditional REVOKEs in the ledger snapshot versus a conditional DO block in repository migration #16). This is historical snapshot evidence, not a fresh live query or proof of current database state.

### 6.4 Lineage decision

D4 states PR #36 is the logical starting point only, not approved unchanged, and PR #35 is not to be applied as a competing lineage. Before migration preparation beyond non-binding alternatives:
- recover exact V2 and Contract v1;
- compare both full schema diffs and migration SQL at exact heads;
- reconcile every model/constraint with D1/D2 and R-01–R-05;
- obtain Owner approval of one canonical lineage and exact migration order.

No merge or migration action was performed by this audit.

## 7. Constraint, index, relation and security gap register

| ID | Gap / required evidence | Impact |
|---|---|---|
| G-01 | Checkout model/relations absent from baseline. | D1/D3/D7/D8 blocked. |
| G-02 | D2 Order unique (checkoutId, shopId, branchId) absent. | Duplicate branch-level Orders cannot be prevented by baseline schema. |
| G-03 | Composite Shop/Branch ownership FK absent for future Order. | Cross-shop branch mismatch risk. |
| G-04 | Checkout-scoped unique Payment relation absent. | O-01/B-01 cardinality cannot be enforced. |
| G-05 | PaymentEvent model and COD evidence constraints absent. | R-05 not implemented. |
| G-06 | OrderReservation model absent and distinct lifecycle not enforced. | R-01/R-03 not implemented. |
| G-07 | R-02 active-state partial unique index absent; exact predicate unresolved. | Multiple active reservations cannot be prevented by baseline schema. |
| G-08 | Durable scoped idempotency persistence absent/unverified. | R-04 replay/conflict/concurrency cannot be proven. |
| G-09 | Transaction, Refund and ReturnRequest distinct models absent. | D10/D18 workflows not represented. |
| G-10 | PR precision discrepancy needs exact V2/SRS reconciliation. | Monetary data integrity risk. |
| G-11 | InventoryReservation must not be repurposed as OrderReservation. | Lifecycle/history/expiry policy conflict. |
| G-12 | Tenant integrity is partial; composite ownership constraints and systematic negative tests not established. | Cross-tenant relation risk. |
| G-13 | RLS enabled is not equivalent to complete tenant-isolation policy; policy/grant/runtime identity evidence is required. | Runtime authorization cannot be inferred. |
| G-14 | PostGIS and pg_trgm extension evidence is historical/incomplete. | Geospatial/search prerequisites unverified. |
| G-15 | Repository migration history and historical Supabase ledger show drift. | Replay/upgrade integrity risk. |
| G-16 | AuditLog/StockMovement append-only comments/triggers require actual trigger, role and privilege verification. | Audit immutability not proven. |

### 7.1 Existing baseline constraint observations

Prior baseline inspection reported:
- Inventory unique (listingId, branchId).
- StockMovement unique opKey.
- InventoryReservation unique (customerId, reference).
- Listing unique (shopId, sku).
- ProductVariant unique (productId, variantKey).
- BranchOpeningHour unique (branchId, dayOfWeek).
- DeliveryZone multi-column uniqueness.
- SQL comments/documentation for append-only triggers on AuditLog and StockMovement.
- ShopBranch comments referencing partial unique indexes and coordinate-range checks.
- Listing comments referencing partial unique and price checks.
- Inventory comments referencing on-hand/reserved checks.

Schema comments and report summaries are not proof that live constraints/triggers exist, are enabled or match current migration files.

### 7.2 Historical Supabase/RLS snapshot — not fresh

A 19 Dec 2026 read-only inspection of project vexccodhnnfztyolahgq reported:
- 11 public tables: User, UserRole, CustomerProfile, SellerProfile, UserSession, VerificationCode, ConsentRecord, LoginAttempt, Category, Shop and ShopBranch.
- RLS enabled on all 11; FORCE RLS absent; zero policies; no public triggers/functions.
- Prisma migration ledger absent; Supabase ledger had five rows, with fifth version/name/SQL differing from repository migration #16 as above.
- PostGIS and pg_trgm absent at that historical check; plpgsql, pg_stat_statements, uuid-ossp, pgcrypto and supabase_vault present.
- anon/authenticated current table grants absent in that snapshot; postgres/service_role grants present; supabase_admin default ACLs were broad for future objects.
- Inspection identity was postgres; runtime NestJS identity unknown. A postgres inspection session cannot prove application runtime RLS behavior.

Reported schema drift:
- User missing pendingEmail/pendingPhone; avatarFileId existed but expected unique/FK to StoredFile was missing because StoredFile was absent in that DB snapshot.
- VerificationCode enum lacked EMAIL_CHANGE and PHONE_CHANGE; baseline Prisma index included createdAt while live snapshot index did not.
- ShopBranch missing deliveryAvailable.
- Later Prisma models absent from that DB snapshot included StoredFile, BusinessVerification, VerificationDocument, AuditLog, Product, ProductVariant, Listing, ListingMedia, Inventory, InventoryReservation, StockMovement, OfflineSale, BranchOpeningHour, BranchClosure, CustomerAddress, Cart, CartItem, BranchDeliverySettings, DeliveryZone and InventoryDeliveryException.

These observations are historical. Do not infer present state without a new, separately authorized read-only check.

## 8. Missing exact specification and policy dependencies

1. **Physical Schema Specification V2:** exact revised 18-section source, approval/version provenance, fields, types, nullability, defaults, relations, referential actions, unique constraints, CHECKs, indexes, trigger SQL and migration sequence.
2. **Payment & Reservation Technical Contract v1:** complete approved standalone document, exact clauses and approval provenance.
3. **D9:** exact reservation state transitions for expiry and failed delivery; cancellation release is the only confirmed release direction in available summary.
4. **R-02:** exact active OrderReservation state set and partial unique predicate/SQL.
5. **R-04:** idempotency key scope, canonical payload, canonicalization/version, key uniqueness, claim timing, retention, replay result storage, concurrent behavior and changed-payload conflict.
6. **R-05:** exact PaymentEvent taxonomy, fields, actor/source, amount/currency rules, Order/Checkout relation, append-only rules and duplicate prevention.
7. **O-01/B-01:** exact approved wording/version for Checkout-scoped Payment cardinality and constraints. Summary context is not clause text.
8. **D18:** exact settlement/redelivery state mapping, including partial COD event completion; do not invent refund arithmetic or restock rules.
9. **Cross-report alignment:** exact SMARTMART_SRS_CROSS_REPORT_ALIGNMENT_2026-12-20.md must be inspected before claiming line-by-line alignment.
10. **Agent 1/4 evidence:** full Agent 1 Final Customer API Reconciliation/Frontend-Backend Gap Matrix and Agent 4 Seller/Admin UI Acceptance Audit were not recovered as exact standalone reports in this audit.
11. **Agent 3 evidence:** exact J-01–J-14 lifecycle report and current transaction/lock/idempotency test evidence are required.
12. **Live database evidence:** current schema, migration ledger, extensions, roles, grants, RLS policies/force flags, triggers/functions and runtime connection identity require a new approved read-only verification.

## 9. Safe Agent 2 preparation backlog — no implementation

| ID | Safe preparation | Output | Boundary |
|---|---|---|---|
| B-01 | Inventory migration directories, names, timestamps and checksums. | Read-only migration manifest. | No migration changes. |
| B-02 | Compare complete PR #35/#36 schema and migration SQL at exact heads. | Object-by-object diff. | No merge/rebase/lineage mutation. |
| B-03 | Inventory constraints, indexes, FKs, triggers and extensions from baseline SQL. | Constraint evidence matrix. | No DB writes. |
| B-04 | Classify 83 SRS entities by model/API/UI/release evidence. | Traceability matrix. | Do not infer release scope. |
| B-05 | Document non-binding D2 composite-key design alternatives. | Options/trade-offs. | No selected design absent V2/Owner approval. |
| B-06 | Document Payment cardinality/relations against O-01/B-01. | Constraint alternatives. | No schema approval implied. |
| B-07 | Document R-02 active uniqueness alternatives. | Predicate options requiring exact policy input. | Do not choose active states. |
| B-08 | Document R-05 PaymentEvent taxonomy alternatives. | Event/constraint questions. | No invented event semantics. |
| B-09 | Prepare tenant-integrity negative test matrix. | Shop/branch/customer cross-tenant cases. | No test rerun or code change. |
| B-10 | Prepare RLS/role/grant evidence checklist. | Read-only catalog query plan. | No policies, grants, roles or credentials changed. |
| B-11 | Prepare migration replay/upgrade/rollback/restore rehearsal plan. | Disposable-environment acceptance plan. | No execution. |
| B-12 | Prepare Agent 2/Agent 3 boundary checklist. | DB constraint vs service orchestration matrix. | No API/schema edits. |
| B-13 | Prepare checksum and migration-ledger reconciliation. | Repo-vs-DB evidence table. | No ledger repair or migration marking. |
| B-14 | Prepare index/constraint performance review questions. | Explain/measurement plan. | No index addition/removal. |

## 10. Agent integration requirements

### Agent 1 — Customer frontend
- Consume stable, versioned Checkout/quote/order API contract from Agent 3.
- Do not derive payment or reservation states from UI assumptions.
- Checkout grouping must reflect D2 branch-level Orders and same-Shop multi-Branch behavior.
- Display quote/placement/replay/conflict results only from approved API semantics.
- Wait for exact V2/Contract and API contract before final checkout/order acceptance.

### Agent 3 — NestJS backend
- Own authoritative quote validation, Checkout placement transaction orchestration, reservation lifecycle, PaymentEvent/COD workflow and durable idempotency behavior.
- Supply lock-order/deadlock analysis, transaction boundaries, retry semantics and concurrency tests.
- Enforce server-side customer/seller/shop/branch authorization.
- Coordinate exact FK/unique/check requirements with Agent 2; DB constraints do not replace service authorization.
- Do not treat legacy temporary InventoryReservation expiry worker as D9 or OrderReservation behavior.

### Agent 4 — Seller/Admin frontend
- Seller order UI depends on approved Order/OrderItem API and branch-level grouping.
- COD collection UI must use PaymentEvent-backed approved API behavior; no separate CODCollection model/UI assumption.
- Admin sensitive workflows depend on server-side authorization, MFA and immutable audit evidence.
- UI acceptance cannot substitute for DB integrity or API tenant-negative tests.

### Agent 2 — Database
- Own Prisma models, migrations, constraints, indexes, triggers, RLS and grants.
- Provide exact physical enforcement for D2/O-01/B-01/R-01/R-02/R-04/R-05 after specification recovery.
- Verify migration lineage and runtime access model without altering shared DB until separately authorized.

### Owner
- Supply/recover exact V2 and Contract v1.
- Resolve missing policy clauses and approve exact schema separately from exact migration SQL.
- Approve environment-specific DB operations, PR merges and deployment through separate gates.

## 11. Migration acceptance evidence checklist

### 11.1 Provenance and source control
- [ ] Exact V2 and Contract v1 recovered with approval provenance/version.
- [ ] Exact D1–D18/R-01–R-05/O-01/B-01 mapping reviewed.
- [ ] One canonical PR/schema head selected; #35/#36 lineage conflict resolved by Owner.
- [ ] PR #35 competing migration not silently included in #36 lineage.
- [ ] Baseline SHA, target SHA, parent, changed files and migration checksums recorded.
- [ ] Unique ordered migration timestamps; no rewriting already-applied migrations.
- [ ] Current main and branch heads verified immediately before any future action.

### 11.2 Schema/constraint acceptance
- [ ] Model/field/type/nullability/default/relation/referential-action matrix matches approved V2.
- [ ] D2 unique (checkoutId, shopId, branchId) and composite Shop/Branch integrity enforced.
- [ ] O-01/B-01 Checkout-scoped Payment cardinality enforced.
- [ ] Payment, PaymentEvent, Transaction, Refund and ReturnRequest remain distinct.
- [ ] R-01 InventoryReservation and OrderReservation are separate.
- [ ] R-02 active-state predicate and partial unique index exactly match approved source.
- [ ] R-03 no automatic OrderReservation expiry.
- [ ] R-04 durable scoped idempotency uniqueness, canonical fingerprint and replay/conflict persistence.
- [ ] R-05 PaymentEvent constraints, partial-event behavior and no CODCollection.
- [ ] Money precision and currency constraints reconciled per entity.
- [ ] Tenant composite relations, audit append-only, stock checks and triggers verified.
- [ ] Required PostGIS/pg_trgm extensions and index operator classes verified.

### 11.3 Execution and test evidence
- [ ] Disposable fresh-database migration replay succeeds.
- [ ] Upgrade rehearsal from approved baseline succeeds.
- [ ] Duplicate D2 Order insertion is rejected.
- [ ] Cross-shop/branch relation mismatch is rejected.
- [ ] Payment cardinality violation is rejected.
- [ ] R-02 second-active-reservation insertion is rejected.
- [ ] R-03 no-expiry behavior verified.
- [ ] Same idempotency key/same payload replays; changed payload conflicts.
- [ ] Concurrent checkout/stock contention tests prove atomicity and no oversell.
- [ ] PaymentEvent partial collection and duplicate/replay tests pass.
- [ ] Audit/stock immutability and role-permission tests pass.
- [ ] Tenant-negative tests pass for customer, seller, branch and Admin boundaries.
- [ ] Schema drift and migration ledger match exact approved files/checksums.
- [ ] CI evidence references exact final commit SHA; no stale-head test claims.

## 12. Rollback, recovery and stop-condition checklist

- [ ] Backup completed and verified before any approved shared-environment operation.
- [ ] Restore rehearsal completed against disposable environment with measured recovery evidence.
- [ ] Migration transaction boundaries and partial-failure behavior documented.
- [ ] Data compatibility and backfill/forward-fix plan documented where needed.
- [ ] Rollback plan distinguishes reversible DDL from irreversible/data-transforming operations.
- [ ] Forward-fix strategy defined for non-reversible migrations; down SQL alone is insufficient.
- [ ] Reconciliation queries prepared for partial/duplicate/missing records.
- [ ] Application compatibility window and deployment order approved.
- [ ] Exact environment, database identity, operator role, maintenance window and approval recorded.
- [ ] Stop if checksum/ledger mismatch, unexpected drift, lock contention, data loss, tenant leakage, failed invariant or unverified restore occurs.
- [ ] No shared DB execution without separate explicit Owner authorization naming environment and operation.

## 13. Separate approval gates

| Gate | Approves | Does not approve |
|---|---|---|
| Policy/specification | Exact business rules and source version. | Schema, migration execution, merge or deployment. |
| Schema | Exact models, fields, relations, constraints and indexes. | Migration execution or production DB writes. |
| Migration | Exact ordered migration SQL and target plan. | Execution unless separately granted. |
| Database operation | Named environment operation, backup/restore/verification plan. | PR merge or deployment. |
| PR merge | Specific PR/head/base after review and required checks. | Production deployment. |
| Deployment | Specific artifact/environment and release/rollback plan. | Unapproved DB operations. |

D17 is conditionally authorized in available Owner decision context. Exact condition wording/source attachment was not recovered. Technical readiness remains NOT ESTABLISHED. No gate above is granted by this report.

## 14. Final status classification

| Area | Status | Reason |
|---|---|---|
| Baseline schema inventory | INSPECTED | Baseline schema/config blob SHAs recorded; 36 models/18 enums reported. |
| Current main tip | NOT RECONFIRMED | No fresh current-main SHA verification claimed. |
| SRS entity mapping | PARTIAL | 83 conceptual entities mapped at domain level; detailed per-requirement release traceability remains. |
| D1–D18 compatibility | CLASSIFIED WITH BLOCKERS | Baseline gaps identified; exact V2 clauses missing. |
| R-01–R-05 compatibility | CLASSIFIED WITH BLOCKERS | Core models/constraints absent; R-02/R-04 exact semantics unavailable. |
| PR #35/#36 lineage | CONFLICT IDENTIFIED / UNRESOLVED | Shared timestamp and schema differences; no canonical approved head. |
| Constraints/indexes | PARTIAL EVIDENCE | Baseline reports/comments; not all live SQL/catalog state freshly verified. |
| RLS/grants/runtime identity | HISTORICAL / INCOMPLETE | Prior snapshot only; runtime identity unknown. |
| Exact V2 and Contract v1 | NOT RECOVERED | Definitive specification verification blocked. |
| Checkout/Order/Payment schema readiness | BLOCKED | Missing baseline models and approved exact schema. |
| Migration readiness | NOT ESTABLISHED | Lineage, source, acceptance and live evidence incomplete. |
| Implementation authorization | D17 CONDITIONAL ONLY | Not blanket authorization or readiness finding. |
| Migration execution/shared DB writes | NOT AUTHORIZED BY THIS REPORT | Separate environment-specific Owner approval required. |
| PR merge/deployment | NOT AUTHORIZED BY THIS REPORT | Separate gates remain. |

## 15. Actions explicitly not performed

During preparation of this report:
- no Prisma schema or migration file was edited;
- no migration was generated, applied, reverted or marked applied;
- no database policy, grant, role, credential or data was changed;
- no database reset, destructive operation or shared DB write was performed;
- no PR #35/#36 or other PR was merged;
- no implementation commit, push or deployment was performed;
- no tests or CI workflows were rerun.

This report is being added to documentation PR #41 only. The documentation update does not change implementation code or authorize implementation action.

## 16. Stop condition and next Owner action

**STOP:** Agent 2 must not modify schema or migrations until the Owner/cross-agent review resolves missing exact specifications, confirms one canonical lineage and separately authorizes the next action. The next safe step is Owner review of this evidence report and provision of exact V2/Contract v1 sources. After that, Agent 2 and Agent 3 can prepare a clause-by-clause enforcement matrix without changing approved originals.

## 17. Update history

- 20 Dec 2026: consolidated read-only schema inventory, SRS mapping, D1–D18/R-01–R-05 compatibility, PR #35/#36 conflict, gap register, dependencies, safe backlog and acceptance/rollback checklist for documentation review in PR #41.
