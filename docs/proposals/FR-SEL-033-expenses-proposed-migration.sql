-- PROPOSAL ONLY. This file is deliberately OUTSIDE prisma/migrations and must not be applied
-- to any shared database. It becomes a migration only after explicit Owner approval, under a
-- unique forward-only timestamp later than every migration on main (latest: 20261218203000).
-- Requirement: FR-SEL-033 (Expenses and estimated profit). Owner of the schema: Agent 2.

-- 1. Seller expenses (SRS §7.4 `expenses`: seller_id, branch_id, category, amount, spent_on, note).
CREATE TABLE "SellerExpense" (
  "id" UUID NOT NULL,
  "sellerId" UUID NOT NULL,
  "branchId" UUID,
  "category" VARCHAR(30) NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "spentOn" DATE NOT NULL,
  "note" TEXT,
  "recordedById" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SellerExpense_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SellerExpense_amount_check" CHECK ("amount" > 0),
  CONSTRAINT "SellerExpense_category_check" CHECK (length(btrim("category")) > 0),
  CONSTRAINT "SellerExpense_note_check" CHECK ("note" IS NULL OR length("note") <= 1000),
  CONSTRAINT "SellerExpense_sellerId_fkey" FOREIGN KEY ("sellerId")
    REFERENCES "SellerProfile"("userId") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SellerExpense_branchId_fkey" FOREIGN KEY ("branchId")
    REFERENCES "ShopBranch"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SellerExpense_recordedById_fkey" FOREIGN KEY ("recordedById")
    REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "SellerExpense_sellerId_spentOn_idx" ON "SellerExpense" ("sellerId", "spentOn");
CREATE INDEX "SellerExpense_branchId_spentOn_idx" ON "SellerExpense" ("branchId", "spentOn");

-- Tenant isolation at the database level, following the precedent of inventory_branch_shop_guard:
-- an expense may only reference a branch of a shop owned by the same seller.
CREATE OR REPLACE FUNCTION ensure_expense_branch_belongs_to_seller()
RETURNS trigger AS $$
DECLARE
  branch_seller_id uuid;
BEGIN
  IF NEW."branchId" IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT s."sellerId" INTO branch_seller_id
  FROM "ShopBranch" b JOIN "Shop" s ON s."id" = b."shopId"
  WHERE b."id" = NEW."branchId";
  IF branch_seller_id IS NULL OR branch_seller_id <> NEW."sellerId" THEN
    RAISE EXCEPTION 'Expense branch must belong to a shop of the same seller' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "SellerExpense_branch_seller_guard"
BEFORE INSERT OR UPDATE ON "SellerExpense"
FOR EACH ROW EXECUTE FUNCTION ensure_expense_branch_belongs_to_seller();

-- Defence in depth (D12): no direct Data API access; NestJS is the only writer.
ALTER TABLE public."SellerExpense" ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL PRIVILEGES ON TABLE public."SellerExpense" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL PRIVILEGES ON TABLE public."SellerExpense" FROM authenticated;
  END IF;
END $$;

-- 2. Cost snapshot at sale time (SRS offline_sale_items.unit_cost; FR-SEL-033: "cost is snapshotted
-- at sale time"). Nullable on purpose: lines without a known cost are excluded from profit and
-- counted (SRS alternative workflow). Existing rows are NOT backfilled (see proposal §6).
ALTER TABLE "OfflineSaleLine" ADD COLUMN "unitCost" DECIMAL(12,2);
ALTER TABLE "OfflineSaleLine"
  ADD CONSTRAINT "OfflineSaleLine_unitCost_check" CHECK ("unitCost" IS NULL OR "unitCost" >= 0);
