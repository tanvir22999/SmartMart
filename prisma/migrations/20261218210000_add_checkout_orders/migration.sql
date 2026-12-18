-- FR-CUS-034: immutable checkout, seller-order and line snapshots.
CREATE TYPE "CheckoutPaymentMethod" AS ENUM ('CASH_ON_DELIVERY', 'ONLINE');
CREATE TYPE "CheckoutPaymentStatus" AS ENUM ('UNPAID', 'PENDING', 'PAID', 'FAILED', 'REFUNDED');
CREATE TYPE "CheckoutStatus" AS ENUM ('PLACED', 'CANCELLED', 'COMPLETED');
CREATE TYPE "SellerOrderStatus" AS ENUM (
  'PLACED', 'CONFIRMED', 'PROCESSING', 'READY_FOR_DELIVERY',
  'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED', 'REFUNDED'
);

CREATE TABLE public."Checkout" (
  "id" UUID NOT NULL,
  "customerId" UUID NOT NULL,
  "idempotencyKey" VARCHAR(80) NOT NULL,
  "addressSnapshot" JSONB NOT NULL,
  "subtotal" DECIMAL(14,2) NOT NULL,
  "deliveryCharge" DECIMAL(14,2) NOT NULL,
  "totalAmount" DECIMAL(14,2) NOT NULL,
  "paymentMethod" "CheckoutPaymentMethod" NOT NULL,
  "paymentStatus" "CheckoutPaymentStatus" NOT NULL DEFAULT 'UNPAID',
  "status" "CheckoutStatus" NOT NULL DEFAULT 'PLACED',
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "Checkout_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Checkout_amounts_nonnegative" CHECK ("subtotal" >= 0 AND "deliveryCharge" >= 0 AND "totalAmount" = "subtotal" + "deliveryCharge"),
  CONSTRAINT "Checkout_customerId_fkey" FOREIGN KEY ("customerId")
    REFERENCES public."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Checkout_customerId_idempotencyKey_key"
  ON public."Checkout"("customerId", "idempotencyKey");
CREATE INDEX "Checkout_customerId_createdAt_idx" ON public."Checkout"("customerId", "createdAt");
CREATE INDEX "Checkout_status_createdAt_idx" ON public."Checkout"("status", "createdAt");

CREATE TABLE public."SellerOrder" (
  "id" UUID NOT NULL,
  "checkoutId" UUID NOT NULL,
  "sellerId" UUID NOT NULL,
  "shopId" UUID NOT NULL,
  "branchId" UUID NOT NULL,
  "deliveryMethod" "DeliveryMethod" NOT NULL,
  "status" "SellerOrderStatus" NOT NULL DEFAULT 'PLACED',
  "itemsSubtotal" DECIMAL(14,2) NOT NULL,
  "deliveryFee" DECIMAL(14,2) NOT NULL,
  "totalAmount" DECIMAL(14,2) NOT NULL,
  "addressSnapshot" JSONB NOT NULL,
  "deliverySnapshot" JSONB NOT NULL,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "SellerOrder_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SellerOrder_amounts_nonnegative" CHECK (
    "itemsSubtotal" >= 0 AND "deliveryFee" >= 0 AND "totalAmount" = "itemsSubtotal" + "deliveryFee"
  ),
  CONSTRAINT "SellerOrder_checkoutId_fkey" FOREIGN KEY ("checkoutId")
    REFERENCES public."Checkout"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SellerOrder_sellerId_fkey" FOREIGN KEY ("sellerId")
    REFERENCES public."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SellerOrder_shopId_fkey" FOREIGN KEY ("shopId")
    REFERENCES public."Shop"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SellerOrder_branchId_fkey" FOREIGN KEY ("branchId")
    REFERENCES public."ShopBranch"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "SellerOrder_checkoutId_idx" ON public."SellerOrder"("checkoutId");
CREATE INDEX "SellerOrder_sellerId_status_createdAt_idx" ON public."SellerOrder"("sellerId", "status", "createdAt");

CREATE TABLE public."OrderItem" (
  "id" UUID NOT NULL,
  "sellerOrderId" UUID NOT NULL,
  "inventoryId" UUID NOT NULL,
  "listingId" UUID NOT NULL,
  "productName" VARCHAR(240) NOT NULL,
  "productNameBn" VARCHAR(240),
  "sku" VARCHAR(80) NOT NULL,
  "variantSnapshot" JSONB NOT NULL,
  "quantity" DECIMAL(12,3) NOT NULL,
  "unitPrice" DECIMAL(12,2) NOT NULL,
  "lineTotal" DECIMAL(14,2) NOT NULL,
  "warranty" VARCHAR(200),
  "returnDays" INTEGER,
  "returnPolicy" VARCHAR(500),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OrderItem_quantity_positive" CHECK ("quantity" > 0),
  CONSTRAINT "OrderItem_amounts_nonnegative" CHECK ("unitPrice" >= 0 AND "lineTotal" >= 0),
  CONSTRAINT "OrderItem_sellerOrderId_fkey" FOREIGN KEY ("sellerOrderId")
    REFERENCES public."SellerOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "OrderItem_inventoryId_fkey" FOREIGN KEY ("inventoryId")
    REFERENCES public."Inventory"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "OrderItem_listingId_fkey" FOREIGN KEY ("listingId")
    REFERENCES public."Listing"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "OrderItem_sellerOrderId_idx" ON public."OrderItem"("sellerOrderId");
CREATE INDEX "OrderItem_inventoryId_idx" ON public."OrderItem"("inventoryId");

ALTER TABLE public."InventoryReservation"
  ADD COLUMN "orderItemId" UUID;
CREATE UNIQUE INDEX "InventoryReservation_orderItemId_key"
  ON public."InventoryReservation"("orderItemId");
ALTER TABLE public."InventoryReservation"
  ADD CONSTRAINT "InventoryReservation_orderItemId_fkey"
  FOREIGN KEY ("orderItemId") REFERENCES public."OrderItem"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- The NestJS API is the only supported data-access layer. Keep all order data
-- inaccessible to Supabase anon/authenticated Data API roles.
ALTER TABLE public."Checkout" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."SellerOrder" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."OrderItem" ENABLE ROW LEVEL SECURITY;
DO $migration$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format(
        'REVOKE ALL PRIVILEGES ON TABLE public."Checkout", public."SellerOrder", public."OrderItem" FROM %I',
        role_name
      );
    END IF;
  END LOOP;
END
$migration$;
