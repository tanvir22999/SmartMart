-- Durable reservation ledger for FR-SEL-014.
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'RESERVE';
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'RELEASE';

CREATE TYPE "ReservationStatus" AS ENUM (
  'RESERVED',
  'RELEASED',
  'FULFILLED',
  'EXPIRED'
);

CREATE TABLE "InventoryReservation" (
  "id" UUID NOT NULL,
  "inventoryId" UUID NOT NULL,
  "customerId" UUID NOT NULL,
  "reference" UUID NOT NULL,
  "quantity" DECIMAL(12,3) NOT NULL,
  "status" "ReservationStatus" NOT NULL DEFAULT 'RESERVED',
  "expiresAt" TIMESTAMPTZ(6) NOT NULL,
  "releasedAt" TIMESTAMPTZ(6),
  "fulfilledAt" TIMESTAMPTZ(6),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "InventoryReservation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "InventoryReservation_quantity_positive" CHECK ("quantity" > 0),
  CONSTRAINT "InventoryReservation_expiry_after_creation" CHECK ("expiresAt" > "createdAt")
);

CREATE UNIQUE INDEX "InventoryReservation_customerId_reference_key"
  ON "InventoryReservation"("customerId", "reference");
CREATE INDEX "InventoryReservation_inventoryId_status_expiresAt_idx"
  ON "InventoryReservation"("inventoryId", "status", "expiresAt");
CREATE INDEX "InventoryReservation_customerId_createdAt_idx"
  ON "InventoryReservation"("customerId", "createdAt");

ALTER TABLE "InventoryReservation"
  ADD CONSTRAINT "InventoryReservation_inventoryId_fkey"
  FOREIGN KEY ("inventoryId") REFERENCES "Inventory"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InventoryReservation"
  ADD CONSTRAINT "InventoryReservation_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
