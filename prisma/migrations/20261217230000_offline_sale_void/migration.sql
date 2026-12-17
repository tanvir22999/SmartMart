-- FR-SEL-017: retain offline sale records and document void decisions.
ALTER TABLE "OfflineSale"
  ADD COLUMN "voidedAt" TIMESTAMPTZ(6),
  ADD COLUMN "voidReason" VARCHAR(500);
