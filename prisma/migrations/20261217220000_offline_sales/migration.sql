-- FR-SEL-015: immutable offline sale records and shared inventory deduction.
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'SALE_OFFLINE';

CREATE TYPE "OfflineSaleStatus" AS ENUM ('COMPLETED', 'VOIDED');

CREATE TABLE "OfflineSale" (
  "id" UUID NOT NULL,
  "sellerId" UUID NOT NULL,
  "branchId" UUID NOT NULL,
  "reference" UUID NOT NULL,
  "status" "OfflineSaleStatus" NOT NULL DEFAULT 'COMPLETED',
  "totalAmount" DECIMAL(14,2) NOT NULL,
  "soldAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OfflineSale_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OfflineSale_totalAmount_nonnegative" CHECK ("totalAmount" >= 0)
);

CREATE TABLE "OfflineSaleLine" (
  "id" UUID NOT NULL,
  "saleId" UUID NOT NULL,
  "inventoryId" UUID NOT NULL,
  "productName" VARCHAR(240) NOT NULL,
  "sku" VARCHAR(80) NOT NULL,
  "quantity" DECIMAL(12,3) NOT NULL,
  "unitPrice" DECIMAL(12,2) NOT NULL,
  "requestedUnitPrice" DECIMAL(12,2),
  "lineTotal" DECIMAL(14,2) NOT NULL,
  CONSTRAINT "OfflineSaleLine_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OfflineSaleLine_quantity_positive" CHECK ("quantity" > 0),
  CONSTRAINT "OfflineSaleLine_unitPrice_nonnegative" CHECK ("unitPrice" >= 0),
  CONSTRAINT "OfflineSaleLine_total_nonnegative" CHECK ("lineTotal" >= 0)
);

CREATE UNIQUE INDEX "OfflineSale_sellerId_reference_key" ON "OfflineSale"("sellerId","reference");
CREATE INDEX "OfflineSale_sellerId_soldAt_idx" ON "OfflineSale"("sellerId","soldAt");
CREATE INDEX "OfflineSale_branchId_soldAt_idx" ON "OfflineSale"("branchId","soldAt");
CREATE INDEX "OfflineSaleLine_saleId_idx" ON "OfflineSaleLine"("saleId");
CREATE INDEX "OfflineSaleLine_inventoryId_idx" ON "OfflineSaleLine"("inventoryId");

ALTER TABLE "OfflineSale"
  ADD CONSTRAINT "OfflineSale_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OfflineSale"
  ADD CONSTRAINT "OfflineSale_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "ShopBranch"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OfflineSaleLine"
  ADD CONSTRAINT "OfflineSaleLine_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "OfflineSale"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OfflineSaleLine"
  ADD CONSTRAINT "OfflineSaleLine_inventoryId_fkey" FOREIGN KEY ("inventoryId") REFERENCES "Inventory"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
