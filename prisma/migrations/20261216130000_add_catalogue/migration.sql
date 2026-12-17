-- Trigram matching for misspelt searches. pg_trgm is a standard PostgreSQL
-- extension; it needs CREATE privilege on the database.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('PENDING', 'ACTIVE', 'REJECTED');
CREATE TYPE "ListingStatus" AS ENUM ('DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED');
CREATE TYPE "ItemCondition" AS ENUM ('NEW', 'USED', 'REFURBISHED', 'OPEN_BOX');
CREATE TYPE "AttributeType" AS ENUM ('TEXT', 'NUMBER', 'BOOLEAN');
CREATE TYPE "StockMovementType" AS ENUM ('OPENING', 'ADJUSTMENT', 'WRITE_OFF', 'SALE', 'RETURN');

-- CreateTable
CREATE TABLE "Brand" (
    "id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "nameBn" VARCHAR(80),
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Brand_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Attribute" (
    "id" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "key" VARCHAR(40) NOT NULL,
    "labelEn" VARCHAR(80) NOT NULL,
    "labelBn" VARCHAR(80) NOT NULL,
    "dataType" "AttributeType" NOT NULL DEFAULT 'TEXT',
    "unit" VARCHAR(12),
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "isVariant" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Attribute_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Product" (
    "id" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "brandId" UUID,
    "nameEn" VARCHAR(200) NOT NULL,
    "nameBn" VARCHAR(200),
    "model" VARCHAR(100),
    "description" TEXT,
    "attributes" JSONB NOT NULL DEFAULT '{}',
    "keywords" TEXT[],
    "status" "ProductStatus" NOT NULL DEFAULT 'PENDING',
    "createdById" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProductVariant" (
    "id" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "gtin" VARCHAR(14),
    "variantKey" VARCHAR(200) NOT NULL,
    "attributes" JSONB NOT NULL DEFAULT '{}',
    "unit" VARCHAR(12) NOT NULL DEFAULT 'piece',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Synonym" (
    "id" UUID NOT NULL,
    "term" VARCHAR(80) NOT NULL,
    "canonical" VARCHAR(80) NOT NULL,
    "lang" VARCHAR(8) NOT NULL,

    CONSTRAINT "Synonym_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Listing" (
    "id" UUID NOT NULL,
    "shopId" UUID NOT NULL,
    "variantId" UUID NOT NULL,
    "sku" VARCHAR(40) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "condition" "ItemCondition" NOT NULL DEFAULT 'NEW',
    "regularPrice" DECIMAL(12,2) NOT NULL,
    "salePrice" DECIMAL(12,2),
    "saleStarts" TIMESTAMPTZ(6),
    "saleEnds" TIMESTAMPTZ(6),
    "purchaseCost" DECIMAL(12,2),
    "warranty" VARCHAR(200),
    "returnDays" SMALLINT,
    "returnPolicy" VARCHAR(500),
    "isNegotiable" BOOLEAN NOT NULL DEFAULT false,
    "isPreorder" BOOLEAN NOT NULL DEFAULT false,
    "status" "ListingStatus" NOT NULL DEFAULT 'DRAFT',
    "deletedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Listing_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PriceHistory" (
    "id" UUID NOT NULL,
    "listingId" UUID NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "changedById" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PriceHistory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Inventory" (
    "id" UUID NOT NULL,
    "listingId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "onHand" DECIMAL(12,3) NOT NULL,
    "reserved" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "priceOverride" DECIMAL(12,2),
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Inventory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StockMovement" (
    "id" UUID NOT NULL,
    "inventoryId" UUID NOT NULL,
    "type" "StockMovementType" NOT NULL,
    "onHandDelta" DECIMAL(12,3) NOT NULL,
    "reservedDelta" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "onHandAfter" DECIMAL(12,3) NOT NULL,
    "reason" VARCHAR(200),
    "source" VARCHAR(8) NOT NULL DEFAULT 'SELLER',
    "opKey" VARCHAR(80) NOT NULL,
    "actorId" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Brand_name_key" ON "Brand"("name");
CREATE UNIQUE INDEX "Attribute_categoryId_key_key" ON "Attribute"("categoryId", "key");
CREATE INDEX "Product_categoryId_brandId_idx" ON "Product"("categoryId", "brandId");
CREATE INDEX "Product_status_idx" ON "Product"("status");
CREATE UNIQUE INDEX "ProductVariant_gtin_key" ON "ProductVariant"("gtin");
CREATE UNIQUE INDEX "ProductVariant_productId_variantKey_key" ON "ProductVariant"("productId", "variantKey");
CREATE UNIQUE INDEX "Synonym_term_canonical_key" ON "Synonym"("term", "canonical");
CREATE INDEX "Synonym_canonical_idx" ON "Synonym"("canonical");
CREATE UNIQUE INDEX "Listing_shopId_sku_key" ON "Listing"("shopId", "sku");
CREATE INDEX "Listing_variantId_status_idx" ON "Listing"("variantId", "status");
CREATE INDEX "PriceHistory_listingId_createdAt_idx" ON "PriceHistory"("listingId", "createdAt");
CREATE UNIQUE INDEX "Inventory_listingId_branchId_key" ON "Inventory"("listingId", "branchId");
CREATE INDEX "Inventory_branchId_idx" ON "Inventory"("branchId");
CREATE UNIQUE INDEX "StockMovement_opKey_key" ON "StockMovement"("opKey");
CREATE INDEX "StockMovement_inventoryId_createdAt_idx" ON "StockMovement"("inventoryId", "createdAt");

-- AddForeignKey
ALTER TABLE "Attribute" ADD CONSTRAINT "Attribute_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Product" ADD CONSTRAINT "Product_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PriceHistory" ADD CONSTRAINT "PriceHistory_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Inventory" ADD CONSTRAINT "Inventory_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Inventory" ADD CONSTRAINT "Inventory_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "ShopBranch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_inventoryId_fkey" FOREIGN KEY ("inventoryId") REFERENCES "Inventory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Constraints Prisma cannot express
CREATE UNIQUE INDEX "Listing_one_live_per_shop_variant_condition" ON "Listing"("shopId", "variantId", "condition") WHERE "deletedAt" IS NULL;
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_regular_price_positive" CHECK ("regularPrice" > 0);
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_sale_price_below_regular" CHECK ("salePrice" IS NULL OR ("salePrice" > 0 AND "salePrice" < "regularPrice"));
ALTER TABLE "Inventory" ADD CONSTRAINT "Inventory_quantities_valid" CHECK ("onHand" >= 0 AND "reserved" >= 0 AND "reserved" <= "onHand");

CREATE INDEX "Product_name_en_trgm" ON "Product" USING gin (lower("nameEn") gin_trgm_ops);
CREATE INDEX "Product_name_bn_trgm" ON "Product" USING gin (lower("nameBn") gin_trgm_ops);

CREATE FUNCTION "reject_stock_movement_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'StockMovement is append-only';
END;
$$;

-- Movement history is immutable. The RESTRICT foreign key above prevents
-- inventory deletion while movements exist; TRUNCATE remains an explicitly
-- privileged database-administration operation.
CREATE TRIGGER "StockMovement_append_only" BEFORE UPDATE OR DELETE ON "StockMovement"
    FOR EACH ROW EXECUTE FUNCTION "reject_stock_movement_change"();

-- Search synonyms (SRS FR-CUS-009): Bangla, English and romanised Bangla.
INSERT INTO "Synonym" ("id", "term", "canonical", "lang") VALUES
    (gen_random_uuid(), 'rice', 'rice', 'en'),
    (gen_random_uuid(), 'chal', 'rice', 'bn-latn'),
    (gen_random_uuid(), 'চাল', 'rice', 'bn'),
    (gen_random_uuid(), 'mobile', 'phone', 'en'),
    (gen_random_uuid(), 'phone', 'phone', 'en'),
    (gen_random_uuid(), 'মোবাইল', 'phone', 'bn'),
    (gen_random_uuid(), 'ফোন', 'phone', 'bn'),
    (gen_random_uuid(), 'dal', 'lentil', 'bn-latn'),
    (gen_random_uuid(), 'ডাল', 'lentil', 'bn'),
    (gen_random_uuid(), 'lentil', 'lentil', 'en'),
    (gen_random_uuid(), 'tel', 'oil', 'bn-latn'),
    (gen_random_uuid(), 'তেল', 'oil', 'bn'),
    (gen_random_uuid(), 'oil', 'oil', 'en');
