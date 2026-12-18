-- FR-CUS-005: customer-owned delivery addresses with optional PostGIS map pins.
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE "CustomerAddress" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "label" VARCHAR(30),
  "recipient" VARCHAR(120) NOT NULL,
  "phone" VARCHAR(14) NOT NULL,
  "district" VARCHAR(60) NOT NULL,
  "area" VARCHAR(80) NOT NULL,
  "line" VARCHAR(250) NOT NULL,
  "location" geography(Point,4326),
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "deletedAt" TIMESTAMPTZ(6),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "CustomerAddress_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CustomerAddress_recipient_check" CHECK (length(btrim("recipient")) > 0),
  CONSTRAINT "CustomerAddress_phone_check" CHECK (length(btrim("phone")) BETWEEN 11 AND 14),
  CONSTRAINT "CustomerAddress_district_check" CHECK (length(btrim("district")) > 0),
  CONSTRAINT "CustomerAddress_area_check" CHECK (length(btrim("area")) > 0),
  CONSTRAINT "CustomerAddress_line_check" CHECK (length(btrim("line")) > 0),
  CONSTRAINT "CustomerAddress_location_check" CHECK (
    "location" IS NULL OR (
      ST_SRID("location"::geometry) = 4326
      AND ST_X("location"::geometry) BETWEEN -180 AND 180
      AND ST_Y("location"::geometry) BETWEEN -90 AND 90
    )
  )
);

CREATE INDEX "CustomerAddress_userId_deletedAt_createdAt_idx"
  ON "CustomerAddress"("userId", "deletedAt", "createdAt");

-- At most one active default per customer. The service serializes address writes
-- on the owning User row and guarantees at least one default when rows exist.
CREATE UNIQUE INDEX "CustomerAddress_one_default_per_user_key"
  ON "CustomerAddress"("userId")
  WHERE "isDefault" = true AND "deletedAt" IS NULL;

ALTER TABLE "CustomerAddress"
  ADD CONSTRAINT "CustomerAddress_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- Keep the Supabase Data API closed for this new public-schema table.
ALTER TABLE public."CustomerAddress" ENABLE ROW LEVEL SECURITY;
DO $migration$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL PRIVILEGES ON TABLE public."CustomerAddress" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL PRIVILEGES ON TABLE public."CustomerAddress" FROM authenticated;
  END IF;
END
$migration$;
