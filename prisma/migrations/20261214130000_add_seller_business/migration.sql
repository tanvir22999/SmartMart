-- CreateEnum
CREATE TYPE "ShopStatus" AS ENUM ('DRAFT', 'ACTIVE', 'SUSPENDED');

-- AlterTable
ALTER TABLE "SellerProfile" ADD COLUMN     "businessEmail" VARCHAR(254),
ADD COLUMN     "businessPhone" VARCHAR(14),
ADD COLUMN     "categoryId" UUID,
ADD COLUMN     "nameFlagged" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "ownerName" VARCHAR(120);

-- CreateTable
CREATE TABLE "Category" (
    "id" UUID NOT NULL,
    "parentId" UUID,
    "nameEn" VARCHAR(80) NOT NULL,
    "nameBn" VARCHAR(80) NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "isPerishable" BOOLEAN NOT NULL DEFAULT false,
    "isRestricted" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shop" (
    "id" UUID NOT NULL,
    "sellerId" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "status" "ShopStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Shop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopBranch" (
    "id" UUID NOT NULL,
    "shopId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "addressLine" VARCHAR(250) NOT NULL,
    "district" VARCHAR(60) NOT NULL,
    "area" VARCHAR(80) NOT NULL,
    "latitude" DECIMAL(9,6) NOT NULL,
    "longitude" DECIMAL(9,6) NOT NULL,
    "phone" VARCHAR(14),
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "status" "ShopStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ShopBranch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");

-- CreateIndex
CREATE INDEX "Category_parentId_idx" ON "Category"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "Shop_slug_key" ON "Shop"("slug");

-- CreateIndex
CREATE INDEX "Shop_sellerId_idx" ON "Shop"("sellerId");

-- CreateIndex
CREATE INDEX "ShopBranch_shopId_idx" ON "ShopBranch"("shopId");

-- CreateIndex
CREATE INDEX "SellerProfile_categoryId_idx" ON "SellerProfile"("categoryId");

-- AddForeignKey
ALTER TABLE "SellerProfile" ADD CONSTRAINT "SellerProfile_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shop" ADD CONSTRAINT "Shop_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "SellerProfile"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopBranch" ADD CONSTRAINT "ShopBranch_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Constraints Prisma cannot express
CREATE UNIQUE INDEX "ShopBranch_one_primary_per_shop" ON "ShopBranch"("shopId") WHERE "isPrimary";
ALTER TABLE "ShopBranch" ADD CONSTRAINT "ShopBranch_latitude_range" CHECK ("latitude" BETWEEN -90 AND 90);
ALTER TABLE "ShopBranch" ADD CONSTRAINT "ShopBranch_longitude_range" CHECK ("longitude" BETWEEN -180 AND 180);

-- Initial categories (SRS Appendix C). Restricted goods stay inactive.
INSERT INTO "Category" ("id", "nameEn", "nameBn", "slug", "isPerishable", "isRestricted", "sortOrder", "isActive") VALUES
    (gen_random_uuid(), 'Electronics', 'ইলেকট্রনিক্স', 'electronics', false, false, 10, true),
    (gen_random_uuid(), 'Grocery', 'মুদি', 'grocery', true, false, 20, true),
    (gen_random_uuid(), 'Fashion', 'ফ্যাশন', 'fashion', false, false, 30, true),
    (gen_random_uuid(), 'Home', 'গৃহস্থালি', 'home', false, false, 40, true),
    (gen_random_uuid(), 'Restricted goods', 'সীমাবদ্ধ পণ্য', 'restricted-goods', false, true, 90, false);
