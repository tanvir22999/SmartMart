-- FR-CUS-004: pending verified contact changes and owned customer profile avatars.
ALTER TYPE "VerificationPurpose" ADD VALUE 'EMAIL_CHANGE';
ALTER TYPE "VerificationPurpose" ADD VALUE 'PHONE_CHANGE';

ALTER TABLE "User"
  ADD COLUMN "pendingEmail" VARCHAR(254),
  ADD COLUMN "pendingPhone" VARCHAR(16);

CREATE UNIQUE INDEX "User_pendingEmail_key" ON "User"("pendingEmail");
CREATE UNIQUE INDEX "User_pendingPhone_key" ON "User"("pendingPhone");
CREATE UNIQUE INDEX "User_avatarFileId_key" ON "User"("avatarFileId");

ALTER TABLE "User"
  ADD CONSTRAINT "User_avatarFileId_fkey"
  FOREIGN KEY ("avatarFileId") REFERENCES "StoredFile"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
