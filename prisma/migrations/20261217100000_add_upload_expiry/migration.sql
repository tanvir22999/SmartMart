-- Unattached private uploads expire after 24 hours. Files already attached
-- to a verification document remain available for the full review lifecycle.
ALTER TYPE "FileStatus" ADD VALUE IF NOT EXISTS 'UPLOADING' BEFORE 'UPLOADED';
ALTER TYPE "FileStatus" ADD VALUE IF NOT EXISTS 'EXPIRED' AFTER 'UPLOADED';

ALTER TABLE "StoredFile"
  ADD COLUMN "expiresAt" TIMESTAMPTZ(6);

UPDATE "StoredFile" AS file
SET "expiresAt" = file."createdAt" + INTERVAL '24 hours'
WHERE file."status" IN ('PENDING', 'UPLOADED')
  AND NOT EXISTS (
    SELECT 1
    FROM "VerificationDocument" AS document
    WHERE document."fileId" = file."id"
  );

CREATE INDEX "StoredFile_status_expiresAt_idx"
  ON "StoredFile"("status", "expiresAt");
