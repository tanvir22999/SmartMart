-- Refresh token reuse detection.
-- Additive only: two nullable columns on "UserSession". Existing sessions keep
-- working because NULL means "no rotation has happened yet".
ALTER TABLE "UserSession" ADD COLUMN "previousRefreshTokenHash" VARCHAR(255),
ADD COLUMN "rotatedAt" TIMESTAMPTZ(6);
