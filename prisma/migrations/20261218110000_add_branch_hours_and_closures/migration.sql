-- FR-SEL-004 / FR-CUS--017: branch operating hours, temporary closures and delivery availability.
ALTER TABLE "ShopBranch"
  ADD COLUMN "deliveryAvailable" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "BranchOpeningHour" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "branchId" UUID NOT NULL,
  "dayOfWeek" SMALLINT NOT NULL,
  "opensAt" VARCHAR(5),
  "closesAt" VARCHAR(5),
  "isClosed" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "BranchOpeningHour_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BranchOpeningHour_dayOfWeek_check" CHECK ("dayOfWeek" BETWEEN 0 AND 6),
  CONSTRAINT "BranchOpeningHour_time_format_check" CHECK (
    ("isClosed" = true AND "opensAt" IS NULL AND "closesAt" IS NULL)
    OR
    ("isClosed" = false
      AND "opensAt" IS NOT NULL
      AND "closesAt" IS NOT NULL
      AND "opensAt" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]
  )
);

CREATE UNIQUE INDEX "BranchOpeningHour_branchId_dayOfWeek_key"
  ON "BranchOpeningHour"("branchId", "dayOfWeek");
CREATE INDEX "BranchOpeningHour_branchId_idx"
  ON "BranchOpeningHour"("branchId");

ALTER TABLE "BranchOpeningHour"
  ADD CONSTRAINT "BranchOpeningHour_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "ShopBranch"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "BranchClosure" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "branchId" UUID NOT NULL,
  "startsAt" TIMESTAMPTZ(6) NOT NULL,
  "endsAt" TIMESTAMPTZ(6) NOT NULL,
  "reason" VARCHAR(200),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BranchClosure_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BranchClosure_valid_range_check" CHECK ("endsAt" > "startsAt")
);

CREATE INDEX "BranchClosure_branchId_startsAt_endsAt_idx"
  ON "BranchClosure"("branchId", "startsAt", "endsAt");

ALTER TABLE "BranchClosure"
  ADD CONSTRAINT "BranchClosure_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "ShopBranch"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

      AND "closesAt" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]
  )
);

CREATE UNIQUE INDEX "BranchOpeningHour_branchId_dayOfWeek_key"
  ON "BranchOpeningHour"("branchId", "dayOfWeek");
CREATE INDEX "BranchOpeningHour_branchId_idx"
  ON "BranchOpeningHour"("branchId");

ALTER TABLE "BranchOpeningHour"
  ADD CONSTRAINT "BranchOpeningHour_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "ShopBranch"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "BranchClosure" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "branchId" UUID NOT NULL,
  "startsAt" TIMESTAMPTZ(6) NOT NULL,
  "endsAt" TIMESTAMPTZ(6) NOT NULL,
  "reason" VARCHAR(200),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BranchClosure_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BranchClosure_valid_range_check" CHECK ("endsAt" > "startsAt")
);

CREATE INDEX "BranchClosure_branchId_startsAt_endsAt_idx"
  ON "BranchClosure"("branchId", "startsAt", "endsAt");

ALTER TABLE "BranchClosure"
  ADD CONSTRAINT "BranchClosure_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "ShopBranch"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
)
  )
);

CREATE UNIQUE INDEX "BranchOpeningHour_branchId_dayOfWeek_key"
  ON "BranchOpeningHour"("branchId", "dayOfWeek");
CREATE INDEX "BranchOpeningHour_branchId_idx"
  ON "BranchOpeningHour"("branchId");

ALTER TABLE "BranchOpeningHour"
  ADD CONSTRAINT "BranchOpeningHour_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "ShopBranch"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "BranchClosure" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "branchId" UUID NOT NULL,
  "startsAt" TIMESTAMPTZ(6) NOT NULL,
  "endsAt" TIMESTAMPTZ(6) NOT NULL,
  "reason" VARCHAR(200),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BranchClosure_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BranchClosure_valid_range_check" CHECK ("endsAt" > "startsAt")
);

CREATE INDEX "BranchClosure_branchId_startsAt_endsAt_idx"
  ON "BranchClosure"("branchId", "startsAt", "endsAt");

ALTER TABLE "BranchClosure"
  ADD CONSTRAINT "BranchClosure_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "ShopBranch"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
