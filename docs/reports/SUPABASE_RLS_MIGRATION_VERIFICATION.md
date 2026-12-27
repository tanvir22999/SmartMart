# Supabase RLS and migration-checksum verification (read-only)

Status: findings from read-only inspection of Supabase project `SmartMart` (ap-south-1, Postgres 17) on 2026-12-24. Only `SELECT` statements were run. **Not run: any DDL, `prisma migrate` (deploy/resolve/reset), grant/role/RLS change, or data modification.** Nothing in this document authorises any of those.

## 1. Observed findings
1. `_prisma_migrations` has 25 rows. Every migration directory on main plus `20261218113000_public_schema_rls_lockdown` and `20261218183000_admin_mfa_session_gate` is recorded as finished. `20261218170000_add_customer_profile_contacts_and_avatar` and `20261218183000_admin_mfa_session_gate` each have one rolled-back first attempt followed by a finished re-run.
2. Applied checksums equal the SHA-256 of the repo `migration.sql` file **with CRLF line endings**. The content is therefore identical to the repo modulo line endings; the migrations were applied from a Windows checkout. The rolled-back admin_mfa attempt matched a BOM + CRLF variant.
3. 28 of 41 `public` tables have RLS disabled (including Order, SubOrder, OrderItem, CustomerAddress, Cart), although migrations such as `20261221171637_fr_cus_034_orders` run `ENABLE ROW LEVEL SECURITY` and create `auth.uid()` policies.
4. `pg_policies` for schema `public` is empty.
5. `anon` and `authenticated` hold no privileges on `public` tables, so the Data API path is closed by grants even where RLS is off.
6. `AdminMfa` exists (RLS on, 0 rows).

## 2. Hypotheses (undecided, none verified)
- H1: some migrations were marked applied with `migrate resolve --applied` without their SQL executing.
- H2: RLS was disabled after migration by a later manual change.
- H3: the applied file differed from the repo in a way that preserves the checksum (ruled out by the checksum match unless the migration was edited and re-checksummed by hand).

## 3. Checksum method
`_prisma_migrations.checksum` = SHA-256 (hex) of the bytes of `migration.sql` as applied. Compare:
- Linux/macOS: `sha256sum prisma/migrations/<dir>/migration.sql` and also `sed 's/$/\r/' <file> | sha256sum` (CRLF form).
- Windows PowerShell: `Get-FileHash prisma\migrations\<dir>\migration.sql -Algorithm SHA256`.
A match on the CRLF form but not the LF form means the checkout converted line endings; consider a `.gitattributes` rule (`*.sql text eol=lf`) in a separate Owner-approved change.

## 4. Read-only SQL checklist (run in the Supabase SQL editor or via a read-only connection)
```sql
-- A. Applied migrations and checksums
SELECT migration_name, checksum, started_at, finished_at, rolled_back_at, applied_steps_count
FROM _prisma_migrations ORDER BY started_at;

-- B. RLS flags per table
SELECT c.relname, c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced, pg_get_userbyid(c.relowner) AS owner
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r' ORDER BY c.relname;

-- C. Policies (names and commands only)
SELECT schemaname, tablename, policyname, cmd, roles FROM pg_policies WHERE schemaname = 'public';

-- D. Grants to API roles
SELECT grantee, table_name, privilege_type FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND grantee IN ('anon','authenticated') ORDER BY table_name;

-- E. Did a given migration's objects exist? (example: orders migration)
SELECT to_regclass('public."Order"') IS NOT NULL AS order_exists,
       to_regclass('public."OrderItem"') IS NOT NULL AS order_item_exists;
```
For each migration that contains `ENABLE ROW LEVEL SECURITY`, list its tables from the repo and compare with query B.

## 5. Decision needed from the Owner (no action taken)
- Is RLS-off on the 28 tables intended (access only via the NestJS backend role) or drift? If drift, which of H1/H2 applies?
- Any remediation (enable RLS, `migrate resolve`, line-ending policy) is a separate Owner-approved change; this report performs none.
