# Workstream A — AdminMfa Production Runtime Identity Evidence Report

**Repository:** `tanvir22999/SmartMart`  
**Review scope:** Read-only production identity capture and security-boundary assessment  
**Review date:** 21 December 2026  
**Disposition:** `UNVERIFIED — OPERATOR EVIDENCE REQUIRED`

## 1. Executive result

The actual PostgreSQL identity used by the running production NestJS API was not captured. No authorized access path to execute a diagnostic through the already-running NestJS process and its injected `PrismaService` was available during this review.

The required result is exactly:

> **UNVERIFIED — OPERATOR EVIDENCE REQUIRED**

No production identity is inferred from PostgREST, SQL Editor, CI, local development, a separate process, or the Vercel Next.js project. Therefore, no evidence-based Option B vs Option C recommendation can yet be made.

## 2. Verified repository facts

Reviewed repository paths at `main` (source hashes recorded in the work log where available):

- `apps/api/src/prisma/prisma.service.ts`
- `apps/api/src/prisma/prisma.module.ts`
- `apps/api/src/app.module.ts`
- `apps/api/src/admin/admin-mfa.service.ts`
- `apps/api/src/admin/admin-mfa.controller.ts`
- `apps/api/src/admin/admin-mfa.guard.ts`
- `apps/api/src/admin/admin.module.ts`
- `apps/api/src/auth/auth.guard.ts`
- `apps/api/src/auth/auth.service.ts`
- `apps/api/src/auth/login-attempt.service.ts`
- `prisma/schema.prisma`
- `prisma/migrations/20261218183000_admin_mfa_session_gate/migration.sql`

The NestJS API constructs its Prisma PostgreSQL adapter from `DATABASE_URL` through a shared `PrismaService`; the module is global and provides a single Prisma client. The reviewed MFA/auth paths inject that shared service. No second Prisma client, Supabase service-role SDK client, or explicit `SET ROLE` was found in the reviewed API paths.

These are source-code facts only. They do not prove the production URL, pooler mode, database login, active role, role memberships, privileges, or actual production process identity.

## 3. Required operator capture

An authorized operator must execute the following through the **already-running NestJS process and its injected `PrismaService`**. Do not run it through PostgREST, Supabase SQL Editor, a DBA console, CI, local development, or a new standalone connection.

```sql
SELECT
  clock_timestamp()                         AS captured_at_utc,
  current_database()                        AS database_name,
  session_user                              AS session_user,
  current_user                              AS current_user,
  current_role                              AS current_role,
  current_setting('role', true)             AS role_setting,
  current_setting('application_name', true) AS application_name,
  inet_server_addr()::text                  AS server_address,
  inet_server_port()                        AS server_port,
  inet_client_addr()::text                  AS client_address,
  pg_backend_pid()                           AS backend_pid;
```

Correlate the same backend in a second query executed on the same pinned connection/transaction:

```sql
SELECT
  a.pid, a.usename, a.application_name,
  a.client_addr::text AS client_address, a.client_port,
  a.backend_start, a.state, a.xact_start, a.query_start,
  a.wait_event_type, a.wait_event
FROM pg_stat_activity AS a
WHERE a.pid = pg_backend_pid();
```

Do not collect `query` or query text. If the connection uses transaction pooling, run both diagnostics in one transaction so the backend remains pinned. Record whether the diagnostic was run inside a transaction. Do not infer pooler mode from client address alone.

### Role attributes and memberships

```sql
SELECT r.rolname, r.rolcanlogin, r.rolsuper, r.rolinherit,
       r.rolcreaterole, r.rolcreatedb, r.rolreplication, r.rolbypassrls
FROM pg_roles r
WHERE r.rolname IN (session_user, current_user)
ORDER BY r.rolname;
```

```sql
SELECT member_role.rolname AS member_role,
       granted_role.rolname AS granted_role,
       m.admin_option, m.inherit_option, m.set_option
FROM pg_auth_members m
JOIN pg_roles member_role ON member_role.oid=m.member
JOIN pg_roles granted_role ON granted_role.oid=m.roleid
WHERE member_role.rolname IN (session_user, current_user)
ORDER BY member_role.rolname, granted_role.rolname;
```

```sql
SELECT r.rolname AS candidate_role, r.rolcanlogin, r.rolsuper,
       r.rolbypassrls,
       pg_has_role(current_user,r.oid,'MEMBER') AS is_member,
       pg_has_role(current_user,r.oid,'USAGE') AS privileges_usable
FROM pg_roles r
WHERE r.rolname IN (session_user,current_user,'service_role','authenticator')
   OR pg_has_role(current_user,r.oid,'MEMBER')
ORDER BY r.rolname;
```

### Database, schema, table and RLS evidence

```sql
SELECT current_database() AS database_name,
       has_database_privilege(current_user,current_database(),'CONNECT') AS can_connect,
       has_schema_privilege(current_user,'public','USAGE') AS public_schema_usage,
       has_schema_privilege(current_user,'public','CREATE') AS public_schema_create;
```

```sql
WITH targets(table_name) AS (
 VALUES ('AdminMfa'),('UserSession'),('AuditLog'),('LoginAttempt'),('User')
)
SELECT t.table_name, pg_get_userbyid(c.relowner) AS table_owner,
 c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced,
 CASE WHEN c.oid IS NOT NULL THEN row_security_active(c.oid) END AS rls_active_for_current_user,
 CASE WHEN c.oid IS NOT NULL THEN has_table_privilege(current_user,c.oid,'SELECT') END AS can_select,
 CASE WHEN c.oid IS NOT NULL THEN has_table_privilege(current_user,c.oid,'INSERT') END AS can_insert,
 CASE WHEN c.oid IS NOT NULL THEN has_table_privilege(current_user,c.oid,'UPDATE') END AS can_update,
 CASE WHEN c.oid IS NOT NULL THEN has_table_privilege(current_user,c.oid,'DELETE') END AS can_delete,
 CASE WHEN c.oid IS NOT NULL THEN has_table_privilege(current_user,c.oid,'TRUNCATE') END AS can_truncate,
 CASE WHEN c.oid IS NOT NULL THEN has_table_privilege(current_user,c.oid,'REFERENCES') END AS can_references,
 CASE WHEN c.oid IS NOT NULL THEN has_table_privilege(current_user,c.oid,'TRIGGER') END AS can_trigger
FROM targets t
LEFT JOIN pg_class c ON c.relname=t.table_name
 AND c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p')
ORDER BY t.table_name;
```

```sql
SELECT schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check
FROM pg_policies
WHERE schemaname='public'
AND tablename IN ('AdminMfa','UserSession','AuditLog','LoginAttempt','User')
ORDER BY tablename,policyname;
```

Catalog inspection from a DBA session must be labelled as DBA evidence and must not be represented as API runtime identity.

## 4. API access path and minimum table needs

The reviewed PR #31 AdminMfa paths use the shared Prisma service:

| Path | Tables/operations |
|---|---|
| MFA status | `User` SELECT; `AdminMfa` SELECT |
| Setup | `User` SELECT; `AdminMfa` SELECT/INSERT; `AuditLog` INSERT |
| Enable | `LoginAttempt` SELECT/INSERT/UPDATE/DELETE as applicable; `AdminMfa` SELECT/UPDATE; `UserSession` SELECT/UPDATE; `AuditLog` INSERT |
| Verify | `LoginAttempt` SELECT/INSERT/UPDATE/DELETE as applicable; `AdminMfa` SELECT/UPDATE; `UserSession` SELECT/UPDATE; `AuditLog` INSERT |
| Protected admin request | `AdminMfa` SELECT; `UserSession` SELECT/UPDATE |
| General login/session lifecycle | `User`, `LoginAttempt`, `UserSession` operations outside MFA |

MFA-specific minimums are not a complete API-role grant plan. The full NestJS application requires an API-wide privilege inventory before any restricted role can be considered.

## 5. Option B vs Option C — decision status

**No selection is authorized or evidence-supported yet.**

- **Option B — existing restricted role:** only viable if operator evidence proves the actual active runtime identity is ownerless, non-superuser, `NOBYPASSRLS`, not effectively a member of broad roles, and has only required application privileges plus deliberate RLS behavior.
- **Option C — dedicated restricted backend role:** a possible future fallback if no suitable existing role is proven. It would require `LOGIN`, `NOSUPERUSER`, `NOBYPASSRLS`, `NOCREATEROLE`, `NOCREATEDB`, no broad-role membership, no table ownership, and a separately reviewed complete API privilege/RLS design. This report does not authorize its creation.

A `session_user`/`current_user` mismatch requires investigation. `NOINHERIT` alone does not neutralize an active `SET ROLE`. A `service_role`, `postgres`, table-owner or `BYPASSRLS` runtime identity is not least privilege.

## 6. Secret-free deployment correlation

Record only:
- API service name and environment;
- region;
- deployment ID and commit SHA;
- instance/container/pod identifier;
- process ID and process start time;
- diagnostic correlation ID and UTC capture time;
- whether the diagnostic ran through the existing `PrismaService`;
- direct/session-pooler/transaction-pooler classification, only after the operator verifies protected host configuration.

Never provide or log `DATABASE_URL`, passwords, tokens, encryption keys, environment dumps, SQL query text, request payloads, or other credentials.

## 7. Unverified assumptions and dependencies

- Actual production API host and operator access path.
- Actual production database URL target and pooler mode.
- Runtime `session_user`, `current_user`, `current_role`, role attributes, memberships and privileges.
- Production `AdminMfa`, `UserSession`, `AuditLog`, `LoginAttempt`, and `User` ownership/RLS/policies as seen by the API runtime.
- Whether production AdminMfa migration is deployed and schema is aligned.
- Complete API-wide role privilege requirements.

## 8. Recommendation and Owner decisions

1. Obtain the operator evidence above through the live NestJS process.
2. Review the evidence before selecting Option B or Option C.
3. Keep all role, grant, membership, ownership, RLS, migration, runtime and deployment changes blocked pending separate Owner approvals.
4. Preserve D1–D18 and R-01–R-05. D17 remains a hard blocker for Checkout/Order/Payment/Reservation implementation.

**Final status:** `UNVERIFIED — OPERATOR EVIDENCE REQUIRED`