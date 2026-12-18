-- FR-SEL-028: per-branch delivery methods, priced areas, ETA and product exceptions.
CREATE TYPE "DeliveryMethod" AS ENUM (
  'HOME_DELIVERY',
  'PICKUP',
  'LOCAL_DELIVERY',
  'COURIER'
);

CREATE TABLE "BranchDeliverySettings" (
  "branchId" UUID NOT NULL,
  "methods" "DeliveryMethod"[] NOT NULL DEFAULT ARRAY[]::"DeliveryMethod"[],
  "defaultFreeDeliveryThreshold" DECIMAL(12,2),
  "estimatedMinMinutes" INTEGER,
  "estimatedMaxMinutes" INTEGER,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "BranchDeliverySettings_pkey" PRIMARY KEY ("branchId"),
  CONSTRAINT "BranchDeliverySettings_branchId_fkey"
    FOREIGN KEY ("branchId") REFERENCES "ShopBranch"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "BranchDeliverySettings_threshold_check"
    CHECK ("defaultFreeDeliveryThreshold" IS NULL OR "defaultFreeDeliveryThreshold" >= 0),
  CONSTRAINT "BranchDeliverySettings_eta_check"
    CHECK (
      ("estimatedMinMinutes" IS NULL AND "estimatedMaxMinutes" IS NULL)
      OR (
        "estimatedMinMinutes" IS NOT NULL
        AND "estimatedMaxMinutes" IS NOT NULL
        AND "estimatedMinMinutes" BETWEEN 1 AND 10080
        AND "estimatedMaxMinutes" BETWEEN "estimatedMinMinutes" AND 10080
      )
    )
);

CREATE TABLE "DeliveryZone" (
  "id" UUID NOT NULL,
  "branchId" UUID NOT NULL,
  "method" "DeliveryMethod" NOT NULL,
  "district" VARCHAR(60) NOT NULL,
  "area" VARCHAR(80) NOT NULL,
  "deliveryFee" DECIMAL(12,2) NOT NULL,
  "freeDeliveryThreshold" DECIMAL(12,2),
  "estimatedMinMinutes" INTEGER,
  "estimatedMaxMinutes" INTEGER,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "DeliveryZone_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DeliveryZone_branchId_fkey"
    FOREIGN KEY ("branchId") REFERENCES "BranchDeliverySettings"("branchId")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "DeliveryZone_no_pickup_zone_check" CHECK ("method" <> 'PICKUP'),
  CONSTRAINT "DeliveryZone_fee_check" CHECK ("deliveryFee" >= 0),
  CONSTRAINT "DeliveryZone_threshold_check"
    CHECK ("freeDeliveryThreshold" IS NULL OR "freeDeliveryThreshold" >= 0),
  CONSTRAINT "DeliveryZone_eta_check"
    CHECK (
      ("estimatedMinMinutes" IS NULL AND "estimatedMaxMinutes" IS NULL)
      OR (
        "estimatedMinMinutes" IS NOT NULL
        AND "estimatedMaxMinutes" IS NOT NULL
        AND "estimatedMinMinutes" BETWEEN 1 AND 10080
        AND "estimatedMaxMinutes" BETWEEN "estimatedMinMinutes" AND 10080
      )
    ),
  CONSTRAINT "DeliveryZone_district_nonempty_check" CHECK (length(btrim("district")) > 0),
  CONSTRAINT "DeliveryZone_area_nonempty_check" CHECK (length(btrim("area")) > 0)
);

CREATE TABLE "InventoryDeliveryException" (
  "inventoryId" UUID NOT NULL,
  "blockedMethods" "DeliveryMethod"[] NOT NULL DEFAULT ARRAY[]::"DeliveryMethod"[],
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "InventoryDeliveryException_pkey" PRIMARY KEY ("inventoryId"),
  CONSTRAINT "InventoryDeliveryException_inventoryId_fkey"
    FOREIGN KEY ("inventoryId") REFERENCES "Inventory"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "DeliveryZone_branchId_method_district_area_key"
  ON "DeliveryZone"("branchId", "method", "district", "area");
CREATE INDEX "DeliveryZone_branchId_isActive_method_idx"
  ON "DeliveryZone"("branchId", "isActive", "method");

-- All branch delivery configuration is private API-managed data.
ALTER TABLE public."BranchDeliverySettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."DeliveryZone" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."InventoryDeliveryException" ENABLE ROW LEVEL SECURITY;

DO $migration$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format(
        'REVOKE ALL PRIVILEGES ON TABLE public."BranchDeliverySettings", public."DeliveryZone", public."InventoryDeliveryException" FROM %I',
        role_name
      );
    END IF;
  END LOOP;
END
$migration$;
