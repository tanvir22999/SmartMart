-- FR-CUS-033: persistent customer cart. Stock is observed, never reserved here.
CREATE TABLE "Cart" (
  "id" UUID NOT NULL,
  "customerId" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "Cart_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Cart_customerId_key" UNIQUE ("customerId"),
  CONSTRAINT "Cart_customerId_fkey" FOREIGN KEY ("customerId")
    REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "CartItem" (
  "id" UUID NOT NULL,
  "cartId" UUID NOT NULL,
  "inventoryId" UUID NOT NULL,
  "quantity" DECIMAL(12,3) NOT NULL,
  "acceptedUnitPrice" DECIMAL(12,2) NOT NULL,
  "acceptedAvailable" DECIMAL(12,3) NOT NULL,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "CartItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CartItem_quantity_check" CHECK ("quantity" > 0),
  CONSTRAINT "CartItem_acceptedUnitPrice_check" CHECK ("acceptedUnitPrice" >= 0),
  CONSTRAINT "CartItem_acceptedAvailable_check" CHECK ("acceptedAvailable" >= 0),
  CONSTRAINT "CartItem_cartId_inventoryId_key" UNIQUE ("cartId", "inventoryId"),
  CONSTRAINT "CartItem_cartId_fkey" FOREIGN KEY ("cartId")
    REFERENCES "Cart"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "CartItem_inventoryId_fkey" FOREIGN KEY ("inventoryId")
    REFERENCES "Inventory"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "CartItem_cartId_createdAt_idx" ON "CartItem"("cartId", "createdAt");

-- Keep both new public tables inaccessible to Supabase Data API client roles.
ALTER TABLE public."Cart" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."CartItem" ENABLE ROW LEVEL SECURITY;
DO $migration$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL PRIVILEGES ON TABLE public."Cart", public."CartItem" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL PRIVILEGES ON TABLE public."Cart", public."CartItem" FROM authenticated;
  END IF;
END
$migration$;
