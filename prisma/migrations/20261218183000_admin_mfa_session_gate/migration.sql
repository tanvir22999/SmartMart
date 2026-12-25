-- FR-ADM-001: store encrypted authenticator secrets and the TOTP verification time per session.
ALTER TABLE "UserSession"
  ADD COLUMN "adminMfaVerifiedAt" TIMESTAMPTZ(6);

CREATE TABLE "AdminMfa" (
  "userId" UUID NOT NULL,
  "secretCiphertext" VARCHAR(300) NOT NULL,
  "enabledAt" TIMESTAMPTZ(6),
  "lastTotpStep" BIGINT,
  "recoveryCodeHashes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "AdminMfa_pkey" PRIMARY KEY ("userId"),
  CONSTRAINT "AdminMfa_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- MFA secrets and recovery hashes are private API-only data.
ALTER TABLE public."AdminMfa" ENABLE ROW LEVEL SECURITY;

DO $migration$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format(
        'REVOKE ALL PRIVILEGES ON TABLE public."AdminMfa" FROM %I',
        role_name
      );
    END IF;
  END LOOP;
END
$migration$;
