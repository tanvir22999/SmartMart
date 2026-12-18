DROP INDEX IF EXISTS "VerificationCode_target_purpose_idx";

CREATE INDEX "VerificationCode_target_purpose_createdAt_idx"
ON "VerificationCode"("target", "purpose", "createdAt");
