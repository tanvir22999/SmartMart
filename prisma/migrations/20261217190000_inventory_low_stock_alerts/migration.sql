ALTER TABLE "Inventory"
  ADD COLUMN "lowStockThreshold" INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN "lowStockAlertActive" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Inventory"
  ADD CONSTRAINT "Inventory_lowStockThreshold_nonnegative"
  CHECK ("lowStockThreshold" >= 0);

-- Existing inventories already below the default threshold should surface as active alerts.
UPDATE "Inventory"
SET "lowStockAlertActive" = ("onHand" - "reserved") <= "lowStockThreshold";
