-- FR-CUS-034: immutable multi-branch order snapshots and COD order records.
ALTER TABLE public."BranchDeliverySettings"
  ADD COLUMN "cashOnDeliveryEnabled" BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TYPE "CustomerOrderStatus" AS ENUM (
  'PLACED', 'CONFIRMED', 'PROCESSING', 'READY_FOR_DELIVERY',
  'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'
);
CREATE TYPE "SellerOrderStatus" AS ENUM (
  'PLACED', 'ACCEPTED', 'REJECTED', 'PROCESSING',
  'READY_FOR_DELIVERY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'
);
CREATE TYPE "OrderPaymentMethod" AS ENUM ('COD');
CREATE TYPE "OrderPaymentStatus" AS ENUM ('UNPAID', 'PAID', 'REFUNDED');

CREATE TABLE "CustomerOrder" (
  "id" UUID NOT NULL,
  "customerId" UUID NOT NULL,
  "idempotencyKey" UUID NOT NULL,
  "status" "CustomerOrderStatus" NOT NULL DEFAULT 'PLACED',
  "paymentMethod" "OrderPaymentMethod" NOT NULL DEFAULT 'COD',
  "paymentStatus" "OrderPaymentStatus" NOT NULL DEFAULT 'UNPAID',
  "subtotal" DECIMAL(12,2) NOT NULL,
  "deliveryFee" DECIMAL(12,2) NOT NULL,
  "grandTotal" DECIMAL(12,2) NOT NULL,
  "addressSnapshot" JSONB,
  "requestHash" VARCHAR(64) NOT NULL,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "CustomerOrder_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CustomerOrder_amounts_nonnegative" CHECK ("subtotal" >= 0 AND "deliveryFee" >= 0 AND "grandTotal" >= 0),
  CONSTRAINT "CustomerOrder_total_matches" CHECK ("grandTotal" = "subtotal" + "deliveryFee")
);
CREATE UNIQUE INDEX "CustomerOrder_customerId_idempotencyKey_key"
  ON "CustomerOrder"("customerId", "idempotencyKey");
CREATE INDEX "CustomerOrder_customerId_createdAt_idx"
  ON "CustomerOrder"("customerId", "createdAt");
CREATE INDEX "CustomerOrder_status_createdAt_idx"
  ON "CustomerOrder"("status", "createdAt");
ALTER TABLE "CustomerOrder" ADD CONSTRAINT "CustomerOrder_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "SellerOrder" (
  "id" UUID NOT NULL,
  "orderId" UUID NOT NULL,
  "sellerId" UUID NOT NULL,
  "shopId" UUID NOT NULL,
  "branchId" UUID,
  "deliverySnapshot" JSONB NOT NULL,
  "status" "SellerOrderStatus" NOT NULL DEFAULT 'PLACED',
  "deliveryMethod" "DeliveryMethod" NOT NULL,
  "paymentStatus" "OrderPaymentStatus" NOT NULL DEFAULT 'UNPAID',
  "codCollectedAt" TIMESTAMPTZ(6),
  "codCollectedById" UUID,
  "subtotal" DECIMAL(12,2) NOT NULL,
  "deliveryFee" DECIMAL(12,2) NOT NULL,
  "total" DECIMAL(12,2) NOT NULL,
  "recipientSnapshot" VARCHAR(120),
  "phoneSnapshot" VARCHAR(14),
  "districtSnapshot" VARCHAR(60),
  "areaSnapshot" VARCHAR(80),
  "addressLineSnapshot" VARCHAR(250),
  "addressLatSnapshot" DECIMAL(9,6),
  "addressLngSnapshot" DECIMAL(9,6),
  "estimatedMinMinutes" INTEGER,
  "estimatedMaxMinutes" INTEGER,
  "cancelledAt" TIMESTAMPTZ(6),
  "cancelledById" UUID,
  "cancelReason" VARCHAR(500),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "SellerOrder_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SellerOrder_amounts_nonnegative" CHECK ("subtotal" >= 0 AND "deliveryFee" >= 0 AND "total" >= 0),
  CONSTRAINT "SellerOrder_total_matches" CHECK ("total" = "subtotal" + "deliveryFee"),
  CONSTRAINT "SellerOrder_estimate_valid" CHECK (
    ("estimatedMinMinutes" IS NULL AND "estimatedMaxMinutes" IS NULL) OR
    ("estimatedMinMinutes" > 0 AND "estimatedMaxMinutes" >= "estimatedMinMinutes")
  ),
  CONSTRAINT "SellerOrder_address_coordinates_pair" CHECK (
    ("addressLatSnapshot" IS NULL AND "addressLngSnapshot" IS NULL) OR
    ("addressLatSnapshot" BETWEEN -90 AND 90 AND "addressLngSnapshot" BETWEEN -180 AND 180)
  )
);
CREATE UNIQUE INDEX "SellerOrder_orderId_shopId_key" ON "SellerOrder"("orderId", "shopId");
CREATE INDEX "SellerOrder_sellerId_status_createdAt_idx" ON "SellerOrder"("sellerId", "status", "createdAt");
CREATE INDEX "SellerOrder_branchId_createdAt_idx" ON "SellerOrder"("branchId", "createdAt");
ALTER TABLE "SellerOrder" ADD CONSTRAINT "SellerOrder_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "CustomerOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SellerOrder" ADD CONSTRAINT "SellerOrder_sellerId_fkey"
  FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SellerOrder" ADD CONSTRAINT "SellerOrder_shopId_fkey"
  FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SellerOrder" ADD CONSTRAINT "SellerOrder_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "ShopBranch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "OrderItem" (
  "id" UUID NOT NULL,
  "sellerOrderId" UUID NOT NULL,
  "inventoryId" UUID NOT NULL,
  "listingIdSnapshot" UUID NOT NULL,
  "productNameSnapshot" VARCHAR(240) NOT NULL,
  "listingTitleSnapshot" VARCHAR(200) NOT NULL,
  "skuSnapshot" VARCHAR(40) NOT NULL,
  "productNameBnSnapshot" VARCHAR(240),
  "variantSnapshot" JSONB NOT NULL,
  "warrantySnapshot" VARCHAR(200),
  "returnDaysSnapshot" INTEGER,
  "returnPolicySnapshot" VARCHAR(500),
  "unitPrice" DECIMAL(12,2) NOT NULL,
  "quantity" DECIMAL(12,3) NOT NULL,
  "lineTotal" DECIMAL(12,2) NOT NULL,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OrderItem_amounts_positive" CHECK ("unitPrice" >= 0 AND "quantity" > 0 AND "lineTotal" >= 0),
  CONSTRAINT "OrderItem_total_matches" CHECK ("lineTotal" = round("unitPrice" * "quantity", 2))
);
CREATE INDEX "OrderItem_sellerOrderId_createdAt_idx" ON "OrderItem"("sellerOrderId", "createdAt");
CREATE INDEX "OrderItem_inventoryId_idx" ON "OrderItem"("inventoryId");
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_sellerOrderId_fkey"
  FOREIGN KEY ("sellerOrderId") REFERENCES "SellerOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_inventoryId_fkey"
  FOREIGN KEY ("inventoryId") REFERENCES "Inventory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_listingIdSnapshot_fkey"
  FOREIGN KEY ("listingIdSnapshot") REFERENCES "Listing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "InventoryReservation" ADD COLUMN "orderItemId" UUID;
CREATE UNIQUE INDEX "InventoryReservation_orderItemId_key" ON "InventoryReservation"("orderItemId");
ALTER TABLE "InventoryReservation" ADD CONSTRAINT "InventoryReservation_orderItemId_fkey"
  FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE public."CustomerOrder" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."SellerOrder" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."OrderItem" ENABLE ROW LEVEL SECURITY;
DO $migration$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL PRIVILEGES ON TABLE public."CustomerOrder", public."SellerOrder", public."OrderItem" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL PRIVILEGES ON TABLE public."CustomerOrder", public."SellerOrder", public."OrderItem" FROM authenticated;
  END IF;
END
$migration$;
