-- Upgrade databases that already applied the original catalogue migration.
-- That migration used ON DELETE CASCADE and did not make stock history append-only.
ALTER TABLE "StockMovement"
DROP CONSTRAINT IF EXISTS "StockMovement_inventoryId_fkey";

ALTER TABLE "StockMovement"
ADD CONSTRAINT "StockMovement_inventoryId_fkey"
FOREIGN KEY ("inventoryId") REFERENCES "Inventory"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION "reject_stock_movement_change"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'StockMovement is append-only';
END;
$$;

DROP TRIGGER IF EXISTS "StockMovement_append_only" ON "StockMovement";

CREATE TRIGGER "StockMovement_append_only"
BEFORE UPDATE OR DELETE ON "StockMovement"
FOR EACH ROW EXECUTE FUNCTION "reject_stock_movement_change"();
