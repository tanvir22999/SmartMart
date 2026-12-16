-- CreateEnum
CREATE TYPE "FileStatus" AS ENUM ('PENDING', 'UPLOADED');
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'MORE_INFO');
CREATE TYPE "DocumentType" AS ENUM ('TRADE_LICENCE', 'OWNER_NID', 'SHOP_PHOTO', 'TIN_BIN', 'OTHER');

-- CreateTable
CREATE TABLE "StoredFile" (
    "id" UUID NOT NULL,
    "ownerUserId" UUID NOT NULL,
    "objectKey" VARCHAR(200) NOT NULL,
    "mime" VARCHAR(60) NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "status" "FileStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoredFile_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BusinessVerification" (
    "id" UUID NOT NULL,
    "sellerId" UUID NOT NULL,
    "tradeLicenceNo" VARCHAR(60) NOT NULL,
    "tinBin" VARCHAR(30),
    "registrationNo" VARCHAR(60),
    "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" UUID,
    "decidedAt" TIMESTAMPTZ(6),
    "reason" VARCHAR(500),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BusinessVerification_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VerificationDocument" (
    "id" UUID NOT NULL,
    "verificationId" UUID NOT NULL,
    "fileId" UUID NOT NULL,
    "type" "DocumentType" NOT NULL,

    CONSTRAINT "VerificationDocument_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "actorId" UUID,
    "action" VARCHAR(40) NOT NULL,
    "entityType" VARCHAR(30) NOT NULL,
    "entityId" UUID,
    "before" JSONB,
    "after" JSONB,
    "ipAddress" VARCHAR(45),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StoredFile_objectKey_key" ON "StoredFile"("objectKey");
CREATE INDEX "StoredFile_ownerUserId_status_idx" ON "StoredFile"("ownerUserId", "status");
CREATE INDEX "BusinessVerification_status_createdAt_idx" ON "BusinessVerification"("status", "createdAt");
CREATE INDEX "BusinessVerification_sellerId_idx" ON "BusinessVerification"("sellerId");
CREATE UNIQUE INDEX "VerificationDocument_fileId_key" ON "VerificationDocument"("fileId");
CREATE INDEX "VerificationDocument_verificationId_idx" ON "VerificationDocument"("verificationId");
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");

-- AddForeignKey
ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BusinessVerification" ADD CONSTRAINT "BusinessVerification_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "SellerProfile"("userId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VerificationDocument" ADD CONSTRAINT "VerificationDocument_verificationId_fkey" FOREIGN KEY ("verificationId") REFERENCES "BusinessVerification"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VerificationDocument" ADD CONSTRAINT "VerificationDocument_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "StoredFile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Constraints Prisma cannot express
CREATE UNIQUE INDEX "BusinessVerification_one_pending_per_seller" ON "BusinessVerification"("sellerId") WHERE "status" = 'PENDING';

CREATE FUNCTION "reject_audit_log_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'AuditLog is append-only';
END;
$$;

CREATE TRIGGER "AuditLog_append_only" BEFORE UPDATE OR DELETE ON "AuditLog"
    FOR EACH ROW EXECUTE FUNCTION "reject_audit_log_change"();
