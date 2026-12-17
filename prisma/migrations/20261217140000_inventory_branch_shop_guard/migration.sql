-- Prevent cross-shop inventory rows even when writes bypass ListingsService.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "Inventory" i
    JOIN "Listing" l ON l."id" = i."listingId"
    JOIN "ShopBranch" b ON b."id" = i."branchId"
    WHERE l."shopId" <> b."shopId"
  ) THEN
    RAISE EXCEPTION 'Existing inventory rows reference a branch outside the listing shop';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION ensure_inventory_branch_matches_listing_shop()
RETURNS trigger AS $$
DECLARE
  listing_shop_id uuid;
  branch_shop_id uuid;
BEGIN
  SELECT "shopId" INTO listing_shop_id
  FROM "Listing"
  WHERE "id" = NEW."listingId";

  SELECT "shopId" INTO branch_shop_id
  FROM "ShopBranch"
  WHERE "id" = NEW."branchId";

  IF listing_shop_id IS NULL OR branch_shop_id IS NULL OR listing_shop_id <> branch_shop_id THEN
    RAISE EXCEPTION 'Inventory branch must belong to the same shop as its listing'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER inventory_branch_shop_guard
BEFORE INSERT OR UPDATE ON "Inventory"
FOR EACH ROW
EXECUTE FUNCTION ensure_inventory_branch_matches_listing_shop();
