# SMARTMART_AGENT2_AGENT3_FINAL_TECHNICAL_RECONCILIATION_V5_SRS_INTEGRATED.md

## Joint Final Technical Reconciliation — Agent 2 + Agent 3

> **V5 supplemental update — 20 December 2026, after receipt of the SRS PDF.** The V4 body below is retained as the historical review snapshot. This V5 document adds the newly supplied `SmartMart_Software_Requirements_SRS(3).pdf` as a directly inspected source and supersedes any V4-era implication that no SRS was available. The SRS is Version 1.0, dated 12 December 2026, and marked draft for review. It is a requirements/design source, not evidence of implementation. It does **not** replace Agent 2's exact revised 18-section `SMARTMART_PHYSICAL_SCHEMA_SPECIFICATION_V2.md` or the complete approved Payment & Reservation Technical Contract v1; both remain unavailable in the inspected set.

**Repository:** `tanvir22999/SmartMart`  
**Required baseline:** `6b2a89336dd7c3a8b0057329bb446dab5df03cc2`  
**Review date:** 20 December 2026  
**Mode:** STRICTLY READ-ONLY DOCUMENT PREPARATION  
**Implementation authorization:** NOT GRANTED  
**Status:** TECHNICAL RECONCILIATION INCOMPLETE — EXACT V2 / CONTRACT MATERIAL NOT PRESENT IN THE INSPECTED HANDOFF SET

### Evidence labels

- `VERIFIED_FROM_SUPPLIED_DOCUMENT` — directly read from a supplied file/archive in this handoff.
- `VERIFIED_FROM_BASELINE_SOURCE` — fetched and inspected from the exact required Git commit SHA.
- `OWNER_APPROVED_POLICY` — binding Owner decision supplied in the conversation/Contract decision context; not a new technical proposal.
- `JOINTLY_RECONCILED_PROPOSAL` — a candidate technical outcome that both agent positions and exact schema evidence support. No new item is assigned this label unless both positions are evidenced.
- `UNVERIFIED` — not established by the supplied material or baseline source inspection.
- `BLOCKED_BY_MISSING_EVIDENCE` — exact source needed for the requested determination was not present in the inspected files/archives.

A proposal in the Agent 3 correction addendum is not automatically a joint Agent 2 / Agent 3 decision. No demonstrated PostgreSQL deadlock is claimed unless both opposing waits are evidenced.

---

## 1. Executive verdict

**Verdict: TECHNICAL RECONCILIATION INCOMPLETE — NOT READY FOR AGENT 3 FINAL ACCEPTANCE.**

The supplied V4 instruction text identifies Agent 2's revised 18-section `SMARTMART_PHYSICAL_SCHEMA_SPECIFICATION_V2.md` and the complete Payment & Reservation Technical Contract v1 as supplied with this task. The actual inspected attachment set for this turn contained the V4 instruction text, but did not contain either of those two source documents. The current conversation-file inventory and Library search did not locate the exact V2 or a complete exact Contract v1. The supplied Agent 2 archives contain predecessor documents and decision proposals, not the exact revised 18-section V2. The exact section headings and definitions therefore cannot be reproduced or reviewed without fabricating them.

This is not a claim that the documents were never supplied. The Agent 3 correction addendum itself records that the revised V2 had previously been supplied in conversation, while explaining that its exact content was not in that review's active evidence. The current review preserves that historical statement but cannot use it as a substitute for the actual V2 file.

A meaningful portion of the requested baseline-source check **was** completed read-only at the required SHA. The checked baseline `prisma/schema.prisma` has blob SHA `d66b5aa040a112f68628d2a757981387af6082b8`; it contains 36 models and 18 enums, including `Inventory`, `InventoryReservation`, `OfflineSale`, `OfflineSaleLine`, and `StockMovement`, but does not contain `Checkout`, canonical `Order`, `OrderItem`, `Payment`, `PaymentEvent`, `Refund`, or `OrderReservation`. The relevant existing NestJS reservation, inventory, offline-sale and listing services were also fetched from the same baseline. These reads establish existing behavior and lock-order concerns; they do not establish whether a later proposed V2 schema is correct.

**No exact V2 physical-schema acceptance or rejection is issued. No deadlock-free certification, migration-ready finding, production-readiness claim, or implementation authorization is issued.**

**IMPLEMENTATION AUTHORIZATION REMAINS NOT GRANTED.**

---

## 2. Evidence inventory and limitations

| Required evidence | What was inspected | Status / qualification |
|---|---|---|
| V4 task instruction | Current uploaded `Pasted text(5).txt` / supplied task text | `VERIFIED_FROM_SUPPLIED_DOCUMENT`; instruction only, not the missing technical source documents. |
| Agent 2 revised 18-section V2 | Searched current conversation files and Library; inspected all available Agent 2 archives; checked the target baseline tree for the exact filename | `BLOCKED_BY_MISSING_EVIDENCE`. The exact file and actual 18 headings were not present in the inspected set. This does not mean it was never supplied. |
| Payment & Reservation Technical Contract v1, 20 Dec 2026 | Approved policy requirements are available in the conversation decision context and Agent 3 correction addendum; no complete exact contract document was found in the inspected files/archives | `OWNER_APPROVED_POLICY` is retained; exact clause-by-clause review is `BLOCKED_BY_MISSING_EVIDENCE`. |
| Agent 3 V3 parent report | Identified as supplied inline in earlier conversation; no separate exact parent report file was found in the current file inventory | Historical source context; the present report relies on the supplied V3 correction addendum where available. |
| Agent 3 V3 correction addendum | Full 740-line `Pasted markdown(1).md` read | `VERIFIED_FROM_SUPPLIED_DOCUMENT`; technical suggestions remain proposals unless explicitly approved. |
| Agent 2 predecessor proposal | `SMARTMART_PROPOSED_SCHEMA_CONTRACT.md` read from `SMARTMART_AGENT2_AUDIT_CORRECTION_20261219.zip` | `VERIFIED_FROM_SUPPLIED_DOCUMENT`; it is a predecessor 14-section proposal, not the revised V2 and not Contract v1. It must not be silently promoted to the canonical specification. |
| Agent 2 historical schema reconciliation | `SMARTMART_SCHEMA_RECONCILIATION_REPORT.md` / corrected copy read from the Agent 2 archive | `VERIFIED_FROM_SUPPLIED_DOCUMENT`; baseline claims there are separately checked against the target SHA below where stated. Historical live-database observations are not freshly verified. |
| Agent 2 migration / security material | Migration impact report, RLS authorization decision, migration strategy and Supabase reconciliation documents inspected from supplied archives | `VERIFIED_FROM_SUPPLIED_DOCUMENT`; prior-snapshot evidence only for live database observations. |
| Agent 3 API / ownership material | Agent 3 handoff archive and ownership manifest/correction located | `VERIFIED_FROM_SUPPLIED_DOCUMENT`; used for role boundaries, not to invent V2 schema fields. |
| Exact target baseline Git source | Public GitHub repository tree and named files fetched at `6b2a89336dd7c3a8b0057329bb446dab5df03cc2` | `VERIFIED_FROM_BASELINE_SOURCE` for the specific files and blobs enumerated below. No source writes. |
| Live database / Supabase state | No live database session opened | `UNVERIFIED` in this review. Older audit snapshots are historical only. |
| Tests / migration replay | No tests or migrations run | `NOT PERFORMED`. |

### 2.1 Baseline source files directly inspected

| Baseline path | Git blob SHA | What the read establishes |
|---|---|---|
| `prisma/schema.prisma` | `d66b5aa040a112f68628d2a757981387af6082b8` | Exact Prisma model/enum inventory and current relationships at the required baseline. |
| `prisma.config.ts` | `555d63360e656d8fea4eeb005a3783c325824e66` | Prisma schema path, migration path, `DATABASE_URL`, and optional `SHADOW_DATABASE_URL`. |
| `apps/api/src/seller/reservation.service.ts` | `7bcd9dbd7f1e4705cfb9dd2d51aad61699dc5da4` | Temporary reservation create/release/fulfill/expiry transactions and raw row-lock order. |
| `apps/api/src/seller/inventory.service.ts` | `f9e73217096fcea94aebcf3b233732045c558e62` | Existing stock adjustment/write-off transaction, Inventory initialization and StockMovement idempotency handling. |
| `apps/api/src/seller/offline-sales.service.ts` | `5929e260eda16aec94eb69666317987da27d5bf4` | Offline sale create and void transaction lock ordering. |
| `apps/api/src/seller/listings.service.ts` | `fe123e69b202180457bd6845fce40f5a3582554c` | Listing creation/activation and archive behavior. |
| `package.json` | `2e0f086e07996f7d31c466bdcc827938631a16c7` | Root Prisma / adapter dependency ranges. |
| `apps/api/package.json` | `0a6e31f367624dde32ef8ef6c3b8c354a1f8d951` | API NestJS/Prisma-related package declarations and test scripts. |
| `prisma/migrations/20261216130000_add_catalogue/migration.sql` | `a34d535f6ba8907381405e38ff502556e235e4d5` | Inventory quantity CHECK, Listing partial unique index, StockMovement unique op key and append-only trigger. |
| `prisma/migrations/20261217140000_inventory_branch_shop_guard/migration.sql` | `fbc3fc439a9d385683478dcaca7ca0c116eaa1ce` | Trigger enforcing Listing-Shop / Branch-Shop match for Inventory. |
| `prisma/migrations/20261217180000_stock_movement_integrity/migration.sql` | `ea3781b048cc5fea19a927d0a2a966dbe41aee29` | StockMovement FK changed to `ON DELETE RESTRICT` and append-only trigger recreated. |
| `prisma/migrations/20261217200000_inventory_reservations/migration.sql` | `6365c03defe882420c34c3fa93cce893e745907e` | Existing temporary InventoryReservation table, indexes, quantity CHECK and FKs. |
| `prisma/migrations/20261217220000_offline_sales/migration.sql` | `490804dadb7344ad2f12b78d4bc931736e4f4e08` | OfflineSale/OfflineSaleLine tables, unique reference and quantity/amount CHECKs. |
| `prisma/migrations/20261217230000_offline_sale_void/migration.sql` | `953e3549cc12180026e8aed93fc736a13166cf96` | Void timestamp/reason columns. |
| `prisma/migrations/20261218113000_public_schema_rls_lockdown/migration.sql` | `86e64a44455aaac61165316ca80aea8fe1af6a8a` | Conditional revocations for `anon`/`authenticated`, default-privilege revocations and RLS enablement for the listed 11 tables. |

### 2.2 Repository tree and migration inventory

At the required SHA, the Git tree contains 21 Prisma migration directories, ending with `20261218203000_add_seller_delivery_settings`. This is a read of the repository tree at the requested commit, not a read of current production migration history. `prisma.config.ts` identifies `prisma/schema.prisma`, `prisma/migrations`, `DATABASE_URL`, and `SHADOW_DATABASE_URL`.

The inspected tree at the required baseline contains no file named `SMARTMART_PHYSICAL_SCHEMA_SPECIFICATION_V2.md`, `SMARTMART_PAYMENT_RESERVATION_TECHNICAL_CONTRACT_V1.md`, or the Agent 3 V3 parent report. The earlier archives are therefore the only predecessor design documents found in this review set.

### 2.3 Historical source references now checked against the target SHA

The Agent 3 correction addendum listed historical code references as `PREVIOUSLY_REPORTED_NOT_REVERIFIED`. The corresponding source paths were fetched at the required baseline for this report. This upgrades the specific source-path findings below to `VERIFIED_FROM_BASELINE_SOURCE`; it does not upgrade any uninspected path, test result, database observation, or later branch state.

---

## 3. Exact 18-section schema review

**Status: `BLOCKED_BY_MISSING_EVIDENCE`.**

The task requires the actual 18 section headings and exact Prisma/SQL content from Agent 2's revised V2. That file was not available to read. The supplied Agent 2 predecessor `SMARTMART_PROPOSED_SCHEMA_CONTRACT.md` has 14 numbered sections and earlier approval language; it is not a safe substitute. The current baseline `schema.prisma` is implementation evidence, not a copy of the later proposed physical specification. The Agent 3 correction addendum also expressly refrains from inventing V2 headings, model names, fields, relation declarations, predicates or SQL.

Accordingly, this report does **not** create 18 replacement headings and label them as Agent 2's originals. The exact section-number / heading / model crosswalk is withheld until the actual V2 is provided. The following are the only physical facts that can be established from the target baseline:

| Physical concern | Exact baseline finding | Reconciliation consequence |
|---|---|---|
| Canonical checkout aggregate | No `Checkout` model in baseline Prisma schema. | `OWNER_APPROVED_POLICY` requires Checkout; implementation absent at baseline. V2 field review blocked. |
| Canonical seller Order aggregate | No canonical `Order` model. | `OWNER_APPROVED_POLICY` requires one Order per distinct `(checkoutId, shopId, branchId)`; target model definition not present. |
| OrderItem | No `OrderItem` model. | Required Order line schema and branch/shop composite integrity cannot be verified from V2. |
| Payment | No `Payment` model. | Checkout-scoped one-Payment cardinality and `UNIQUE(Payment.checkoutId)` are policy requirements, not baseline implementation. |
| PaymentEvent | No `PaymentEvent` model. | No baseline event enum, nullable `orderId`, CHECK, same-Checkout FK or append-only event enforcement exists in the baseline schema. |
| Refund / reversal | No `Refund` model in baseline schema. | Exact refund lineage and external side-effect persistence remain unverified. |
| OrderReservation | No `OrderReservation` model. | Active-state predicate, partial unique index, history fields, predecessor/successor and no-expiry representation cannot be field-reviewed. |
| InventoryReservation | Existing model is `InventoryReservation`, distinct from the Owner-required `OrderReservation`. | Existing model must not be renamed or treated as OrderReservation without a separately approved migration and design. |
| Inventory | `Inventory` has `listingId`, `branchId`, `onHand Decimal(12,3)`, `reserved Decimal(12,3)`, and `@@unique([listingId, branchId])`. | Existing stock logical identity is verified; Checkout / OrderItem linkage is not. |
| StockMovement | Existing model includes `inventoryId`, movement type, on-hand/reserved deltas, `onHandAfter`, `source`, unique `opKey`, actor and timestamp. | Existing inventory operation identity is verified; no proof this shape satisfies the required order/financial operation scopes. |

### 3.1 Proposed V2 elements that cannot be certified

The following requested exact design elements remain `BLOCKED_BY_MISSING_EVIDENCE`: every proposed Checkout/Order/OrderItem/Payment/PaymentEvent/Refund/OrderReservation field; all relation cardinalities and referential actions; PK/FK declarations; composite ownership FKs; unique and partial unique indexes; PaymentEvent CHECK semantics; event immutability triggers; idempotency model and indexes; canonical quote-fingerprint fields; StockMovement order-operation identity; RLS/grant SQL for newly proposed tables; and the exact ordered migration list and SQL.

### 3.2 Existing baseline constraints that are verified (not V2 acceptance)

- `Inventory_listingId_branchId_key`: unique logical Inventory row for a Listing + Branch.
- `Inventory_quantities_valid`: `onHand >= 0`, `reserved >= 0`, and `reserved <= onHand`.
- `Listing_one_live_per_shop_variant_condition`: partial unique index on `(shopId, variantId, condition)` where `deletedAt IS NULL`.
- Listing regular and sale price CHECK constraints.
- `StockMovement_opKey_key`: unique `opKey`.
- `StockMovement_append_only`: BEFORE UPDATE OR DELETE trigger rejects modifications.
- `InventoryReservation_customerId_reference_key`: unique `(customerId, reference)`.
- `InventoryReservation_quantity_positive`: `quantity > 0`.
- `OfflineSale_sellerId_reference_key`: unique `(sellerId, reference)`.
- `OfflineSaleLine` CHECK constraints for positive quantity and nonnegative price/total.
- Inventory Listing/Branch shop-match trigger `inventory_branch_shop_guard`.

These are facts about the existing baseline, not proposed V2 definitions.

---

## 4. Model-to-service mapping

| Model / domain | Baseline physical evidence | Baseline backend evidence | Agent boundary / V2 dependency |
|---|---|---|---|
| `Inventory` | `listingId`, `branchId`, quantities, unique `(listingId, branchId)`, quantity CHECK | Inventory adjustment/write-off, reservation, OfflineSale create/void all update stock | Agent 2 owns keys/CHECK/FKs; Agent 3 owns transaction order and shared Inventory mutation behavior. |
| `InventoryReservation` | `inventoryId`, `customerId`, `reference`, `quantity`, `status`, non-null `expiresAt`, released/fulfilled timestamps; unique `(customerId, reference)` | `InventoryReservationService.reserve/release/fulfill/expireDueReservations` | Existing temporary lifecycle only. Agent 3 must not substitute it for `OrderReservation`. |
| `StockMovement` | Existing append-only stock ledger, unique `opKey` and Inventory FK | Reservation, Inventory adjustment and OfflineSale create/void append stock movements | Agent 2 owns schema and append-only SQL; Agent 3 owns operation identity and replay semantics. |
| `Listing` / `Shop` / `ShopBranch` | Listing relates to Shop and ProductVariant; Branch relates to Shop; Inventory independently references Listing and Branch | Listings service creates, activates and archives; inventory/reservation services check listing/branch state | Shared parent-gate protocol is a proposal; current code does not consistently acquire it. |
| `OfflineSale` / `OfflineSaleLine` | Seller, Branch and Inventory FKs; unique `(sellerId, reference)`; line quantity and total checks | OfflineSales service creates lines, deducts Inventory, appends movements and voids sales | Baseline sale creation/void are actual lock paths in the global graph. |
| `Checkout`, `Order`, `OrderItem` | Absent from target baseline schema | No corresponding canonical placement/order implementation is established by the inspected baseline sources | V2 exact model fields and Agent 3 service mappings blocked. |
| `Payment`, `PaymentEvent`, `Refund` | Absent from target baseline schema | No corresponding collection/refund backend implementation is established by the inspected baseline sources | Owner policy is binding; exact model-to-service mapping blocked. |
| `OrderReservation` | Absent from target baseline schema | No OrderReservation service path in inspected baseline | Agent 2 exact model/index and Agent 3 transaction-aware lifecycle not reviewable. |

**Transaction-client requirement:** any future Checkout/OrderReservation service helper that participates in placement or a larger transaction must accept and use the caller's `Prisma.TransactionClient`. It must not open a nested independent transaction. This is a required integration constraint from the Agent 3 technical handoff; exact proposed service signatures are not present in the V2 or complete Contract v1 evidence.

---

## 5. Idempotency contract

### 5.1 Binding behavior

`OWNER_APPROVED_POLICY`: R-04 requires a versioned canonical quote fingerprint and durable scoped idempotency. The same operation identity with the same canonical request must replay the original completed result; the same identity with a different request must conflict. The server must compute/verify the canonical fingerprint; a client-supplied hash alone is not authoritative. No scope, retention interval, key-reuse period, or response schema is invented here.

### 5.2 Recommended protocol for database-only operations

`JOINTLY_RECONCILED_PROPOSAL` is **not** claimed: this is the Agent 3 correction addendum's proposed technical pattern, pending Agent 2's exact persistence schema and documented agreement.

1. Authenticate and derive the operation-specific identity and canonical payload version/fingerprint before business locks.
2. Start the database transaction.
3. Insert/claim the unique operation identity at the first transactional coordination point (rank 0).
4. A concurrent same-key waiter must wait on identity/unique-index arbitration without holding Listing, Branch, Inventory, Checkout, Order, Payment or other business locks.
5. If the winner commits, the waiter reads the completed identity in a fresh statement snapshot, compares the server-computed fingerprint, and returns the stored result without business writes.
6. If the winner rolls back, the claim and business effects roll back together; a waiter/retry may acquire the identity and execute.
7. If the same key has a changed payload, return the stable conflict and make no business write; never overwrite the original hash/result.
8. Persist the completed replay result or stable result reference on the already-owned claim and commit it atomically with all business effects.

### 5.3 External refund / external cash side effects

A refund provider or physical cash return cannot be made atomic with PostgreSQL. A transaction-local uncommitted claim cannot safely cover a side effect performed after that transaction commits. The technical candidate is a durable pending coordinator/outbox-like operation with a unique identity, a state transition to pending/in-progress, an external provider reference/idempotency key where the provider supports it, and a completion/reconciliation record. If an external success occurs but database completion fails, recovery must query/reconcile the provider outcome before retrying the side effect. If no provider-level idempotency or status query is available, manual or compensating reconciliation is required; exactly-once external execution must not be claimed.

This design needs exact persisted fields, lease/ownership/recovery semantics and error mapping from Agent 2/3. No lease duration, retention, retry count, provider behavior or refund formula is selected here.

### 5.4 Baseline idempotency evidence and gaps

- `InventoryReservation` has unique `(customerId, reference)`. `reserve()` checks that identity before the transaction, checks again inside the transaction, locks Inventory, and checks again before inserting the reservation. The identity insert occurs after the Inventory row lock; it is not a separate claim-before-business-lock coordinator.
- `StockMovement.opKey` is unique. Inventory adjustment checks the key before the transaction, locks/updates Inventory, then inserts the StockMovement row. The unique movement key is therefore not a claim acquired before the Inventory lock.
- OfflineSale uses unique `(sellerId, reference)` and performs duplicate reads before Inventory locks, but its durable sale row is inserted after Inventory locking. This is useful replay protection, not proof of a complete claim-before-lock protocol.
- Temporary reservation op keys are derived from customer/reference/action; the exact scope, payload and retention do not establish R-04 semantics for Checkout, PaymentEvent or Refund.

All four future operation families—Checkout placement, PaymentEvent collection/reversal, OrderReservation create/replace/release/fulfill, and Refund—need separately agreed scopes and canonical payload fields. The complete revised V2 / Contract v1 is required to specify those exact persisted identities.

---

## 6. Canonical lock hierarchy

**Status: Agent 3 candidate hierarchy — `PROPOSED` / `PENDING_AGENT2_AGENT3_RECONCILIATION`; not deadlock-free certified.**

A transaction skips resource classes it does not need. It must never acquire an earlier rank after a later rank. All multiple rows within a class are acquired in ascending stable primary-key order.

| Rank | Resource class | Candidate ordering rule |
|---:|---|---|
| 0 | Idempotency / operation identity | Claim or coordinate before business locks. A completed replay returns here without business writes. Sort multiple identity keys. |
| 1 | Listing lifecycle | Lock all affected existing Listing rows sorted by primary key. |
| 2 | Branch lifecycle | Lock all affected existing Branch rows sorted by primary key. |
| 3 | Inventory | Lock all affected existing Inventory rows sorted by primary key; missing rows require parent gate + logical unique key. |
| 4 | Checkout | Lock all affected existing Checkout rows sorted by ID. This is the shared coordination point for the applicable Order set. |
| 5 | Order | Lock the complete applicable Order set sorted by ID before Checkout Payment recomputation. |
| 6 | OrderItem | Lock affected OrderItems sorted by ID. |
| 7 | Reservation rows | If both exist and are touched, InventoryReservation first, then OrderReservation; sort each class by ID. Never hold a reservation row and then wait for Inventory. |
| 8 | OfflineSale | Lock existing OfflineSale aggregates sorted by ID, after Inventory when the same transaction touches both. |
| 9 | Payment | Lock the one Checkout-level Payment after Checkout and all applicable Orders. |
| 10 | Existing financial lineage / coordinator rows | Read immutable PaymentEvent evidence; lock only genuinely mutable event-workflow rows, then mutable Refund rows, in stable ID order. |
| 11 | New children, evidence and finalization | Insert new rows parent-first; append PaymentEvent, Refund/reversal evidence, StockMovement and AuditLog after required aggregates are locked; finalize the already-owned idempotency record. |

### 6.1 Lock-mode requirements for parent gates

A normal unlocked read is not a coordination gate. A proposed Listing, Branch or Checkout gate must be implemented with a lock mode that actually conflicts with the implicit FK-validation lock of a concurrent child insert. PostgreSQL FK validation commonly takes a `KEY SHARE` lock on the referenced parent. `FOR NO KEY UPDATE` is compatible with `KEY SHARE`; it must not be relied on to block a child insert. If the intended gate is FK-child coordination, `FOR UPDATE` or an alternative proven database-enforced mechanism is required. The exact mode must be tested in PostgreSQL with the actual FK and statement sequence.

Proposed gates:

- Listing: archive and all Inventory initializers / lifecycle-dependent stock mutations.
- Branch: Branch lifecycle / ownership checks for Inventory and Order allocation.
- Inventory: all `onHand` / `reserved` accounting changes.
- Checkout: every operation that adds, reassigns, removes or recomputes the applicable Order set and Checkout Payment.

The candidate hierarchy must be revised if the actual V2 composite FKs, trigger behavior or service paths introduce additional dependencies.

### 6.2 Mechanisms that must remain distinct in the proof

- Explicit `SELECT ... FOR UPDATE`: locks selected existing rows; does not lock absent rows or all possible predicate matches.
- INSERT: creates an uncommitted tuple and checks FKs/unique indexes; it is not an explicit pre-lock on an absent logical row.
- UPDATE: obtains an appropriate row lock on the updated row; dependent rows are not automatically locked unless FK, trigger or cascade effects require it.
- FK validation: introduces parent key-share waits; include referenced parents in the dependency graph.
- Unique / partial unique index: may wait on another transaction's uncommitted conflicting index entry; include key order and loser handling.
- CHECK: validates row-local conditions; it cannot enforce a sum across multiple PaymentEvent child rows by itself.
- READ COMMITTED absence query: does not lock a missing row or protect a predicate against phantoms.
- SERIALIZABLE: predicate tracking can abort a transaction with `40001`; it does not eliminate row-lock waits or deadlocks.
- `SKIP LOCKED`: skips locked candidate rows; it does not repair a reverse acquisition order.
- Trigger / FK cascade: may read, write or lock rows that are not obvious in the NestJS call sequence; trigger bodies and FK actions must be included.

---

## 7. Transaction lock matrix

| Transaction path | Verified baseline behavior | Required candidate order / atomicity | Status and key risk |
|---|---|---|---|
| Temporary `InventoryReservation.reserve` | Initial duplicate reads; locks qualifying Inventory `FOR UPDATE OF i`; checks duplicate again; inserts reservation; increments `Inventory.reserved`; appends `StockMovement`, Read Committed | Claim operation identity → Listing → Branch → Inventory sorted → existing reservation/replay check; reservation + Inventory + movement atomic | `VERIFIED_FROM_BASELINE_SOURCE` current order is Inventory-first, without Listing/Branch gates and with reservation unique arbitration after Inventory. Not the proposed global protocol. |
| Temporary reservation release | Locks `InventoryReservation` `FOR UPDATE`, then calls `lockInventory()` `FOR UPDATE`; decrements reserved and appends release movement | Claim identity → Listing → Branch → Inventory → InventoryReservation; update status, Inventory and movement in one transaction | `VERIFIED_FROM_BASELINE_SOURCE` reservation-first / Inventory-second order is inconsistent with reserve. Actual deadlock not demonstrated. |
| Temporary reservation fulfill | Locks reservation row `FOR UPDATE OF r`, then Inventory; updates reservation, onHand/reserved, appends sale movement | Claim identity → Listing → Branch → Inventory → InventoryReservation; all writes atomic | `VERIFIED_FROM_BASELINE_SOURCE` inconsistent resource order; actual deadlock not demonstrated. |
| Temporary reservation expiry worker | Selects due reservations ordered by `expiresAt,id` with `LIMIT 100 FOR UPDATE SKIP LOCKED`; then locks each Inventory and releases quantity | Candidate scan without retained reservation lock → Listing(s) → Branch(es) → Inventory sorted → due InventoryReservation rows sorted with `SKIP LOCKED` only at this final reservation tier | `VERIFIED_FROM_BASELINE_SOURCE` worker currently locks reservation before Inventory. `SKIP LOCKED` does not correct the order. Must never select/expire OrderReservation. |
| Inventory adjust / write-off | Reads Listing and Branch before transaction; checks StockMovement opKey before transaction; inside Serializable transaction inserts missing Inventory `ON CONFLICT (listingId,branchId) DO NOTHING`, locks Inventory, updates quantity and inserts StockMovement | Claim operation identity → Listing → Branch → Inventory; update Inventory + StockMovement atomically | `VERIFIED_FROM_BASELINE_SOURCE` unique movement claim is inserted late relative to Inventory lock; branch/listing gates are not explicit in this path. |
| OfflineSale creation | Duplicate lookup; Branch read; locks all Inventory rows sorted; creates OfflineSale + lines; updates Inventory and appends movements; Read Committed | Claim identity → Listing/Branch gates → Inventory sorted → insert OfflineSale/lines → update stock + movements atomically | `VERIFIED_FROM_BASELINE_SOURCE` Inventory order is sorted, but no explicit parent gates and unique sale row is inserted after Inventory locks. |
| OfflineSale void | Locks OfflineSale `FOR UPDATE` first; reads lines; locks all Inventory IDs sorted; restores onHand and appends RETURN movements; updates OfflineSale status; Read Committed | Claim identity → Listing/Branch if lifecycle-dependent → Inventory sorted → OfflineSale → Inventory/movement/sale changes atomic | `VERIFIED_FROM_BASELINE_SOURCE` OfflineSale-first order is inconsistent with the proposed Inventory-before-OfflineSale hierarchy. No actual reverse same-sale wait is established by the create path. |
| Listing creation / Inventory initialization | Serializable listing transaction creates Listing and then Inventory rows / OPENING movements. Branch IDs were obtained by a prior shop read; no shared explicit lifecycle gate appears in the inspected creation flow. | Claim identity if applicable → Listing/Branch lifecycle gates → Inventory logical key / insert → required movement | `VERIFIED_FROM_BASELINE_SOURCE` parent gate and absent-row coordination are not established. |
| Listing activation | Serializable transaction revalidates product attributes and updates Listing active status; no explicit Listing/Branch `FOR UPDATE` gate in the inspected path | Claim identity → Listing → Branch if needed → revalidate related Inventory | `VERIFIED_FROM_BASELINE_SOURCE` gate consistency unproven. |
| Listing archive | Checks `Inventory.count(reserved > 0)` and then performs Listing update outside a transaction; no atomic lock/recheck with Inventory | Claim identity → Listing gate → Branch gates → Inventory sorted → reservation checks → revalidate → archive + audit | `VERIFIED_FROM_BASELINE_SOURCE` the count/update can race with concurrent stock/reservation creation. The code does not evidence the Listing-first row-lock cycle described abstractly in LC-03; it evidences a check-then-update race. |
| Checkout placement | Not present in target baseline | Claim identity → Listing → Branch → Inventory sorted → insert Checkout → grouped Orders → OrderItems → OrderReservations → one PENDING Payment; all Inventory/StockMovement/aggregate writes one transaction | `OWNER_APPROVED_POLICY` required transaction; exact Agent 2 schema and Agent 3 placement code absent. |
| OrderReservation create / replace / release / fulfill | Not present in target baseline | Claim identity → Listing → Branch → Inventory sorted → Checkout → Order(s) → OrderItem(s) → reservation rows; Inventory and StockMovement updates in the same transaction | `OWNER_APPROVED_POLICY` invariants exist; lock and field implementation `UNVERIFIED`. |
| COD collection / Payment recomputation | No Payment or PaymentEvent path in target baseline | Claim identity → Checkout → all applicable Orders sorted → Payment → read original immutable lineage → append PaymentEvent / recompute Payment atomically | `OWNER_APPROVED_POLICY` Payment rule; exact event taxonomy and schema `BLOCKED_BY_MISSING_EVIDENCE`. |
| Refund / reversal | No Refund or PaymentEvent path in target baseline | Claim refund/reversal identity → Checkout → applicable Orders sorted → Payment → source event lineage → mutable Refund row → external side-effect protocol | External provider/cash action is not part of a PostgreSQL atomic transaction; durable recovery must be defined. |

### 7.1 Insert ordering for new placement graph

Checkout placement inserts new rows; it does not `FOR UPDATE` rows that do not yet exist. After locking pre-existing Listing/Branch/Inventory rows, insert parent-first: Checkout, grouped Orders, OrderItems, OrderReservations. Insert the single PENDING Payment as a child of Checkout in the same transaction. Multiple grouped Orders and reservations must be inserted in deterministic key order to reduce unique-index wait inversions. Any error must roll back all placement effects, including Inventory reservations and StockMovement inserts.

### 7.2 Retry semantics

PostgreSQL `40P01` deadlock and `40001` serialization failures require retry of the **whole transaction**, not only the final failed statement, where the operation is safe to replay. Retry with the same identity and canonical payload. The retry boundary must not repeat an external refund/cash effect. Prisma error-code mapping for the critical operations has not been verified in the target backend implementation; the complete revised V2 and corresponding Agent 3 code/tests are required to settle the exact wrapper and error mapping.

---

## 8. Lock-cycle register

### 8.1 Classification

- `VERIFIED_INCONSISTENT_ORDER` — both relevant source paths show different resource acquisition orders, but an actual circular wait is not thereby established.
- `POTENTIAL_CYCLE` — one side or a plausible competing path exists, but both same-row waits are not evidenced.
- `CONDITIONAL_CYCLE` — an exact opposing held/waited dependency is described, but one path is proposed or unverified.
- `DEMONSTRATED_CYCLE` — both actual opposing waits are evidenced by source trace or database deadlock report.

No `DEMONSTRATED_CYCLE` is established in this review.

| ID | Transaction A | Transaction B | Classification | Evidence / correction |
|---|---|---|---|---|
| LC-01 | Temporary release/fulfill/expiry locks InventoryReservation, then waits for Inventory. | Temporary reserve locks Inventory before inserting reservation; the new-row insert alone does not prove it waits on the same existing reservation row. | `VERIFIED_INCONSISTENT_ORDER`; actual deadlock `CONDITIONAL` | Both source orders are verified at baseline. Move every temporary lifecycle path to Inventory before reservation-row locking; identity claim first. Do not describe this as a demonstrated deadlock. |
| LC-02 | OfflineSale void locks OfflineSale then waits for Inventory. | A future/current competing path would need to hold the same Inventory and then request the same existing OfflineSale row. OfflineSale create inserts a new sale after Inventory locks and does not prove that reverse same-row wait. | `VERIFIED_INCONSISTENT_ORDER`; actual deadlock `POTENTIAL / CONDITIONAL` | Source order is verified. Candidate correction is Inventory sorted before OfflineSale; complete writer inventory still required. |
| LC-03 | Listing archive checks reserved Inventory count, then updates Listing outside a transaction. | Inventory initialization/reservation may commit after the count and before archive. | `POTENTIAL RACE`; row-lock cycle not demonstrated | Source shows check-then-update without common gate, not an explicit Listing-row lock held while waiting for Inventory. Adopt shared Listing → Branch → Inventory protocol and revalidate. |
| LC-04 | T1 claims idempotency K, then waits on business resource B. | T2 holds B, then attempts K. | `CONDITIONAL_CYCLE` | This is the prohibited reverse pattern described by the Agent 3 addendum. Current code's unique op keys are often inserted after Inventory; exact same-key opposing wait has not been demonstrated. Make claim-first universal. |
| LC-05 | T1 locks Order A then B. | T2 locks B then A. | `POTENTIAL_CYCLE` | Proposed multi-Order paths must sort Order IDs. No Checkout/Order transactions exist in the baseline. |
| LC-06 | T1 locks Inventory I1 then I2. | T2 locks I2 then I1. | `POTENTIAL_CYCLE` | Existing OfflineSale paths sort Inventory IDs; all future callers must do the same. No observed deadlock report. |
| LC-07 | COD collection locks Checkout/Orders then Payment. | A reverse Payment-first refund/completion path would then request Order. | `CONDITIONAL_CYCLE` | No such financial path exists at baseline. Require Checkout → all Orders → Payment → lineage consistently. |
| LC-08 | Order cancellation locks OrderItem/Order then Inventory. | Reservation/fulfillment locks Inventory then Order aggregate. | `CONDITIONAL_CYCLE` | Both paths are future OrderReservation work, not baseline implementation. Stock rows precede Checkout/Order/OrderItem/reservation when both are touched. |
| LC-09 | Refund path locks Refund then Payment/event. | Collection/reversal path locks Payment/event then Refund. | `CONDITIONAL_CYCLE` | Refund workflow absent at baseline. Payment first, source event lineage next, mutable Refund row after. |
| LC-10 | T1 inserts unique keys X then Y. | T2 inserts Y then X. | `POTENTIAL UNIQUE-INDEX DEADLOCK` | Exact multi-key V2 insert paths unavailable. Sort multi-key claims/inserts and include unique-index arbitration in the graph. |

**Conclusion:** the current baseline proves inconsistent ordering in LC-01 and LC-02 and a check-then-act race in LC-03. It does not prove a runtime deadlock. The candidate global hierarchy cannot be certified deadlock-free until every transaction, FK check, unique index, partial index, trigger, cascade, worker and multi-key insertion path is included and tested.

---

## 9. PaymentEvent and COD enforcement

### 9.1 Binding policy

`OWNER_APPROVED_POLICY`:

- Exactly one Checkout-level Payment per Checkout.
- Checkout placement creates Payment as `PENDING` in the same atomic transaction.
- `UNIQUE(Payment.checkoutId)` enforces at-most-one; the trusted NestJS placement transaction provides exactly-one on successful placement.
- PaymentEvent is the sole COD collection evidence mechanism; no `CODCollection` model.
- Multiple partial Order-level COD collection events are allowed.
- Payment becomes `PAID` only when every applicable Order satisfies the approved completion condition.
- A single Order's collection event cannot independently mark the shared Checkout Payment `PAID`.

### 9.2 Physical integrity that must be designed

The exact V2 and Contract v1 event enum/taxonomy are unavailable. Do not invent event types or assign event types to nullable/non-null `orderId`.

The minimum integrity questions are:

1. Which Contract-defined event types are Order-scoped and must have `orderId`?
2. Which Contract-defined events are Payment/Checkout-scoped and may have null `orderId`?
3. What database CHECK (or equivalent constraint) prevents disallowed combinations?
4. How does the database prove the Payment and referenced Order belong to the same Checkout?
5. Which PaymentEvent facts are immutable append-only rows, and whether any separate mutable processing row exists?
6. What unique operation identity prevents duplicate collection effects while still allowing multiple distinct partial events?

A technically plausible composite-FK pattern is to persist the Checkout identity on PaymentEvent and reference unique `(Payment.id, Payment.checkoutId)` and `(Order.id, Order.checkoutId)` pairs. That requires the referenced unique keys and matching FK columns in the actual schema. A nullable `orderId` makes the corresponding composite FK skip validation under ordinary MATCH SIMPLE semantics when a component is null; therefore the event-kind / nullability CHECK must independently enforce exactly the permitted null cases. This is a candidate design, **not** a verified V2 declaration or approved exact SQL.

### 9.3 Concurrency protocol

For a partial COD collection:

1. Claim collection identity before business locks.
2. Lock Checkout.
3. Lock all applicable Orders in ascending ID order, not only the target Order, because Payment status is Checkout-scoped.
4. Lock the one Payment.
5. Read original immutable PaymentEvent / reversal / refund evidence needed by the approved completion condition.
6. Recompute the target Order's collection state under those locks.
7. Validate amount under the Contract-defined rules; no new cap/formula is invented here.
8. Append one PaymentEvent collection fact; do not mutate/delete the original evidence.
9. Recompute shared Payment status across every applicable Order.
10. Persist the replay result and commit atomically.

Different-key collections to the same Order must serialize balance calculation. Collections to sibling Orders must serialize the shared Payment completion calculation. A row-local CHECK cannot enforce a sum across multiple rows.

### 9.4 Refund / reversal lineage

Preserve original PaymentEvent evidence. A refund or reversal must append linked evidence in the shape ultimately defined by V2/Contract; the original event is not rewritten or deleted. Exact refund allocation, partial reversal rules, status mapping, actor authorization and external provider contract are not available. External refund execution needs durable pending/completion/recovery and provider idempotency where supported. Exactly-once external execution is not established.

**Status:** policy is `OWNER_APPROVED_POLICY`; event taxonomy, fields, CHECK, same-Checkout composite FK, indexes and DB immutability mechanism are `BLOCKED_BY_MISSING_EVIDENCE` / `UNVERIFIED`.

---

## 10. OrderReservation lifecycle

### 10.1 Binding invariants

`OWNER_APPROVED_POLICY` / `R-01–R-03`:

- `InventoryReservation` and `OrderReservation` are separate models with separate purposes/lifecycles.
- OrderReservation retains historical rows.
- At most one OrderReservation may be active for an OrderItem.
- OrderReservation has no automatic time-based expiry.
- Reservation, Inventory and StockMovement effects are atomic.
- Checkout quote does not reserve stock; successful placement reserves only inside the atomic placement transaction after revalidation.

### 10.2 Exact predicate and replacement remain unverified

The exact V2 active-state enum/set, partial unique index predicate, predecessor/successor column names, replacement terminal state and referential actions were not supplied. Therefore this report does not invent a predicate such as `status IN (...)`, a column such as `replacedById`, or a state name. Those must come from the actual V2 and approved lifecycle contract.

The physical design must provide a partial unique index keyed by the OrderItem identity and filtered to precisely the Contract-defined active state set. Application pre-checks are not sufficient: competing inserts are arbitrated by the partial unique index. The loser must resolve the unique conflict without creating a second active reservation.

### 10.3 Candidate atomic replacement protocol

`PROPOSED`, pending actual schema agreement:

1. Claim replacement identity before all business locks.
2. Resolve old/new Listing, Branch and Inventory IDs without retaining later-tier locks.
3. Lock all affected Listing, Branch and Inventory rows in sorted order.
4. Lock Checkout, Order, OrderItem and the predecessor OrderReservation in canonical order.
5. Revalidate predecessor is still active, belongs to the target OrderItem and is eligible for the approved replacement operation.
6. Transition predecessor to the Contract-defined terminal state and create successor in the same DB transaction.
7. Apply only the selected reserved-quantity transfer or release-and-re-reserve accounting; append StockMovement rows only for actual Inventory quantity-accounting changes.
8. Let the partial unique index be the final at-most-one-active guard.
9. Persist result and commit atomically.

Whether replacement transfers an unchanged reserved quantity without a net Inventory delta or performs release plus re-reservation is not settled by the available exact evidence. Agent 2 must specify the physical references/index; Agent 3 must implement one agreed stock-accounting path. No automatic OrderReservation expiry worker is permitted by the approved policy.

### 10.4 Temporary InventoryReservation is not OrderReservation

At the target baseline, `InventoryReservation` has a required `expiresAt`, `ReservationStatus` values `RESERVED`, `RELEASED`, `FULFILLED`, `EXPIRED`, unique `(customerId, reference)`, and a 15-minute service expiry constant. A background interval runs every 60 seconds and calls `expireDueReservations()`. This existing legacy temporary lifecycle must not be copied onto OrderReservation. How/when this temporary model is retained, adapted or restricted after successful Checkout placement requires the exact V2/Contract mapping; do not silently merge its expiry rules with OrderReservation policy.

---

## 11. Failed-delivery / refund / redelivery reconciliation

### 11.1 Binding D18 outcomes

`OWNER_APPROVED_POLICY`:

- If the customer requests a refund after failed delivery, the refund outcome is required.
- If the customer declines a refund, preserve the original payment and arrange redelivery without collecting the already-paid amount again.
- Seller determines the redelivery date.
- **The product must be available for redelivery.** This is an operational precondition to arranging/confirming redelivery; it does not create a new seller restocking obligation or availability guarantee.
- Do not invent refund formulas, cancellation cutoffs, retry limits, collection rules, or additional seller duties.

### 11.2 Required evidence separation

Failed delivery is not successful delivery and does not erase an already captured COD collection. Keep separately:

1. Delivery-attempt / failure evidence.
2. Original PaymentEvent collection evidence.
3. Refund request and external refund execution/result evidence, if requested.
4. OrderReservation state/history.
5. Physical custody / Inventory accounting / StockMovement evidence.

Do not mark an Order delivered or Payment PAID solely because a COD collection event exists if the approved all-Order completion condition also requires successful delivery. Do not collect the already-paid amount again for redelivery.

### 11.3 Inventory / OrderReservation alternatives

| Alternative | Stock/reservation handling | Assessment |
|---|---|---|
| A — Preserve active OrderReservation while the same units remain allocated | Keep the existing reservation and reserved accounting unchanged; a failed attempt alone produces no Inventory or StockMovement quantity change. | Least disruptive provisional default when the same goods remain allocated / in custody and available for redelivery. It is not selected for implementation until physical custody and baseline representation are confirmed. |
| B — Release and create successor reservation atomically | Transition old reservation to a Contract-defined terminal state, adjust reserved quantity, revalidate that the product is available, and create successor reservation in one transaction. Record movements only for actual inventory-accounting changes. | Viable only where the agreed lifecycle requires the old allocation to terminate and a successor allocation is physically available. No customer redelivery guarantee may be inferred from this alternative. |
| C — Explicit in-transit / custody allocation | Keep reservation history and represent custody/location separately only if the existing onHand/reserved fields cannot accurately represent seller vs courier/in-transit stock. | May require new physical state/table/bucket. Not approved as a new policy and not supported by the absent V2 field evidence. |

**Provisional technical preference:** A when the same goods remain allocated and no verified physical stock return/transfer has occurred. This does not create a policy obligation to keep unavailable goods or restock. If the product is not currently available, redelivery must not be represented as confirmed; seller-set date and availability precondition must be satisfied before confirmation. The exact customer/order state when the customer declines refund but the product is unavailable is not specified in the evidence reviewed and must not be invented.

### 11.4 Refund and physical return

A refund request does not itself increase `Inventory.onHand`. If goods are physically received and accepted into stock, the actual stock return must be represented through the approved Inventory/StockMovement process. The evidence does not define a refund formula, physical-return acceptance criteria, or automatic reservation release. Preserve the original PaymentEvent collection fact even after refund; append the linked refund evidence per the final schema.

---

## 12. Listing / Branch / Inventory lifecycle coordination

### 12.1 Verified baseline behavior

- `Inventory` has a DB unique key `(listingId, branchId)`, so only one row can exist for the same logical pair.
- A BEFORE INSERT OR UPDATE trigger on Inventory checks that the Listing's Shop matches the Branch's Shop.
- The trigger selects Listing and Branch identifiers but does not itself implement the proposed common explicit Listing/Branch row-lock gate.
- Inventory adjustment uses `INSERT ... ON CONFLICT (listingId, branchId) DO NOTHING`, then `SELECT ... FOR UPDATE` on the logical Inventory row.
- Reservation creation locks Inventory only after filtering on Listing/Shop/Branch active state; it does not take an explicit Listing or Branch gate.
- OfflineSale creation reads Branch and then locks Inventory; it does not take Listing/Branch `FOR UPDATE` gates.
- Listing archive performs a reserved-quantity count and then updates Listing outside one transaction; this leaves a check-then-update race.
- Listing creation is a Serializable transaction that creates Listing and then Inventory rows, but the inspected flow does not show the shared Listing → Branch parent gate.

### 12.2 Candidate common protocol

`PROPOSED`:

1. Claim operation identity, if request-idempotent.
2. Resolve Listing / Branch IDs and all logical Inventory keys without retaining mutable lower-tier locks.
3. Lock Listing rows in ascending ID order using a verified gate mode.
4. Lock Branch rows in ascending ID order using a verified gate mode.
5. Re-read each `(listingId, branchId)` Inventory identity.
6. If Inventory exists, lock it `FOR UPDATE`; if missing, insert under the existing DB unique logical key after the parent gates.
7. On unique conflict, reread the canonical row and validate it; do not perform a late acquisition of Listing/Branch after Inventory.
8. Revalidate Listing/Branch status, ownership, reserved and quantity checks after locks.
9. For archive, evaluate reservation/stock eligibility after locking all relevant rows, then update Listing and append audit in the same transaction.
10. Commit Inventory and any required initial StockMovement atomically.

Every writer—Listing create/archive/activate, Inventory adjustment/init, temporary reservation, OfflineSale, Checkout placement and workers—must use the common ordering or have a database-enforced alternative with a documented proof. A gate only works if its lock mode blocks the intended FK/child operation; `FOR NO KEY UPDATE` is not sufficient where the child FK obtains `KEY SHARE`.

**Status:** baseline inconsistency/race findings are `VERIFIED_FROM_BASELINE_SOURCE`; the common-gate protocol and its complete concurrency proof remain `PROPOSED` / `UNVERIFIED`.

---

## 13. Prisma / PostgreSQL compatibility

### 13.1 Verified target baseline

- Prisma generator in `schema.prisma` is `provider = "prisma-client"` with output `../apps/api/src/generated/prisma`.
- Datasource provider is `postgresql`; connection URLs are in `prisma.config.ts` (`DATABASE_URL`, optional `SHADOW_DATABASE_URL`).
- Root dependency manifest declares `prisma`, `@prisma/client` and `@prisma/adapter-pg` at `^7.10.1`; this is a package range, not a proof of an installed runtime version.
- API uses a PostgreSQL adapter / Prisma client; specific runtime DB role and live Postgres version were not freshly verified.
- Baseline schema contains SQL-supported `Unsupported("geography(Point,4326)")` for a PostGIS field.
- Partial unique indexes, CHECK constraints and trigger functions are implemented in migration SQL where Prisma schema syntax does not express them.

### 13.2 SQL-only objects and behavior

Verified SQL-only examples:

- Partial unique `Listing_one_live_per_shop_variant_condition`.
- `Listing_regular_price_positive` and `Listing_sale_price_below_regular` CHECKs.
- `Inventory_quantities_valid` CHECK.
- `Inventory_branch_shop_guard` trigger/function.
- `StockMovement_append_only` trigger/function and later Inventory FK `ON DELETE RESTRICT`.
- `InventoryReservation_quantity_positive` CHECK.
- OfflineSale / OfflineSaleLine amount and quantity CHECKs.

Prisma schema alone is not the complete physical contract. For every proposed V2 partial unique index, CHECK, composite FK, trigger, cascade and RLS statement, Agent 2 must include migration SQL and schema-diff evidence; Agent 3 must prove service use and error handling against those exact semantics.

### 13.3 Transaction client and errors

Future service helpers for reservation/Inventory must share a passed `Prisma.TransactionClient` when composed under Checkout placement; they must not start a nested transaction. Critical transactions must state isolation level and map database `40P01`, `40001`, unique-conflict and FK/CHECK failures into stable API behavior. A serialization or deadlock retry must restart the entire idempotent transaction with the same identity/payload. The exact Prisma error mapping and helper API contract for the future Checkout/PaymentEvent/OrderReservation operations are `UNVERIFIED` because those operations are absent from the baseline and the exact V2/API contract is unavailable.

### 13.4 RLS and grants

The verified baseline lockdown migration conditionally revokes table/sequence privileges and default privileges from `anon` and `authenticated`, then enables RLS on the 11 tables named in that migration (`User`, `UserRole`, `CustomerProfile`, `SellerProfile`, `UserSession`, `VerificationCode`, `ConsentRecord`, `LoginAttempt`, `Category`, `Shop`, `ShopBranch`). That SQL does not create per-table policies. It does not, by itself, prove the live grant set, the service role's bypass behavior, or RLS state of every later table.

The existing architectural boundary is NestJS as the authoritative application DB access path (D12). A proposed Checkout/Payment/OrderReservation migration must explicitly preserve the approved application access model, revoke unintended direct-client grants, and decide/enforce its RLS posture for the new tables. Do not infer `auth.uid()` is populated for a NestJS connection unless the runtime connection/claims are verified. No live grant/policy audit was conducted here.

---

## 14. Migration dependency review

### 14.1 Binding D4 lineage rules

`OWNER_APPROVED_POLICY`:

- PR #36 remains the logical schema/migration starting point.
- PR #36 is not approved unchanged.
- PR #35 migration is not part of that same canonical migration lineage.
- Later migrations must be uniquely timestamped and forward-only.
- Prisma migration history and Supabase migration history must be reconciled independently.
- Migration execution requires fresh migration history, checksum, schema and data-compatibility evidence, plus backup/recovery planning.
- No migration is authorized or executed in this report.

### 14.2 Exact baseline inventory

The required Git baseline has 21 migration directories ending `20261218203000_add_seller_delivery_settings`. PR #35 and PR #36 were historically reported as competing alternatives using the same `20261218210000` timestamp prefix (`20261218210000_multi_shop_checkout_orders` and `20261218210000_add_checkout_orders`). Neither is accepted unchanged. The timestamp collision is historical proposal evidence; no PR branch was changed or merged in this task.

### 14.3 Historical database evidence — not freshly verified

Older Agent 2 audit documents record a five-entry Supabase migration ledger, an RLS-lockdown name/content difference versus the repository migration, no `public._prisma_migrations` table in the observed live listing, and missing later repository migrations/tables in that observed live snapshot. Those are historical audit observations only. This report did not connect to Supabase, re-read the live catalog, verify checksums or inspect backup status. Do not treat those prior observations as current live state.

### 14.4 Readiness prerequisites

Before a separately authorized migration execution:

1. Obtain and approve the exact revised V2 and exact Contract v1.
2. Select the single canonical PR #36-derived migration lineage; exclude PR #35.
3. Give every new migration a unique timestamp later than the reconciled base; never rewrite an applied migration.
4. Inventory repository and Supabase migration histories separately; compare exact names, SQL checksums and applied versions.
5. Inspect live columns, types, defaults, indexes, constraints, functions, triggers, policies, grants and role ownership.
6. Resolve existing drift and extension prerequisites (including PostGIS / pg_trgm where used).
7. Replay the complete forward chain on a fresh disposable PostgreSQL database and upgrade a representative copy of the approved starting schema/data.
8. Verify constraints, composite FKs, CHECKs, partial indexes, append-only triggers, RLS/grants and data compatibility.
9. Produce backup, restore and forward-recovery plans and obtain separate migration execution authorization.

**Migration readiness: NOT ESTABLISHED.**

---

## 15. D1–D18 and R-01–R-05 traceability

The following table preserves the approved direction present in the decision context. Where the exact full Owner clause is not present in the inspected Contract file (because that exact file was not provided), this report does not invent further sub-policy. Approved decisions are not reopened.

| ID | Binding direction preserved | Physical / backend evidence status |
|---|---|---|
| D1 | Canonical Checkout → Order → OrderItem aggregate. | `OWNER_APPROVED_POLICY`; those models are absent from target baseline. Exact V2 definitions blocked. |
| D2 | One Order per distinct `(checkoutId, shopId, branchId)`; `Order.branchId` mandatory; same-Shop multi-Branch Checkout permitted. | `OWNER_APPROVED_POLICY`; exact composite ownership FKs and unique key in V2 blocked. |
| D3 | Checkout placement is all-or-nothing in one atomic database transaction, including grouped Orders, OrderItems, reservations, Inventory and StockMovement effects. | `OWNER_APPROVED_POLICY`; future transaction not present at baseline. |
| D4 | PR #36 is the logical schema/migration starting point, not approved unchanged; PR #35 migration is excluded from the same lineage; forward-only unique-timestamp migrations. | `OWNER_APPROVED_POLICY`; exact migration plan/readiness not verified. |
| D5 | Agent 2 owns Prisma schema/config/migrations and database constraints; Agent 3 owns assigned NestJS backend rules/transactions; frontend ownership remains separate. | `OWNER_APPROVED_POLICY`; ownership manifest/correction supplied and inspected. |
| D6 | COD-first Release 1; do not simulate successful online payment. | `OWNER_APPROVED_POLICY`; Payment starts PENDING at placement. Exact Contract clause not independently read. |
| D7 | Quote does not reserve stock; reservation is persisted only inside successful atomic Checkout placement after revalidation. | `OWNER_APPROVED_POLICY`; no Checkout placement exists in baseline. |
| D8 | COD Payment lifecycle begins PENDING; collection is auditable/idempotent; PAID only when approved successful completion condition is met. | `OWNER_APPROVED_POLICY`; Payment/PaymentEvent absent in baseline; exact event schema blocked. |
| D9 | Owner-approved D9 decision remains binding and is not reopened. The full clause text was not in the exact supplied contract evidence available to this review; preserve its current approved text rather than deriving new expiry/cancellation rules from legacy code. | `OWNER_APPROVED_POLICY`; exact V2 and Contract clause mapping `BLOCKED_BY_MISSING_EVIDENCE`. R-03 below remains explicit for OrderReservation. |
| D10 | Payment, PaymentEvent, Transaction, Refund and ReturnRequest are distinct financial/return concepts where required by the approved contract. | `OWNER_APPROVED_POLICY` from decision context; not present in baseline schema; exact V2 fields blocked. |
| D11 | Idempotency and audit evidence are required; audit/financial facts must not be fabricated or silently rewritten. | `OWNER_APPROVED_POLICY`; baseline StockMovement `opKey` unique and append-only trigger verified; new financial idempotency schema absent. |
| D12 | NestJS is the authoritative application database access layer. | `OWNER_APPROVED_POLICY`; baseline migration contains conditional client-role revocations; live runtime role/RLS behavior unverified. |
| D13 | Versioned quote fingerprint, server request-hash validation, durable idempotency, replay/mismatch handling and stable API errors are required. | `OWNER_APPROVED_POLICY`; exact canonical payload, scope, persistence and API errors remain technical details blocked by missing V2/Contract. |
| D14 | Agent 3 owns reservation backend business rules within assigned API scope. | `OWNER_APPROVED_POLICY`; existing temporary reservation service verified; future OrderReservation implementation absent. |
| D15 | Agent 3 owns seller backend business rules within assigned API scope; tenant/shop/branch checks remain server-enforced. | `OWNER_APPROVED_POLICY`; relevant current services read; exact composite constraints/service contract blocked. |
| D16 | Privileged Admin actions require server authorization, no cross-tenant access, sensitive-action audit and ordinary-user audit immutability. | `OWNER_APPROVED_POLICY` in prior decision evidence; exact MFA/retention/archival sub-policy text not independently present in Contract v1. |
| D17 | Separate implementation authorization gate. | `OWNER_APPROVED_POLICY`: **NOT GRANTED**. |
| D18 | After failed delivery, refund if the customer requests it; otherwise preserve original payment and arrange redelivery without charging the already-paid amount again; seller determines date; product must be available for redelivery; no added restocking duty or invented financial policy. | `OWNER_APPROVED_POLICY`; exact state/stock model remains technical reconciliation, not policy reopening. |
| R-01 | Separate temporary `InventoryReservation` from order-linked `OrderReservation`. | `OWNER_APPROVED_POLICY`; InventoryReservation baseline verified, OrderReservation absent. |
| R-02 | Preserve OrderReservation history; at most one active row per OrderItem. | `OWNER_APPROVED_POLICY`; exact active predicate and partial unique SQL unavailable. |
| R-03 | No automatic time-based expiry for OrderReservation. | `OWNER_APPROVED_POLICY`; do not reuse the existing 15-minute InventoryReservation expiry worker for OrderReservation. |
| R-04 | Versioned canonical quote fingerprint and durable scoped idempotency; same identity/same payload replays; changed payload conflicts. | `OWNER_APPROVED_POLICY`; exact scope, payload and persistence schema blocked. |
| R-05 | PaymentEvent is the sole COD collection evidence model; multiple partial Order-level collection events are allowed; no CODCollection model. | `OWNER_APPROVED_POLICY`; exact event schema / constraints blocked. |
| O-01 | Owner-approved O-01 remains binding. | `OWNER_APPROVED_POLICY`; exact approved wording not present in the inspected Contract source set; no inferred interpretation. |
| B-01 | Owner-approved B-01 remains binding. | `OWNER_APPROVED_POLICY`; exact approved wording/version not present in the inspected Contract source set; do not substitute an older pending-decision table entry. |

---

## 16. Agent 2 / Agent 3 joint agreement and disagreement register

| Cross-boundary topic | Agent 2 position evidenced | Agent 3 position evidenced | Reconciled result / status |
|---|---|---|---|
| Exact revised V2 schema | Exact revised 18-section V2 not present in reviewed archive set; only predecessor proposal available. | Agent 3 addendum says exact V2 is required for field-level acceptance. | `BLOCKED_BY_MISSING_EVIDENCE`; no model/field acceptance. |
| Checkout / Order / OrderItem | Agent 2 predecessor proposal and historical reports discuss Checkout and grouped child Orders; not the exact revised V2. | Owner policy requires canonical grouping and atomic placement. | Policy binding; exact FK/model definitions and service code unverified. |
| Payment / PaymentEvent | Predecessor Agent 2 proposal predates latest Owner COD event policy and is not authoritative for exact fields. | Agent 3 addendum supports one Checkout Payment, Order-level partial collection and all-Order status recomputation. | Policy binding; exact taxonomy/nullability/composite FK/unique design pending. |
| Idempotency | Predecessor schema material describes key/hash concepts, but exact latest persistence schema is unavailable. | Agent 3 addendum proposes identity-first claim, atomic commit for DB-only work and durable coordinator for external effects. | Protocol candidate only; scope, payload, retention, result fields and durable state need joint signed-off mapping. |
| Global locking | No actual V2 lock-mode proof is available from Agent 2. | Agent 3 correction addendum supplies a candidate linear hierarchy and lock matrix. | `PROPOSED` / `PENDING_AGENT2_AGENT3_RECONCILIATION`; no deadlock-free claim. |
| Listing / Branch / Inventory | Agent 2 baseline migrations establish a unique Inventory logical key and same-shop trigger. | Agent 3 baseline service reads show missing common gates and opposing lock order across stock paths. | Baseline evidence verified; proposed common gates and lock modes need Agent 2 SQL + Agent 3 service proof. |
| OrderReservation | Exact fields, active predicate and replacement semantics absent. | Agent 3 addendum proposes active-at-most-one, history-preserving transitions, atomic stock handling and no expiry. | Owner policy binding; exact predicate, predecessor/successor relation and stock transfer/release decision remain unresolved technically. |
| D18 failed delivery | Exact revised V2 stock/custody representation absent. | Agent 3 addendum evaluates preserve-active, release/re-reserve and explicit custody alternatives; A is provisional if same units remain allocated. | D18 policy binding; no selected physical alternative because exact schema/custody evidence absent. |
| RLS / grants | Predecessor RLS decision document is a prior gate proposal; not the latest exact V2. | Agent 3 / D12 direction requires NestJS authoritative DB access and tenant validation. | D12 preserved; exact future table grants/policies and live role behavior require current schema/contract and catalog evidence. |
| Migration lineage | Agent 2 historical docs designate PR #36 as logical start, not unchanged. | Agent 3 addendum retains the same D4 boundary and requires replay/backup evidence. | Owner D4 binding; actual live history/checksums and approved migration chain unverified. |

**Joint agreement is not claimed** on any exact schema fields, index predicates, lock modes or new financial/custody sub-policy because the revised Agent 2 V2 and complete Contract v1 were not available. The approved Owner invariants and D5 ownership boundary are the only cross-agent matters treated as binding in this report.

---

## 17. Unresolved technical questions

These questions are technical evidence/de-signature gaps, not requests to reopen approved Owner policy.

| ID | Question | Owner | Required evidence |
|---|---|---|---|
| Q-01 | Exact idempotency scope for Checkout placement, collection, refund/reversal, OrderReservation and temporary reservation operations? | Agent 2 + Agent 3 | Exact unique keys, tenant/customer scope and operation identity from V2 / Contract. |
| Q-02 | Which operations use transaction-local atomic claim vs durable `IN_PROGRESS` coordinator? | Agent 2 + Agent 3 | Crash/recovery and external side-effect analysis per operation type. |
| Q-03 | Exact canonical payload fields/version and canonicalization for each idempotent operation? | Agent 3; Agent 2 persists | Server-computed fingerprint contract and mismatch cases. |
| Q-04 | Exact idempotency retention, key reuse and replay-result persistence policy? | Agent 2 + Agent 3 / Owner only where policy input is required | Contract text and persisted schema; do not invent TTL. |
| Q-05 | Exact PostgreSQL lock modes for Listing, Branch and Checkout gates? | Agent 2 + Agent 3 | FK `KEY SHARE` interaction and two-session concurrency evidence. |
| Q-06 | Do all Order-set writers coordinate through Checkout before mutating or recomputing applicable Orders? | Agent 2 + Agent 3 | Complete writer inventory, exact FK/unique constraints and service paths. |
| Q-07 | Which Contract-defined PaymentEvent types require or permit nullable `orderId`? | Agent 2 + Agent 3 | Actual event taxonomy and exact CHECK / equivalent rule. |
| Q-08 | What exact composite-FK strategy proves PaymentEvent Payment and Order belong to the same Checkout? | Agent 2 | Referenced unique keys, denormalized scope fields, nullable behavior and SQL. |
| Q-09 | Which PaymentEvent rows are immutable facts vs mutable workflow records? | Agent 2 + Agent 3 | Exact schema, trigger/privilege controls and transaction behavior. |
| Q-10 | What exact state set defines an active OrderReservation and the partial unique predicate? | Agent 2 + Agent 3 | Exact V2 state set and migration SQL. |
| Q-11 | What predecessor/successor fields and terminal states encode replacement? | Agent 2 + Agent 3 | Exact model relation and lifecycle transition. |
| Q-12 | Does replacement transfer reserved quantity or release/re-reserve it? | Agent 2 + Agent 3 | One agreed Inventory accounting and StockMovement rule. |
| Q-13 | When is stock fulfilled/deducted relative to dispatch, failed attempt and successful delivery? | Agent 2 + Agent 3 under approved Contract | Exact approved fulfillment semantics and physical custody representation; no dispatch assumption. |
| Q-14 | Which failed-delivery inventory alternative matches the actual physical/custody model? | Agent 2 + Agent 3 | Exact V2 fields and operational custody evidence; preserve D18 availability precondition. |
| Q-15 | How are external refund side effects idempotent across process crash and database completion failure? | Agent 3; Agent 2 persistence | Provider idempotency/status lookup, durable pending/completion/reconciliation model. |
| Q-16 | How are multi-row unique key claims/inserts ordered for batch placement/replacement? | Agent 2 + Agent 3 | Exact indexes and deterministic insertion order. |
| Q-17 | Which triggers/cascades exist in the proposed V2 and what rows do they access or lock? | Agent 2 | Trigger bodies and FK action inventory. |
| Q-18 | Exact isolation level and Prisma error mapping for each critical transaction? | Agent 2 + Agent 3 | Actual `$transaction` config, SQLSTATE / Prisma code mapping. |
| Q-19 | What bounded whole-transaction retry policy applies to `40P01` and `40001`? | Agent 3 | Retry boundary with same idempotency identity/payload and no duplicate external effects. |
| Q-20 | What exact forward migration sequence follows the canonical PR #36 logical start? | Agent 2 | Exact V2 migration list, all dependencies, checksums and fresh history evidence. |
| Q-21 | What is the exact approved O-01 and B-01 wording that must be traced to schema/API behavior? | Owner / Agent 2 + Agent 3 | Canonical approved decision record; do not use older pending drafts. |
| Q-22 | Which runtime PostgreSQL role is used by NestJS, and what direct-client grants/policies apply to new tables? | Agent 2 / infrastructure owner | Live role, privilege, RLS-bypass and policy catalog evidence. |

---

## 18. Evidence-based readiness verdict

### 18.1 Status matrix

| Gate | Status |
|---|---|
| Required baseline SHA source read for named Prisma and NestJS files | `VERIFIED_FROM_BASELINE_SOURCE` for the paths / blob SHAs listed in Section 2.1. |
| Existing Inventory / InventoryReservation / OfflineSale / StockMovement model and SQL constraints | `VERIFIED_FROM_BASELINE_SOURCE`. |
| Existing reservation / OfflineSale / Inventory / Listing lock behavior | `VERIFIED_FROM_BASELINE_SOURCE` for the exact service paths read; no deadlock report / runtime concurrency test. |
| Complete exact revised 18-section V2 | `BLOCKED_BY_MISSING_EVIDENCE`. |
| Actual 18 V2 headings and section-by-section field mapping | `BLOCKED_BY_MISSING_EVIDENCE`; no headings invented. |
| Complete exact Payment & Reservation Contract v1 | `BLOCKED_BY_MISSING_EVIDENCE`; Owner policy context preserved. |
| PaymentEvent taxonomy, orderId nullability, CHECK and same-Checkout composite FK | `UNVERIFIED` / `BLOCKED_BY_MISSING_EVIDENCE`. |
| OrderReservation exact active predicate / replacement fields | `UNVERIFIED` / `BLOCKED_BY_MISSING_EVIDENCE`. |
| Durable idempotency exact schema / scope / retention / replay shape | `PENDING_AGENT2_AGENT3_RECONCILIATION`; exact V2 storage missing. |
| Global lock hierarchy / all implicit wait proof | `PROPOSED`; not jointly accepted and not deadlock-free certified. |
| D18 physical stock/custody alternative | `PENDING_AGENT2_AGENT3_RECONCILIATION`; policy preserved. |
| Fresh live database and Prisma/Supabase history | `UNVERIFIED`; no DB access in this review. |
| Disposable PostgreSQL migration replay and concurrency tests | `NOT PERFORMED`. |
| Migration readiness | `NOT ESTABLISHED`. |
| Agent 3 final acceptance | **NOT READY**. |
| Implementation authorization | **NOT GRANTED**. |

### 18.2 What this report does and does not accept

This report accepts as binding the Owner-approved policy and records baseline facts from the exact SHA. It does not accept or reject Agent 2's missing revised V2 schema at field level, and it does not claim that Agent 3 has implemented the proposed hierarchy. It does not assert present live repository branch/PR state or live database contents beyond the specific baseline source tree read. It makes no production-readiness or migration-readiness claim.

### 18.3 Explicit action / execution statement

STRICTLY READ-ONLY. Only supplied documents and exact baseline source were inspected. No Prisma schema or migration file was edited; no NestJS/frontend source was modified; no Prisma client was generated; no SQL writes or migrations were executed; no database, RLS or grant state was changed; no tests were run against shared infrastructure; and no Git branch, commit, push, PR, merge or deployment operation was performed.

**FINAL STATUS: TECHNICAL RECONCILIATION INCOMPLETE — NOT READY FOR AGENT 3 FINAL REVIEW.**

**IMPLEMENTATION AUTHORIZATION REMAINS NOT GRANTED.**

**STOPPED — awaiting the Owner's next instruction.**

---

# V5 SUPPLEMENTAL ADDENDUM — SRS SOURCE INTEGRATION

**Addendum date:** 20 December 2026  
**New source:** `SmartMart_Software_Requirements_SRS(3).pdf`  
**Source status:** SmartMart SRS Version 1.0, draft for review, dated 12 December 2026, 151 physical PDF pages / 150 numbered document pages.  
**Review mode:** Read-only source review and report preparation.  
**Implementation authorization:** NOT GRANTED.

This addendum supplements Sections 1–18 above. It does not rewrite or silently reconcile the Owner-approved Payment & Reservation Contract policy. SRS requirements, baseline implementation evidence and Owner-approved policy are kept as separate evidence classes.

## 19. New source receipt, identity and authority

### 19.1 Source received and inspected

The SRS PDF was supplied in this conversation and read through the Files document reader, including text and rendered page images for the database ER diagrams. Its document-control page says Version 1.0, draft for review, dated 12 December 2026, based on the project feature-requirements source PDF and the SRS preparation brief. The same page says that nothing described in the SRS had yet been built or integrated when that SRS was issued. That statement is a dated document declaration, not a finding about the later 18 December 2026 Git baseline.

The SRS contains 17 numbered chapters and Appendices A–E. Its coverage includes product scope and roles; functional and non-functional requirements; architecture; database; API; AI; payments and finance; UI/UX; security/privacy; testing; deployment; roadmap; traceability; risk register; owner decisions; priority rules; seeds; glossary; and web sources.

### 19.2 Evidence labels added for this source

- `VERIFIED_FROM_SUPPLIED_SRS_DRAFT` — directly stated in the supplied SRS Version 1.0. This identifies a documented requirement or design proposal, not implementation.
- `SRS_PROPOSED_OR_VALIDATE` — the SRS itself labels the value proposed, an estimate, a placeholder, or a target to validate.
- `SRS_OWNER_CONFIRMATION_ITEM` — a default or item listed in SRS Appendix A for the Project Owner to confirm; not treated as a later Owner-approved policy if a subsequent approved decision exists.
- `OWNER_APPROVED_POLICY` — the later D1–D18 / R-01–R-05 decisions preserved in the earlier report. These govern over conflicting or less-specific SRS draft text.
- `VERIFIED_FROM_BASELINE_SOURCE` — the specific code/schema/migration facts read at baseline SHA `6b2a89336dd7c3a8b0057329bb446dab5df03cc2` in the earlier report.
- `UNVERIFIED` / `NOT PERFORMED` — no new runtime, live-database, CI, migration or test execution is implied by this SRS review.

### 19.3 What this source does not establish

The SRS is not Agent 2's separate revised 18-section physical schema specification. Its Database Design chapter is useful source evidence, but does not prove that its schema draft is identical to, or superseded into, Agent 2's later V2. It is also not the complete approved Payment & Reservation Technical Contract v1. The exact 18 V2 section headings, clauses, Prisma definitions, complete SQL, and Contract clauses cannot be reconstructed from the SRS.

## 20. Functional requirements and traceability baseline

### 20.1 Requirement totals and modules

SRS Section 4.2 reports 136 functional requirements across five modules:

| Module | Must Have | Should Have | Could Have | Won't Have now | Total |
|---|---:|---:|---:|---:|---:|
| Customer | 34 | 8 | 0 | 0 | 42 |
| Seller / Business user | 28 | 7 | 2 | 0 | 37 |
| Administrator | 20 | 5 | 1 | 0 | 26 |
| AI | 4 | 8 | 7 | 0 | 19 |
| Additional | 2 | 4 | 4 | 2 | 12 |
| **All modules** | **88** | **32** | **14** | **2** | **136** |

The SRS uses MoSCoW priority and phase tags. A Must Have item assigned to a later phase is mandatory for that phase's release; it is not automatically an R1 requirement.

### 20.2 Scope by module

| Module | SRS scope represented | Key requirement families / examples |
|---|---|---|
| Customer | Registration, identity, profile, addresses, browsing/search, Bangla-English search, comparison, nearby shops/maps, product details, favorites, alerts, reviews, messages, cart, checkout, orders, delivery, returns, refunds, notifications and data controls. | `FR-CUS-001`–`FR-CUS-042`; critical examples include registration/session (`001`–`003`), search and comparison (`008`–`014`), nearby shops (`015`–`018`), messaging (`029`), cart/checkout (`033`–`035`), payment (`038`), refund tracking (`041`) and notifications (`042`). |
| Seller | Business registration/verification, shops and branches, catalogue/listings, price and inventory, stock movements, offline sales and void, online order handling, delivery, offers, reports, expenses/profit and subscriptions. | `FR-SEL-001`–`FR-SEL-037`; inventory and offline/online consistency includes `FR-SEL-010`–`FR-SEL-018`; orders/delivery include `FR-SEL-025`–`FR-SEL-029`; reports and subscriptions include `FR-SEL-032`–`FR-SEL-036`. |
| Administrator | Dashboard, customer/seller lookup, verification, catalogue governance, restrictions, plans, finance, payouts, content/settings, complaints/disputes, moderation and audit. | `FR-ADM-001`–`FR-ADM-026`; Phase 1 basic admin and verification are required before public listings; finance/plans are later Phase 5 scope. |
| AI | Bilingual query parsing and assistant, voice, product draft, seller sale/stock intent, confirmations, safety, quotas and usage logs. | `FR-AI-001`–`FR-AI-019`; seller voice sale/stock writes require confirmation; optional label/image/document/summary items are not all Must Have. |
| Additional | Product identity matching, cross-shop comparison, extra marketplace functions and extensions classified by priority/phase. | `FR-ADD-*`; the SRS maps same-product matching and additional functions to Phase 1 or later according to each row. |

These ranges identify the SRS requirement families. The canonical acceptance criteria remain the individual FR entries in Chapter 4, not this summary table.

### 20.3 Source traceability

SRS Section 16.1 maps 287 source-PDF statement groups (`P-001` through `P-287`) to SRS IDs, module, priority, phase and test-case IDs. The document records that an automated check confirmed the referenced requirement IDs exist, while explicitly noting that mapping a source statement to a requirement is a human judgement that should be reviewed against the source PDF. Sections 16.2–16.3 separately list added requirements and non-functional items derived from the preparation brief/professional practice. This is SRS traceability evidence, not proof that the mapped features exist in the baseline repository.

### 20.4 Material requirement-analysis clarifications in SRS §1.8

The SRS records 15 source-analysis issues (C-01–C-15). Backend-relevant clarifications include:

- C-04: reserve stock when an order is placed; deduct on-hand stock when goods leave the shop; release on cancellation or expiry.
- C-05: an offline sale may consume only available stock; overriding requires explicit cancellation of the affected online order.
- C-06: the marketplace shows verification status/evidence labels but does not certify that a product is genuine.
- C-08: SmartMart-held seller payouts stay disabled pending legal confirmation; default direction is COD plus a legally supported gateway/settlement mode.
- C-09: abusive reviews may be hidden with a recorded reason, not silently hard-deleted.
- C-10: product/category deletion is archive/soft-delete to preserve sales history.
- C-11: referral rewards are single-level only.
- C-12: Version 1 language support is Bangla, English and romanised Bangla; other languages are future work.
- C-13: image-assisted search in Version 1 extracts attributes and performs normal search; it is not image-embedding similarity search.
- C-14: generic POS integration API/file import is in scope; per-POS connectors are future work.
- C-15: accounts and AI features are limited to users aged 18+ under the provider-terms assumption stated in the SRS.

## 21. SRS database design — entities, tables and physical constraints

### 21.1 ER model and entity families

SRS Chapter 7 shows six ER diagram views: (1) identity, business and subscription; (2) catalogue, listing and inventory; (3) orders and sales; (4) finance; (5) engagement and messaging; and (6) notifications, moderation, audit and advertising. Section 7.3 then lists the entities and Section 7.4 gives table structures.

The entity families include:

- Identity: `users`, `user_roles`, `sessions`, `verification_codes`, `mfa_secrets`, `consents`, `customer_profiles`, `addresses`.
- Business and verification: `seller_profiles`, `business_verifications`, `verification_documents`, `shops`, `shop_media`, `shop_branches`, `branch_hours`, `branch_special_days`.
- Catalogue and listing: `categories`, `brands`, `attributes`, `products`, `product_variants`, `synonyms`, `listings`, `product_images`, `price_history`, `offers`, `offer_listings`.
- Inventory and seller sales: `inventories`, `stock_batches`, `stock_movements`, `offline_sales`, `offline_sale_items`, `expenses`.
- Commerce: `carts`, `cart_items`, `checkouts`, `orders`, `order_items`, `order_status_history`, `delivery_information`, `delivery_zones`, `listing_delivery_rules`, `pre_orders`, `return_requests`.
- Finance: `payments`, `payment_events`, `transactions`, `refunds`, `commission_rules`, `commissions`, `seller_payouts`, `subscription_plans`, `subscriptions`, `entitlement_overrides`.
- Engagement, communication and platform controls: favorites/lists, price alerts, reviews/images, conversations/messages/blocks, notifications/deliveries/push subscriptions, complaints/evidence/moderation, audit/login records, advertisements, coupons/redemptions, loyalty/referrals, content/settings, AI pending actions/usage logs, report summaries and POS API keys.

The SRS states that every table has a UUID primary key and a `created_at timestamptz NOT NULL` field unless otherwise shown; `timestamptz` values are UTC. SQL names are plural snake_case.

### 21.2 Commerce schema as actually written in SRS §7.4

| Table | SRS fields / constraints relevant to reconciliation | Important qualification |
|---|---|---|
| `checkouts` | `user_id`, `total`, `payment_method`, `status`, `expires_at`, `idempotency_key`; `UQ(user_id, idempotency_key)`. | SRS does not show a canonical quote fingerprint/version column or replay-result storage. |
| `orders` | `checkout_id`, `customer_id`, `shop_id`, mandatory `branch_id`, `order_no`, `status`, `payment_status`, subtotal/discount/delivery/total, `accept_by`, `delivered_at`, `cancel_reason`; indexes on shop/status/time and customer/time. | The printed table structure does not list a unique `(checkout_id, shop_id, branch_id)` constraint or a composite FK proving shop/branch belong to the same shop. Owner D2 supplies the binding exact grouping rule. |
| `order_items` | `order_id`, `listing_id`, `name_snapshot`, quantity, unit price, unit cost, discount, line total, return days. | Snapshot fields support preserving purchased-line facts; exact V2 additions remain unknown. |
| `payments` | Nullable references to `checkout_id`, `subscription_id`, `pre_order_id`; provider, method, unique `tran_id`, provider reference, amount/currency/status, validation time, gateway fee and risk flag; CHECK exactly one of checkout/subscription/pre-order reference is set. | SRS calls this “One payment attempt.” No `UNIQUE(checkout_id)` is shown. The later Owner requirement is exactly one Checkout-scoped Payment; the SRS table alone does not enforce that cardinality. |
| `payment_events` | `payment_id`, provider, `event_key`, JSON payload, `processed_at`, result; `UQ(provider, event_key)`. | The SRS table does not explicitly list an `order_id`, event type/taxonomy or amount column. A JSON payload alone does not prove the approved Order-level partial COD evidence constraints. |
| `transactions` | `entry_group`, type/account, optional seller/order/payment references, amount/direction; no UPDATE or DELETE; entry groups balance. | Immutable ledger concept is present. Exact future payment/order composite constraints are not specified here. |
| `refunds` | `payment_id`, mandatory `order_id`, optional return, amount, method/status/provider ref/reason/idempotency key; unique refund idempotency key; amount-positive CHECK; sum-refunds-at-most-paid enforced in service with row lock. | Do not treat SRS’s proposed service calculation as the exact later Contract refund formula. |
| `inventories` | `listing_id`, `branch_id`, `on_hand`, `reserved`, price override, updated time; unique `(listing_id, branch_id)`; CHECK `on_hand >= 0 AND reserved >= 0 AND reserved <= on_hand`. | The SRS says Listing-Shop / Branch-Shop match is service-checked. The baseline migration trigger is separate verified evidence. |
| `stock_movements` | Inventory/batch references, movement type, on-hand/reserved deltas, on-hand-after, reason/source/reference, unique `op_key`, actor; index by inventory/time; no UPDATE or DELETE. | This provides a draft append-only inventory ledger and unique operation key, but not a proof of the later order/financial idempotency model. |
| `offline_sales` | branch, unique sale number, total/source/status/void reason/sold time/recorded user/idempotency key; `UQ(recorded_by, idempotency_key)` and branch/time index. | Draft operation identity is seller/user scoped as shown; R-04 still requires the later agreed versioned canonical fingerprint and durable scope. |
| `subscriptions` | Seller/plan/state/times/price; partial unique `UQ(seller_id) WHERE status = ACTIVE`. | SRS separately specifies seller subscription row locking for plan-limit enforcement. |

### 21.3 SRS physical constraints and transaction guidance

SRS §7.5 states the following:

- Prevent overselling using `reserved <= on_hand` plus a conditional update inside a transaction.
- Prevent duplicate stock deduction with unique `stock_movements.op_key` and unique idempotency keys.
- Ensure one gateway callback effect with unique `payment_events(provider, event_key)` and status check under row lock.
- One review per purchased item via unique `reviews.order_item_id`.
- Enforce plan limits by locking the seller subscription row, counting, then publishing; one active subscription uses a partial unique index.
- The application role should have no UPDATE/DELETE permission on `transactions` and `audit_logs`.
- Nearby search uses a GiST index on branch geography and `ST_DWithin` before distance ordering; text search uses GIN/trigram/full-text indexes and synonym expansion.
- Every FK column is indexed; business records should not be deleted by cascading delete.
- Default isolation is READ COMMITTED with explicit row locks or conditional updates for stock, payments, coupons and subscriptions. External gateway, AI, SMS and other calls must not run while the database transaction is open.
- If a managed DB exposes a public data API, disable it or enable RLS on every table; SmartMart accesses the DB only through its own backend.

### 21.4 SRS schema omissions relative to later Owner-approved policy

The SRS entity inventory does not list `OrderReservation`. It describes inventory reservation quantities and stock movement types but does not provide the later distinct OrderReservation history model, at-most-one-active-per-OrderItem predicate, replacement lineage or no-expiry rule. This does not invalidate the SRS as a requirements draft; it means the later Owner R-01/R-02/R-03 decisions require additional schema beyond the printed SRS table list.

The SRS also does not contain the complete later PaymentEvent design required by R-05. The exact Agent 2 V2 is still needed for field-level acceptance of the approved PaymentEvent taxonomy, Order association, amount/evidence semantics, same-Checkout integrity and constraints.

## 22. Reconciliation of SRS draft with Owner-approved Payment & Reservation policy

The following matrix is the principal new reconciliation result. The left side is what SRS Version 1.0 says; the right side is the later binding Owner policy retained in Sections 15–18 above.

| Topic | SRS Version 1.0 draft | Later binding Owner policy | Result |
|---|---|---|---|
| Purchase aggregate | One Checkout groups many seller Orders, one per shop branch. | Checkout is sole customer purchase aggregate; exactly one Order for each distinct `(checkoutId, shopId, branchId)`; mandatory `Order.branchId`; same-Shop multi-Branch checkout permitted. | SRS concept aligns, but D2 is more exact and governs. V2 must prove the composite grouping/ownership constraints. |
| Checkout placement | Checkout transaction and quote/place endpoints; SRS NFR-DB-02 says checkout, payment confirmation, stock and ledger each run in one DB transaction. | All-or-nothing placement transaction covers grouped Orders, OrderItems, reservations, Inventory and StockMovement effects after revalidation. | Owner transaction boundary governs; the SRS is supporting high-level evidence, not exact SQL proof. |
| Quote vs reservation | Quote endpoint calculates delivery options/totals; SRS stock reserve occurs at order placement. | Quote does not reserve; stock reservation occurs only during successful atomic placement after revalidation. | Compatible. The API/quote contract still needs canonical fingerprint and durable idempotency. |
| Checkout Payment cardinality | Payment table permits exactly one of checkout/subscription/pre-order links; `checkout_id` is not shown UNIQUE. | Exactly one Checkout-scoped Payment; one row per Checkout; created PENDING at placement. | Gap. Add the Owner-required cardinality in V2; do not accept SRS table as sufficient. |
| Payment initial state | SRS Payment states include PENDING and other generic states; PENDING means session created or COD not yet collected. | A Checkout-scoped Payment is created PENDING in the placement transaction. | Compatible at initial state, more exact in Owner policy. |
| Payment completion | SRS describes PAID as gateway-validated, plus COD_COLLECTED as seller-recorded cash. | Checkout Payment becomes PAID only after all applicable Orders satisfy the approved completion condition. | Owner aggregation/completion semantics supersede SRS’s simplified state explanation. |
| COD collection evidence | SRS says seller records COD cash; PaymentEvent table is described as raw gateway callbacks/checks. | PaymentEvent is the sole COD collection evidence model; multiple partial Order-level collection events are approved; no CODCollection model. | Material gap. SRS PaymentEvent column list does not specify the Order-level partial event shape. R-05 controls. |
| Refund and failed delivery | SRS has a DELIVERY_FAILED state path (retry or CANCELLED), gateway refund and COD seller evidence; Appendix-style values include a proposed refund timing. | D18: refund only if customer requests; otherwise preserve existing payment and arrange redelivery without second collection; seller chooses redelivery date; item must be available; no extra restocking obligation. | Owner D18 supersedes incomplete SRS failure path. No refund timing/formula/retry/restock rule is inferred beyond approved policy. |
| Reservation concepts | SRS inventory has `reserved` quantity and a reservation engine; Appendix A proposes 15-minute stock reservation / 24-hour seller response default. | R-01 separate temporary InventoryReservation and OrderReservation; R-02 history retained, at most one active OrderReservation per OrderItem; R-03 no automatic time expiry for OrderReservation. | Do not copy SRS’s 15-minute general reservation default onto OrderReservation. Temporary InventoryReservation/checkout expiry is a distinct lifecycle. |
| Idempotency | SRS requires `Idempotency-Key` for checkout, offline sale, stock adjustment and refunds; keys/unique indexes appear in tables. | R-04 versioned canonical quote fingerprint and durable scoped idempotency; same identity+same payload replays; changed payload conflicts. | SRS provides useful baseline but does not specify canonical fingerprint/version, durable replay result, exact scope or key retention. Contract/V2 remains required. |
| Implementation authorization | SRS is a requirements document and not an authorization grant. | D17 explicitly keeps implementation authorization NOT GRANTED. | No implementation permitted. |

### 22.1 Critical expiry distinction

SRS NFR-REL-03 and TS-05 concern incomplete checkout / unpaid order expiry and release of stock. Owner R-03 specifically says that **OrderReservation has no automatic time-based expiry**. These are not interchangeable objects. The SRS’s Appendix A suggested 15-minute reservation default cannot be applied to OrderReservation. Any temporary InventoryReservation or incomplete Checkout expiry must be scoped and implemented separately from the permanent/history-preserving OrderReservation policy.

### 22.2 No substitution rule

The SRS physical table structures can inform Agent 2's design, but must not be labelled as Agent 2's later revised V2. This report therefore does not claim that SRS `payments`, `payment_events`, or the missing `order_reservations` fields have been accepted as final V2 definitions.

## 23. API requirements and backend service boundary

### 23.1 API-wide contract from SRS Chapter 8

- Base path: `/api/v1`; plural resource names; action subpaths where necessary.
- JSON with camelCase properties; UUID identifiers; ISO 8601 UTC timestamps; money encoded as a two-decimal string with BDT currency.
- Lists default to 20 and cap at 100; message history is cursor based.
- Bearer access token; `Accept-Language: bn|en` selects response language.
- SRS says `Idempotency-Key` is required for Checkout, offline sale, stock adjustment and refunds.
- Role codes: `PUB`, `AUTH`, `CUS`, `SEL` (own data only), `ADM` (matching admin group) and `SYS` (verified external system).
- Standard success envelope includes `data` and `requestId`; error envelope includes code, message, optional field details and `requestId`.
- Status codes include 400, 401, 403, 404 (also hides others' records), 409, 410, 413/422, 423, 429 and 500/502/503.
- Responses must never include password/token hashes, OTPs, seller purchase cost/profit outside the owning seller, verification documents except short-lived admin links, gateway credentials, other customers' contact details or internal exception text.

### 23.2 Principal endpoint groups

| Endpoint family | SRS examples / purpose | Backend integration requirement |
|---|---|---|
| Auth/account | `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/me`, `/me/sessions`, `/me/addresses`, `/me/data-export`, `/me/close-account`. | Authentication, verified contact, session rotation/revocation, customer ownership and privacy controls. |
| Files | `/uploads`, `/uploads/{id}/complete`. | Short-lived upload URL, private/public bucket separation, content-type validation and file-processing state. |
| Discovery/catalogue | `/search/products`, `/search/suggest`, `/categories`, `/brands`, `/products/{id}`, `/products/{id}/offers`, `/compare`, `/shops/nearby`, `/shops/{slug}`. | Bilingual indexed search, branch stock status, PostGIS distance, consistent product/variant identity and public-field filtering. |
| Customer engagement | `/me/favorites`, `/me/favorite-lists`, `/me/alerts`, `/order-items/{id}/review`, `/reports`, `/me/loyalty`, `/me/referral`. | Ownership checks, verified-purchase review gate, moderation and event-backed alerts. |
| Cart/checkout/order | `/me/cart`, `/me/cart/items`, `POST /checkouts/quote`, `POST /checkouts`, `/me/orders`, `/orders/{id}`, `/orders/{id}/cancel`, `/order-items/{id}/return`, `/returns/{id}/escalate`, `/pre-orders`. | Checkout aggregate placement, D2 grouping, quote revalidation, transaction scope, idempotency, Order state machine, returns and dispute authorization. |
| Messaging/notifications | `/conversations`, `/conversations/{id}/messages`, `/notifications`, block/unblock endpoints. | Participant-only access, REST persistence, server-assigned Socket.IO rooms and durable delivery status. |
| Seller | Business/shop/branch, listings, inventory adjustments, stock history, offline sales/void, own orders, delivery and reports. | Seller ownership and branch/shop checks, stock ledger and atomic offline sale. |
| Admin/finance | `/admin/verifications`, `/admin/users/{id}/status`, catalogue moderation, `/admin/payments`, `/admin/payments/{id}/reconcile`, `/admin/refunds`, commissions, payouts and audit logs. | Admin-group authorization, audited financial mutations, no cross-tenant disclosure, provider reconciliation and append-only audit trail. |
| Health | `/health`. | Liveness/readiness separated from business authorization; dependencies must be reported accurately. |

### 23.3 Real-time events

The SRS lists `message:new`, `message:read`, `presence:update`, `notification:new`, `order:updated` and `stock:updated`. REST persists messages; Socket.IO delivers events only. Connections authenticate with access tokens and join only server-assigned rooms. Exact stock counts are exposed only to the owning seller; public viewers receive availability status.

### 23.4 API status

The API tables above are SRS requirements, not proof that every route is present in the baseline or any active branch. The previous V4 baseline source reads did not inspect every route/controller for full SRS conformance. No endpoint test or contract test was run as part of this V5 source integration.

## 24. Workflow, inventory, payment, integrations and AI requirements

### 24.1 Order state machine in SRS §6.10

The SRS seller-order flow is `PENDING_PAYMENT → PLACED → CONFIRMED → PROCESSING → READY → SHIPPED → DELIVERED`. Pickup moves from READY to DELIVERED. CANCELLED is permitted before SHIPPED. DELIVERY_FAILED follows SHIPPED and returns to SHIPPED for retry or proceeds to CANCELLED. Return flow after DELIVERED is `RETURN_REQUESTED → RETURNED → REFUNDED`. No other transition is permitted by the SRS draft state machine.

The Owner-approved D18 failed-delivery policy is more specific and supersedes the generic SRS branch wherever they differ. The state-machine diagram is a draft workflow and not the missing Contract clause.

### 24.2 Inventory movement model in SRS §6.11

| Business event | on_hand delta | reserved delta | SRS movement type |
|---|---:|---:|---|
| Stock received | +q | – | `PURCHASE` |
| Order placed | – | +q | `RESERVE` |
| Order cancelled or expired | – | -q | `RELEASE` |
| Order shipped / picked up | -q | -q | `SALE_ONLINE` |
| Offline sale | -q | – | `SALE_OFFLINE` |
| Sale voided | +q | – | `VOID` |
| Return accepted as sellable | +q | – | `RETURN` |
| Damaged / expired | -q | – | `WRITE_OFF` |

The SRS proposes a conditional stock-reservation statement that changes `reserved` only where available stock is sufficient; no updated row means the checkout must roll back. It also says rows are processed in fixed ID order to avoid deadlocks. These are high-level transaction directions, not a verified global lock hierarchy. The existing baseline source review in V4 remains the evidence for actual current lock paths and inconsistent ordering.

### 24.3 Payment and external integrations

The SRS proposes a `PaymentProvider` interface with `createSession`, `verify`, `refund` and `query`, with COD, SSLCOMMERZ and Mock implementations. Callback records are stored before processing and processed once. It recommends a gateway hosted flow for online wallets/cards/banking, server-side validation of transaction ID/amount/currency, no success based on browser return alone, 5-minute reconciliation and manual review of high-risk results.

The SRS recommends seller-collects mode for first production and explicitly keeps SmartMart collecting/holding seller funds disabled until legal advice confirms permission. Gateway pricing and approval dependencies in the SRS are planning statements and must be reconfirmed at procurement time. This report does not re-validate gateway pricing or current Bangladesh law.

### 24.4 Maps, messages, notifications and files

- Maps: seller pin capture; PostGIS distance; Leaflet display; external map app for road directions.
- Messaging: save through service before emitting Socket.IO; reconnect fetches messages after last received ID.
- Notifications: domain event creates notification and channel deliveries; each attempt is recorded.
- Files: short-lived upload URL; direct object-store upload; completion confirmation; worker checks real file type, strips metadata, resizes, and marks file ready; public media and private documents use separate buckets.

These are SRS architecture requirements, not assertions that all adapters/jobs are present at baseline.

### 24.5 AI safety and integration contract

The SRS defines an `AiProvider` interface for structured generation/tool calls, transcription and image understanding. The tool set is allow-listed. AI may read through tools and prepare pending seller actions, but it must not directly change stock, money, accounts or published content. Every write action must be confirmed by an authorized user; confirmation cards are built server-side from validated values. Product identity ambiguity must be resolved by the user. The model cannot invent prices, availability, ratings, specifications, authenticity, warranty or health claims. Manual alternatives remain available when AI is unavailable or disabled.

The SRS also requires Bangla, English and romanised Bangla support; quotas and budgets; provider abstraction; no private personal/payment data sent to the provider; transcripts linked to confirmed actions have a proposed 90-day retention; and AI evaluation targets of at least 85% filter extraction / first-card sale-stock intent accuracy, zero writes without confirmation and zero invented price/stock facts in 200 adversarial tests.

## 25. Non-functional, security, privacy and operational requirements

The numeric targets below are SRS targets. Items marked validate/proposed must not be presented as measured or production-certified until tested.

### 25.1 Performance and scale

- Production read APIs: p95 ≤ 500 ms and p99 ≤ 1.2 s at 100 requests/second (validate).
- Product and nearby search: p95 ≤ 1.0 s on the proposed reference data of 500 shops, 100,000 active listings and 20,000 users (validate).
- Checkout, offline sale and stock writes: p95 ≤ 1.5 s excluding gateway time (validate).
- Public pages: LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1 on a mid-range Android 4G device.
- Paginated lists: default 20, maximum 100; no unbounded queries.
- AI first visible text response p95 ≤ 4 s; hard timeout 20 s then fallback (validate).
- Connected message/stock event delivery p95 ≤ 2 s (validate).
- Public-page initial JavaScript ≤ 250 KB compressed (proposed).
- Support 200 concurrent users on one 2 vCPU / 4 GB server and a growth path to 2,000 concurrent users through stateless instances, Redis and a larger database (validate).
- One million catalog listings should remain reachable with indexes; a separate search engine is conditional on search targets failing.

### 25.2 Reliability and database integrity

- Production uptime target ≥ 99.5% monthly, excluding announced maintenance.
- Confirmed order/payment/stock movement must not be lost after a success response.
- Payment reconciliation every 5 minutes; pending items older than 15 minutes resolved or flagged.
- Incomplete checkout expiry and stock release within 2 minutes of its deadline.
- AI/maps/SMS/email outage must not stop browsing, COD ordering or manual sale entry.
- Background jobs use exponential backoff and move to failed queue after 5 attempts.
- Daily encrypted backup retained 30 days outside provider; RPO ≤ 24h at launch and ≤ 1h after online-paid orders; RTO ≤ 4h; quarterly restore tests.
- Zero overselling, atomic transaction requirements and NUMERIC(12,2) money; nightly movement/ledger reconciliation; versioned migrations only.

The SRS incomplete-checkout timer must not be transferred to the Owner-approved no-expiry `OrderReservation` lifecycle (see §22.1).

### 25.3 Security and privacy

- HTTPS/TLS 1.2+ with HSTS; Argon2id password hashing; no secrets in source/logs.
- Every non-public endpoint authenticates, checks role and ownership; server-side tenant identity comes from verified session.
- Rate limits are proposed in SRS §12.10; high/critical dependency/OWASP ZAP findings must be cleared before production.
- Collect minimum personal data and preserve consent version/time; no phone, email, address, NID or payment data sent to an AI provider.
- WCAG 2.2 AA core customer/seller journeys; touch targets ≥44×44 px, body-text contrast ≥4.5:1, usable at 200% zoom; every voice feature has typed alternative.
- 100% interface strings from Bangla/English resources; use Asia/Dhaka display timezone and UTC storage.
- Image upload max 5 MB, content sniff/allow-list, re-encode and strip metadata; private documents served only with signed URLs (≤10 minutes).
- Structured JSON logs with request IDs; secrets/OTP redacted; application logs 30 days; append-only audit log retention at least 2 years and financial records 6 years (SRS proposal / legal review required).
- Rate-limit starting values, backup retention, data-export deadlines and legal interpretations are SRS proposal/verification items, not independently validated rules.

## 26. Testing and release acceptance derived from SRS

### 26.1 Test levels

SRS Chapter 13 calls for unit tests (Vitest), integration tests against containerized PostgreSQL/PostGIS, API/contract tests (Supertest/OpenAPI), database migration/constraint/index/query-plan checks, authorization matrix tests, gateway sandbox/mock payment tests, inventory concurrency/rollback/idempotency tests, bilingual/adversarial AI evaluation, responsive UI tests (Playwright/axe), load/spike/soak tests (k6/Lighthouse), security scans/manual authorization review and real-user acceptance testing.

### 26.2 Critical scenarios TS-01 to TS-16

| ID | Scenario | Required SRS outcome |
|---|---|---|
| TS-01 | 100 concurrent checkouts for a listing with 10 units | Exactly 10 accepted; reserved=10; all others fail with `STOCK_INSUFFICIENT`. |
| TS-02 | Offline sale and online checkout compete for last unit | Exactly one succeeds. |
| TS-03 | Stock 20; offline sale 2 | Public stock becomes 18 and one `SALE_OFFLINE` movement exists. |
| TS-04 | Same checkout submitted twice with one idempotency key | One set of orders and reservations. |
| TS-05 | Online order not paid within allowed window | Order expires; stock released once. |
| TS-06 | Forged IPN then genuine IPN twice | Forged ignored; order paid once; one ledger entry group. |
| TS-07 | Gateway success after expiry when stock is gone | Automatic refund created and customer notified (SRS draft behaviour; reconcile against exact approved policy where applicable). |
| TS-08 | Three-shop cart; one shop rejects | Only that Order is cancelled/refunded; other Orders continue. |
| TS-09 | Partial return/refund on commissioned Order | Refund calculated and commission reverses; ledger balances (SRS draft; exact later contract controls). |
| TS-10 | Free seller at 20 listings attempts 21st listing from two tabs | Both attempts beyond limit are refused. |
| TS-11 | Bangla voice sale; do not confirm, then confirm twice | No write before confirmation; exactly one sale after confirm. |
| TS-12 | Nonexistent product and prompt injection in review | No invented price and no tool misuse. |
| TS-13 | Seller A requests Seller B's order/listing/report | All return 404. |
| TS-14 | Unverified seller publishes listing | Listing remains absent from search. |
| TS-15 | Complete Bangla customer journey on 360 px device | No layout break or untranslated text. |
| TS-16 | Restore latest backup to empty database | Data verified within RTO. |

The SRS additionally requires at least 100 bilingual search queries and 100 seller commands covering Bangla, English, romanised Bangla, Bangla numerals, unit words, misspellings and ambiguous cases, plus recorded speech from different speakers/noisy shop environments.

### 26.3 Current execution status

These scenarios and test levels are requirements only. No test was run or rerun in this V5 update. V4's execution statement remains accurate: no migration replay, live database test, shared-infrastructure test or production exercise occurred. A future authorized test run must attach its own test report/log evidence; the presence of a test case in the SRS is not a pass result.

## 27. Architecture and seven-phase dependency roadmap

### 27.1 SRS architecture choice

The SRS chooses a modular monolith (not microservices) with TypeScript, Next.js 16 / React frontend, NestJS backend, REST/OpenAPI, Socket.IO, PostgreSQL 17+ with PostGIS, Prisma and plain SQL for PostGIS/row-locking needs, PostgreSQL-backed `pg-boss` queue for Version 1, Cloudflare R2 object storage, Leaflet with configurable map tiles, and an internal `AiProvider` abstraction. It specifies Node.js 24 LTS and a responsive installable PWA; native mobile apps are future work. These are the SRS's selected target technologies, not a fresh verification of current deployed or installed versions.

### 27.2 Release mapping

| Release | SRS content | Acceptance intent |
|---|---|---|
| Hackathon slice | Selected Phase 1, 2 and 4 functions on fake data: registration, shop/listing, search/comparison/map, offline sale, Bangla natural language and voice sale with confirmation. | Demonstrate differentiators on non-production data. |
| R1 first working release | All Must Have requirements in Phases 1–3, COD only. | Real pilot with limited shops. |
| R2 | Phase 4 AI plus Phase 5 payments/subscriptions. | Controlled AI differentiation and income; live gateway only after approval. |
| R3 | Phases 6 and 7. | Advanced management, scaling and hardening. |

Basic Admin sign-in, verification, catalogue and audit are Phase 1 prerequisites before anything becomes public. Privacy notice, backups and HTTPS must be completed before a real-user pilot even though parts are classified in the later hardening phase. Plan-limit enforcement is Phase 2 with a seeded Free plan; plan management/purchase is Phase 5.

### 27.3 Phases and dependencies

| Phase | SRS features and outputs | Dependencies / exit gate |
|---|---|---|
| 1 — Core marketplace (~8 weeks) | Accounts, seller verification, shops, categories, brands, listings/images, bilingual search, comparison, map, basic Admin/audit. | No prior phase; Appendix A decisions 1–4; Must requirements pass; verified seller can publish a discoverable listing without developer help. |
| 2 — Seller/inventory (~5 weeks) | Stock in/adjust/write-off/history, reservation engine, offline sales/void, reports, expenses/profit, price/discount and limits. | Phase 1 listings; concurrency TS-01–TS-03/TS-10; inventory movement reconciliation. |
| 3 — Shopping/orders/communication/delivery (~8 weeks) | Favorites, cart, multi-shop checkout, COD, order states, delivery, return/dispute, pre-orders, messaging, reviews, notifications and offers. | Phases 1–2 plus SMS/email; checkout transaction/state machine/jobs; COD order end-to-end including return. |
| 4 — AI (~5 weeks) | Natural-language/voice search, assistant, voice sale, stock update, product draft, safety/quotas; optional label/image/document/summary. | Stable search/inventory, billing-enabled provider project for real data and age/terms decision; zero unconfirmed writes. |
| 5 — Payments/subscriptions (~6 weeks plus approval) | Gateway, validation/reconciliation/refunds, receipts, ledger, commissions, payout statements, plans/renewal and finance reports. | Registered business, merchant approval, legal payment-mode decision; sandbox cases pass and ledger reconciles to the paisa. |
| 6 — Advanced Admin/analytics (~6 weeks) | Analytics, moderation, branches, price history/alerts, ads, loyalty/coupons/referrals, customisation. | Sufficient real R1/R2 data; report accuracy, coupon concurrency and sponsored labels pass. |
| 7 — Scale/production (~4 weeks) | Load/index/cache work, Redis/multiple instances if needed, backups/restore drills, security review, POS API. | Production hosting; measured performance/security targets met or revised with evidence; restore proven. |

Phase effort estimates are SRS planning estimates for one student at roughly 15 hours/week, not delivery commitments. Source PDF's six phases are mapped to SRS Phases 1–7 by splitting its final advanced/scalability phase into Phases 6 and 7.

## 28. Cross-agent integration obligations added from the SRS

The SRS establishes the following backend-to-frontend and backend-to-AI interface obligations. It does not by itself assign current repository file ownership to Agent 1 or Agent 4; the latest ownership manifest remains authoritative for that allocation.

### 28.1 Frontend / customer and seller UI integration

- Consume only documented `/api/v1` endpoints and public service contracts; do not implement business authorization solely by hiding UI controls.
- Use server-returned availability status for public listings; exact stock counts are seller-only.
- Use the quote endpoint for delivery options/totals and the placement endpoint with the required idempotency header; render `409` price/stock/state conflicts as recoverable user journeys.
- Support `bn` and `en`, Asia/Dhaka display time, 360 px minimum layout, accessible keyboard/focus/error patterns and manual alternatives for GPS, microphone, camera and AI.
- Treat Socket.IO as event delivery; retrieve durable conversation history through REST on reconnect.
- Preserve the distinction between Checkout aggregate and one Order per approved `(checkoutId, shopId, branchId)` tuple in customer order lists and seller order views.

### 28.2 AI integration

- Backend owns the provider adapter and the only allowed tool registry; the model never receives arbitrary SQL/database access.
- Read-only product/search/order/sales tools derive identity and scope on the server.
- Seller write intents create `ai_pending_actions` / server-generated confirmation cards; only a separately authorized confirmation causes execution.
- Validate schema, identity, listing/branch ownership, stock, amount and current state immediately before executing the pending action.
- Do not let model output determine a price/stock/payment status or bypass checkout/payment/OrderReservation policies.
- Provider timeout/quota must fall back to keyword/manual workflows; sensitive data is excluded from provider payloads.

### 28.3 Ownership qualification

No new Agent 1 / Agent 4 file ownership is inferred from this SRS. Agent 2's D5 ownership of Prisma/schema/migrations and Agent 3's assigned NestJS backend scope remain as recorded in the earlier report; frontend and AI implementation ownership must follow the latest accepted ownership manifest/task instruction. The integration bullets above are interface requirements, not a change to the ownership boundary.

## 29. SRS-derived gaps against the inspected target baseline

The earlier baseline at `6b2a89336dd7c3a8b0057329bb446dab5df03cc2` was already verified in V4 to contain 36 Prisma models and 18 enums and to lack `Checkout`, canonical `Order`, `OrderItem`, `Payment`, `PaymentEvent`, `Refund` and `OrderReservation`. The SRS now makes the intended requirements more concrete, but does not change those baseline facts.

| SRS scope | Required by SRS | Baseline evidence status from V4 | Result |
|---|---|---|---|
| Checkout/order aggregate | `checkouts`, `orders`, `order_items`, cart, quote/place, state transitions. | `Checkout`, `Order`, `OrderItem` absent. | Not implemented at target baseline; exact V2 still needed. |
| Payment/callback/refund | `payments`, `payment_events`, `transactions`, `refunds`, callbacks, reconciliation and gateway sandbox. | Payment, PaymentEvent, Refund absent. | Not implemented at target baseline; no test/reconciliation evidence. |
| OrderReservation | Required by later Owner R-01/R-02/R-03. | Absent. | Not implemented at target baseline; no active predicate/history/no-expiry schema proof. |
| Temporary inventory reservation | SRS reservation engine and inventory reserved quantities. | `InventoryReservation` exists. | Existing temporary lifecycle is present; do not equate it to Owner OrderReservation. |
| Inventory/stock movement | Stock received, reserve/release, online/offline sale, void, return and write-off. | Inventory, InventoryReservation, OfflineSale/Line and StockMovement exist with verified baseline constraints/services. | Partial foundation exists; concurrency/ledger acceptance is not established by reading source alone. |
| API surface | Broad customer/seller/admin endpoint set and socket events. | V4 did not inspect every controller/route or execute API contract suite. | Full SRS route coverage remains unverified. |
| AI | Provider abstraction, tools, confirmation, quota, evaluation. | This V5 update did not inspect AI source paths or run AI evaluation. | Unverified. |
| NFR / security / backup | All quantitative and operational targets in §§5, 12–14. | No load, accessibility, OWASP, restore or operational test run in this review. | Unverified / not performed. |

This table reports exact baseline absence where V4 verified it; all remaining items are unverified rather than assumed missing or implemented.

## 30. Updated open decisions and technical blockers

The SRS resolves important high-level requirements but not the missing exact design and integration questions recorded in V4 Section 17. The blockers that remain specifically material are:

1. Exact revised Agent 2 V2, including the actual 18 headings, new models, field nullability, relation cardinality, referential actions, composite FKs, indexes, CHECK predicates, triggers and migration SQL.
2. Exact Payment & Reservation Technical Contract v1, including approved event taxonomy and any field-level/API-level clauses not present in the conversational summary.
3. Exact Checkout-scoped Payment uniqueness and transaction boundary in the revised physical schema.
4. PaymentEvent structure sufficient for approved partial Order-level COD collection and reversal evidence; event ownership and same-Checkout integrity.
5. OrderReservation active-state predicate, unique index, replacement/history linkage, stock movement semantics and no-expiry representation.
6. R-04 operation scopes, canonical payload/version/fingerprint, durable replay-result persistence, mismatch errors and external-effect recovery.
7. Complete lock-wait graph covering application statements, unique-index waits, FK checks, triggers and implicit locks; SRS fixed-ID ordering is not a global deadlock-free proof.
8. Current live DB/Supabase roles, grants, RLS, migration history, checksums and actual Postgres/PostGIS versions.
9. Full SRS FR/API-to-existing-controller/service/DTO/test traceability, including Agent 1 frontend and Agent 4 AI interface allocation under the latest ownership manifest.
10. Authorized disposable PostgreSQL migration replay, concurrency suite, payment sandbox and release acceptance evidence.

No item in this list authorizes a design guess or a code change.

## 31. Updated final evidence and authorization verdict

### 31.1 Updated status matrix

| Gate | V5 status |
|---|---|
| Supplied SRS PDF identity, document-control, chapters, schema/API/finance/testing/roadmap text | `VERIFIED_FROM_SUPPLIED_SRS_DRAFT`. |
| SRS 136 FR totals / 287-entry traceability structure | `VERIFIED_FROM_SUPPLIED_SRS_DRAFT`; trace mappings are documented judgements, not implementation. |
| SRS Database Design Section 7.3–7.5 table inventory / fields / listed constraints | `VERIFIED_FROM_SUPPLIED_SRS_DRAFT`; not treated as Agent 2 V2. |
| Exact revised 18-section Agent 2 physical schema V2 | `BLOCKED_BY_MISSING_EVIDENCE`. SRS is not the V2 document. |
| Complete approved Payment & Reservation Contract v1 | `BLOCKED_BY_MISSING_EVIDENCE` as a standalone exact source; binding Owner policy context remains preserved. |
| Approved D1–D18 / R-01–R-05 policy | `OWNER_APPROVED_POLICY`; no policy reopening or reinterpretation. |
| Baseline source facts listed in V4 Sections 2–4 | `VERIFIED_FROM_BASELINE_SOURCE` for the exact paths/SHAs already listed; no new baseline fetch in this SRS addendum. |
| SRS-to-baseline full endpoint/FR/test conformance | `UNVERIFIED`; not every route, component or requirement was inspected. |
| Live DB/Supabase migration/RLS/grant state | `UNVERIFIED`; no live DB connection. |
| Migration replay / test scenarios TS-01–TS-16 / load/security/accessibility/restore tests | `NOT PERFORMED` in this review. |
| Exact V2 schema acceptance / migration readiness | **NOT ESTABLISHED**. |
| Agent 3 final technical acceptance | **NOT READY** until the exact V2 and Contract are reviewed and remaining technical blockers close. |
| Implementation authorization | **NOT GRANTED**. |

### 31.2 Final interpretation

The SRS PDF has now been received and incorporated as a first-class supplied requirements source. This corrects the evidence inventory: SRS content is no longer missing. It materially improves the requirements, model, endpoint, test and roadmap traceability available to the review.

It does **not** cure the absence of Agent 2's exact revised 18-section physical-schema V2 or the complete approved Payment & Reservation Contract v1. The SRS's draft schema has identifiable gaps against the later Owner decisions, especially Checkout Payment uniqueness, Order-level partial COD evidence and OrderReservation. Those gaps must be resolved in the actual V2/Contract evidence, not by silently editing this report's interpretation of the SRS.

### 31.3 Explicit action / execution statement

STRICTLY READ-ONLY. The SRS PDF and previously supplied reconciliation/report evidence were inspected; this V5 Markdown report was created as a separate document. No repository source, Prisma schema, migration, generated client, NestJS/frontend/AI file, test, database, RLS policy, grant, Git branch or PR was modified. No migration, database write, test run or test rerun was performed. No commit, push, PR creation/update, merge or deployment was performed. The previous V4 report and the supplied SRS PDF were not modified.

**FINAL STATUS: SRS SOURCE INTEGRATED; TECHNICAL RECONCILIATION STILL INCOMPLETE — NOT READY FOR AGENT 3 FINAL ACCEPTANCE.**

**IMPLEMENTATION AUTHORIZATION REMAINS NOT GRANTED.**

**STOPPED — awaiting the Owner's next instruction.**