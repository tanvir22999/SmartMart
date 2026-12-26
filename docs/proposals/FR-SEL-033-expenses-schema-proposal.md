# FR-SEL-033 — Expenses and estimated profit: schema and migration PROPOSAL

**Status:** PROPOSED_TECHNICAL_DESIGN. Not approved. **No migration exists, none has been applied to any shared database.**
**Author role:** Agent 2 (database). **Baseline:** `main` `6b2a893`; latest migration on main `20261218203000_add_seller_delivery_settings`.
**Companion file:** `FR-SEL-033-expenses-proposed-migration.sql` (kept outside `prisma/migrations` on purpose).
**Evidence labels:** VERIFIED_FROM_SRS, VERIFIED_FROM_MAIN, VERIFIED_FROM_TEST (disposable local PostgreSQL only), PROPOSED, UNRESOLVED.

## 1. SRS mapping (VERIFIED_FROM_SRS)
| Item | SRS text |
|---|---|
| FR-SEL-033 (Must Have, Phase 2) | Estimated profit = selling revenue − product cost − applicable expenses, distinct from gross sales and received payments. Workflow: add expense with category and date, then view profit. |
| Alternative workflow | Cost missing for some items: exclude from profit and show how many sales lack cost. |
| Business rules | Gross sales, revenue (after discounts and refunds), profit and received payments are separate figures; **cost is snapshotted at sale time**. |
| Acceptance | Seeded data gives exactly the expected four figures. |
| Data model §7.4 `expenses` | `seller_id` NOT NULL FK seller_profiles; `branch_id` FK shop_branches (nullable); `category` varchar(30) NOT NULL; `amount` numeric(12,2) NOT NULL; `spent_on` date NOT NULL; `note` text. |
| §7.4 `offline_sale_items` | has `unit_cost numeric(12,2)` (nullable). |
| API | `POST /seller/expenses` (category, amount, date; 201; 400), `GET /seller/expenses` (from, to; 200; 401), `GET /seller/reports/{type}` (sales, profit, best sellers). |
| NFR-DB-03 | Money is `NUMERIC(12,2)`. |

## 2. What exists today (VERIFIED_FROM_MAIN)
- No expense table or model. `Listing.purchaseCost Decimal(12,2)?` exists and is set by `listings.service.ts`.
- `OfflineSaleLine` (`prisma/schema.prisma`) has `unitPrice`, `requestedUnitPrice`, `lineTotal` but **no cost snapshot**. A profit figure therefore cannot be computed honestly today.
- `offline-sales.service.ts` creates lines (`lines: { … }` at ~line 132) and must be changed by Agent 3 to snapshot `Listing.purchaseCost` into the new column.
- Tenant precedent: trigger `inventory_branch_shop_guard` (`20261217140000`); RLS pattern in `20261218200000_add_customer_cart`; `AuditLog` is the audit sink.
- **Online order lines do not exist** (Checkout/Order blocked, D17 and missing V2/Contract v1). Profit can only cover offline sales until the canonical `OrderItem` exists. The proposal does not touch order tables.

## 3. Proposed Prisma changes (PROPOSED)
```prisma
model SellerExpense {
  id           String    @id @default(uuid()) @db.Uuid
  sellerId     String    @db.Uuid
  branchId     String?   @db.Uuid          // null = shop-wide expense
  category     String    @db.VarChar(30)
  amount       Decimal   @db.Decimal(12, 2)
  spentOn      DateTime  @db.Date          // Asia/Dhaka calendar date chosen by the seller
  note         String?
  recordedById String    @db.Uuid
  createdAt    DateTime  @default(now()) @db.Timestamptz(6)

  seller     SellerProfile @relation(fields: [sellerId], references: [userId], onDelete: Restrict)
  branch     ShopBranch?   @relation(fields: [branchId], references: [id], onDelete: Restrict)
  recordedBy User          @relation(fields: [recordedById], references: [id], onDelete: Restrict)

  @@index([sellerId, spentOn])
  @@index([branchId, spentOn])
}
// OfflineSaleLine: add  unitCost Decimal? @db.Decimal(12, 2)
// Back-relations: SellerProfile.expenses, ShopBranch.expenses, User.recordedExpenses
```
The model name `SellerExpense` follows the repository's PascalCase convention with no `@@map` (VERIFIED_FROM_MAIN). The SRS table name `expenses` is not mapped; **UNRESOLVED:** whether the Owner wants a mapped name (D1 introduces mapped names for `orders`/`order_items` only).

## 4. Proposed migration SQL (PROPOSED; tested on a disposable database)
See `FR-SEL-033-expenses-proposed-migration.sql`. Forward-only. Timestamp is **not chosen**: it must be unique and later than `20261218203000` and later than any migration that lands first. Other open migration timestamps: `20261218183000` (#31, out of order), `20261218210000` (#35 and #36, colliding).

## 5. Constraints, indexes and tenant isolation
| Rule | Mechanism | Tested (disposable DB) |
|---|---|---|
| Amount > 0, fits NUMERIC(12,2) | CHECK, column type | zero, negative and 10^10 rejected |
| Category not blank | CHECK `length(btrim(category)) > 0` | blank rejected |
| Note ≤ 1000 chars | CHECK | not exercised |
| Expense belongs to a seller | FK `sellerId` → `SellerProfile.userId` RESTRICT | non-seller user rejected |
| Branch belongs to the same seller | trigger `ensure_expense_branch_belongs_to_seller` (insert and update), pattern of `inventory_branch_shop_guard` | foreign branch rejected on insert and update; own branch and NULL accepted |
| History not lost | RESTRICT on branch and seller | deleting a branch with expenses refused |
| Cost never negative | CHECK on `OfflineSaleLine.unitCost` | −1 rejected; NULL and 6.50 accepted |
| No Data API access | RLS enabled; revoke from `anon`, `authenticated` when roles exist | RLS flag verified |

Application-level isolation (Agent 3): every read and write is scoped by the verified seller id from the session; cross-seller access returns 404.

## 6. Impact on existing models and data
- `OfflineSaleLine` gains a nullable column; **existing rows get NULL** and are reported as "lacking cost". **I do not propose backfilling from today's `Listing.purchaseCost`:** that would present a current cost as a historical snapshot and falsify the figure. **UNRESOLVED (Owner):** accept NULL for history, or approve a one-off backfill with an explicit label.
- Existing tests that build `OfflineSaleLine` objects keep working because the column is nullable. Generated Prisma Client changes (never hand-edited).
- No change to Inventory, StockMovement, Listing, or any checkout-related model.

## 7. Audit requirements (Agent 3 behaviour; PROPOSED)
`AuditLog` rows for expense create (and update/delete if allowed) with `entityType = 'SellerExpense'`, `before`/`after`, actor and IP. `AuditLog.action` is `VarChar(40)`, so names such as `EXPENSE_CREATE` fit.

## 8. Rollback and testing strategy
- **Rollback:** forward-only. If the migration must be undone, a *new* migration drops the trigger, function, table and column. The inverse script was dry-run in a transaction on a disposable database and succeeded. Data in `SellerExpense` and `unitCost` would be lost by that inverse, so it is only acceptable before real data exists.
- **Before approval:** replay all migrations plus the proposed SQL on a disposable PostgreSQL (CI uses its own); run the constraint tests above as a committed SQL/e2e test; `prisma validate`; compare `schema.prisma` to the migrated schema (drift capture in CI).
- **After approval:** API e2e: create/list expenses, tenant isolation, boundary dates in Asia/Dhaka; a seeded report test that must produce the four figures exactly.

## 9. API and application dependencies (Agent 3, then Agent 4)
`POST/GET /seller/expenses`; extend offline sale creation to snapshot `unitCost`; profit report under `GET /seller/reports/profit` (or the existing reports module) returning gross sales, revenue (after discounts and refunds), estimated profit, and received payments as four separate decimal strings plus a count of sales lacking cost. Agent 4: expense form and profit view (Bangla and English). Seller dashboard (#38) already reads offline sales and would need to stay consistent.

## 10. Unresolved decisions for the Owner (nothing assumed)
1. **Expense categories:** free text (SRS `varchar(30)`) or a fixed list. The SRS does not define the list.
2. **Edit and delete policy:** may a seller change or remove an expense? (Append-only versus soft delete versus hard delete; affects audit and the schema.)
3. **"Applicable expenses":** SRS does not define which expenses count toward a period's profit (by `spentOn` within the period? by branch?). The proposal assumes by `spentOn` date and optional branch filter, **pending approval**.
4. **Four figures definition:** "revenue after discounts and refunds" and "received payments" depend on refund and payment models that are blocked (D10, D18, missing V2/Contract v1). Offline-only figures are possible now; online figures are not.
5. **Backfill** of historical cost (section 6).
6. **Mapped table name** (section 3).
7. **Plan gating:** whether profit reports are plan-limited ("advanced analytics depend on plan", FR-SEL-032).
8. Migration timestamp and the order relative to #31/#35/#36.

## 11. Ownership and next step
Agent 2 owns schema and migration after approval; Agent 3 owns the service and API; Agent 4 owns the UI. **Nothing proceeds without explicit Owner approval of this proposal and of a migration.**


---

## 12. Owner coordination update — 2026-12-21 (Issue #45)

This section records the Owner's provisional technical direction. It does not approve the schema, SQL, API, UI, migration, or business policy.

| Topic | Current proposal treatment | Classification |
|---|---|---|
| Expense category | Keep trimmed free text, maximum 30 characters; do not introduce an enum or controlled vocabulary without an authoritative SRS/Owner definition. | PROVISIONAL RECOMMENDATION |
| Expense mutation | Limit any eventual first release to create + read. Edit/delete remain disabled pending a separate correction/void policy decision. Preserve immutable audit evidence. | PROVISIONAL RECOMMENDATION |
| Reporting period | Filter expenses by `spentOn` in the selected period. Keep shop-wide (`branchId IS NULL`) expenses distinct from branch-specific expenses; do not silently allocate shop-wide expenses to a branch. | PROVISIONAL RECOMMENDATION |
| Report figures | Do not claim all four SRS figures are implemented. Until refund/payment models are approved and available, report only explicitly labelled offline-sale figures; refund-adjusted revenue and received-payment figures must be labelled partial/unavailable. Never fabricate online figures. | PROVISIONAL RECOMMENDATION |
| Historical cost | Do not backfill historical `unitCost` from current `Listing.purchaseCost`. Preserve NULL and expose missing-cost counts. | PROVISIONAL RECOMMENDATION |
| Physical table name | Retain proposed Prisma model name `SellerExpense`; leave whether to map to physical `expenses` unresolved until the accepted physical naming convention is verified. | UNRESOLVED |
| Plan gating | Do not add plan gating until an authoritative subscription entitlement model/contract exists. Treat entitlement integration as a later dependency. | PROVISIONAL RECOMMENDATION |
| Migration timestamp | Do not select one until PR #31 and Checkout migration lineage (#35/#36) are resolved. Any eventual timestamp must be unique and later than the final main migration head. | DEFERRED |

### Approval boundary

The recommendations above are not an Owner approval of the proposal or an authorization to implement. Proposed SQL remains in `docs/proposals/`, outside `prisma/migrations/`. No Prisma schema, migration, API, UI, or shared database changes are authorized by this update.

The eight-topic decision register is maintained in `FR-SEL-033-decision-register.md`.