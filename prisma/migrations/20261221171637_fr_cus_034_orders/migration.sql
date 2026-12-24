-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED');
CREATE TYPE "PaymentMethod" AS ENUM ('COD', 'ONLINE');
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED');

-- CreateTable
CREATE TABLE public."Order" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "customerId" UUID NOT NULL,
    "idempotencyKey" VARCHAR(128) NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'COD',
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "subtotal" DECIMAL(12,2) NOT NULL,
    "deliveryCharge" DECIMAL(12,2) NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,
    "addressId" UUID,
    "recipientName" VARCHAR(120) NOT NULL,
    "recipientPhone" VARCHAR(14) NOT NULL,
    "deliveryDistrict" VARCHAR(60) NOT NULL,
    "deliveryArea" VARCHAR(80) NOT NULL,
    "deliveryLine" VARCHAR(250) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE public."SubOrder" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "orderId" UUID NOT NULL,
    "shopId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "deliveryMethod" "DeliveryMethod" NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "deliveryCharge" DECIMAL(12,2) NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,
    "estimatedMinMinutes" INTEGER,
    "estimatedMaxMinutes" INTEGER,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "SubOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE public."OrderItem" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "subOrderId" UUID NOT NULL,
    "inventoryId" UUID NOT NULL,
    "listingId" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "lineSubtotal" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Order_customerId_createdAt_idx" ON public."Order"("customerId", "createdAt");
CREATE UNIQUE INDEX "Order_customerId_idempotencyKey_key" ON public."Order"("customerId", "idempotencyKey");
CREATE INDEX "SubOrder_orderId_idx" ON public."SubOrder"("orderId");
CREATE INDEX "SubOrder_shopId_branchId_idx" ON public."SubOrder"("shopId", "branchId");
CREATE INDEX "OrderItem_subOrderId_idx" ON public."OrderItem"("subOrderId");
CREATE INDEX "OrderItem_inventoryId_idx" ON public."OrderItem"("inventoryId");

-- AddForeignKey
ALTER TABLE public."SubOrder" ADD CONSTRAINT "SubOrder_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES public."Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE public."OrderItem" ADD CONSTRAINT "OrderItem_subOrderId_fkey" FOREIGN KEY ("subOrderId") REFERENCES public."SubOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Row-Level Security
ALTER TABLE public."Order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."SubOrder" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."OrderItem" ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public."Order", public."SubOrder", public."OrderItem" FROM PUBLIC;

DO $$
DECLARE
    role_name text;
BEGIN
    FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
    LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
            EXECUTE format(
                'REVOKE ALL PRIVILEGES ON TABLE public."Order", public."SubOrder", public."OrderItem" FROM %I',
                role_name
            );
        END IF;
    END LOOP;
END $$;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'auth' AND p.proname = 'uid') THEN
        DROP POLICY IF EXISTS "Order_customer_select" ON public."Order";
        CREATE POLICY "Order_customer_select" ON public."Order"
            FOR SELECT TO authenticated
            USING ("customerId"::text = auth.uid()::text);

        DROP POLICY IF EXISTS "SubOrder_order_owner_select" ON public."SubOrder";
        CREATE POLICY "SubOrder_order_owner_select" ON public."SubOrder"
            FOR SELECT TO authenticated
            USING (
                EXISTS (
                    SELECT 1 FROM public."Order" o
                    WHERE o."id" = "SubOrder"."orderId"
                      AND o."customerId"::text = auth.uid()::text
                )
            );

        DROP POLICY IF EXISTS "OrderItem_order_owner_select" ON public."OrderItem";
        CREATE POLICY "OrderItem_order_owner_select" ON public."OrderItem"
            FOR SELECT TO authenticated
            USING (
                EXISTS (
                    SELECT 1 FROM public."SubOrder" s
                    JOIN public."Order" o ON o."id" = s."orderId"
                    WHERE s."id" = "OrderItem"."subOrderId"
                      AND o."customerId"::text = auth.uid()::text
                )
            );
    END IF;
END $$;

