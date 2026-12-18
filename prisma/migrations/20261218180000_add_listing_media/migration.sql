-- FR-SEL-008: seller-managed listing images and an optional hosted video link.
CREATE TYPE "ListingMediaType" AS ENUM ('IMAGE', 'VIDEO_LINK');

CREATE TABLE "ListingMedia" (
  "id" UUID NOT NULL,
  "listingId" UUID NOT NULL,
  "fileId" UUID,
  "type" "ListingMediaType" NOT NULL DEFAULT 'IMAGE',
  "altText" VARCHAR(200) NOT NULL,
  "videoUrl" VARCHAR(1000),
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isCover" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ListingMedia_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ListingMedia_sortOrder_check" CHECK ("sortOrder" >= 0),
  CONSTRAINT "ListingMedia_content_check" CHECK (
    ("type" = 'IMAGE' AND "fileId" IS NOT NULL AND "videoUrl" IS NULL
      AND length(btrim("altText")) > 0 AND "isCover" IN (true, false))
    OR
    ("type" = 'VIDEO_LINK' AND "fileId" IS NULL AND "videoUrl" IS NOT NULL
      AND "videoUrl" LIKE 'https://%' AND "isCover" = false)
  )
);

CREATE UNIQUE INDEX "ListingMedia_fileId_key"
  ON "ListingMedia"("fileId");
CREATE UNIQUE INDEX "ListingMedia_one_cover_per_listing_key"
  ON "ListingMedia"("listingId") WHERE "isCover" = true AND "type" = 'IMAGE';
CREATE UNIQUE INDEX "ListingMedia_one_video_link_per_listing_key"
  ON "ListingMedia"("listingId") WHERE "type" = 'VIDEO_LINK';
CREATE INDEX "ListingMedia_listingId_sortOrder_idx"
  ON "ListingMedia"("listingId", "sortOrder");

ALTER TABLE "ListingMedia"
  ADD CONSTRAINT "ListingMedia_listingId_fkey"
  FOREIGN KEY ("listingId") REFERENCES "Listing"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ListingMedia"
  ADD CONSTRAINT "ListingMedia_fileId_fkey"
  FOREIGN KEY ("fileId") REFERENCES "StoredFile"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
