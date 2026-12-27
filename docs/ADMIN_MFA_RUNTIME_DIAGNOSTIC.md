# Temporary Admin MFA runtime identity diagnostic

**Status: LOCAL IMPLEMENTATION ONLY. Not deployed, never executed against production.**
Branch: `chore/admin-mfa-runtime-identity-diagnostic` (uncommitted). Remove after the Owner's investigation.

## Purpose
Show which PostgreSQL identity the deployed API's Prisma connection really uses, and
what that identity can do with `public."AdminMfa"` and `public."UserSession"`. It answers
the Admin MFA runtime-identity question (MFA-01..05) without any grant, role, RLS or schema change.

## Route and authorization
- `POST /api/v1/admin/diagnostics/runtime-identity` (also reachable unprefixed). POST only.
- Existing `AuthGuard` + `RolesGuard` with `@Roles('ADMIN')`; no new authentication.
- **`AdminMfaGuard` is deliberately NOT applied** (unlike other admin routes). The diagnostic exists to investigate the MFA runtime identity, so it must stay reachable when MFA verification cannot work. At `origin/main` `4de4173` `AdminMfaService.assertSessionVerified` always throws 403 (the service is a stub), so adding the guard would make the route permanently unreachable. Trade-off: a password-only ADMIN session can call it while the flag is on; the response contains no secrets. Owner decision: keep the flag off except for a short, supervised window.
- Accepts no body, query string, path parameter or header input. Nothing from a request reaches SQL.
- Feature flag **`ADMIN_MFA_RUNTIME_DIAGNOSTIC_ENABLED`**, default disabled. Only the value `true`
  (case-insensitive) enables it. Unset, empty, `false` or anything else: HTTP 404 even for an ADMIN,
  and no transaction is opened. This flag is **not configured anywhere** by this change.
- Rate limit: 5 requests per 60 seconds per admin account, in memory per server instance (the
  repository has no shared throttler; nothing is persisted). Over the limit: HTTP 429.
- Success and 404/429/503 responses from the handler carry `Cache-Control: no-store`. The 401/403
  produced by the guards before the handler do not, but they contain no diagnostic data.

## Read-only inspection
One Prisma interactive transaction on the existing `PrismaService`, using `$queryRaw` and
`$executeRaw` tagged templates only (static SQL, no interpolated values). It does not use the
generated `AdminMfa` model, so it does not depend on which schema built the client.
1. `SET TRANSACTION READ ONLY` is the first statement; `current_setting('transaction_read_only')`
   must be `on` or the run aborts with a safe 503.
2. Session identity: `current_database()`, `session_user`, `current_user`, `current_role`, `pg_backend_pid()`.
3. `pg_roles` attributes (superuser, bypassrls, inherit, createrole, createdb, login) for
   `current_user` and `session_user`. No password fields.
4. Direct memberships of `current_user` with `pg_has_role(... 'MEMBER'/'USAGE')` so a role name alone is not reported as usable.
5. For `AdminMfa` and `UserSession`: existence, owner, `has_table_privilege` SELECT/INSERT/UPDATE/DELETE,
   RLS enabled/forced, `UserSession.adminMfaVerifiedAt` column existence and column privileges,
   and policy names/commands/roles (no policy expressions).
6. `pg_backend_pid()` is returned by every section; the response reports whether all sections ran on one backend.
No `SET ROLE`, no session-authorization change, no `AdminMfa` row is read, `secretCiphertext` and
`recoveryCodeHashes` are never referenced. Each section runs behind a savepoint, so a denied catalog
read becomes an entry in `limitations` (value `null`) instead of a fabricated value or an aborted run.
Database errors return a generic 503 with no SQL, host or credentials.

## Schema provenance (recorded, nothing edited)
- Owner decision (2026-12-22): the root `prisma/schema.prisma` (updated in `13b38e0`) is authoritative
  for `AdminMfa` and `UserSession.adminMfaVerifiedAt`.
- `apps/api/prisma/schema.prisma` (added in `63d2537`) does **not** contain them, and both schemas write
  the client to `apps/api/src/generated/prisma`. `apps/api` `build` is `npx nest build` (no `prisma generate`).
- Which schema produced the deployed client is therefore **UNVERIFIED**; deployment is run locally
  from `C:\dev\SmartMart\apps\api`. This diagnostic is deliberately independent of that question.

## Verification steps for the Owner (not performed by me)
1. Review the diff on `local/admin-mfa-runtime-diagnostic`.
2. Locally: `cd apps/api && npm run typecheck && npx vitest run src/admin/diagnostics`.
3. Optional e2e on a throwaway DB: `TEST_DATABASE_URL=... npx vitest run --config ./vitest.config.e2e.ts test/admin-runtime-diagnostic.e2e-spec.ts`.
4. Only after a separate Owner-approved deployment, and only by your own decision: set the flag in the API
   host, sign in as an ADMIN, send one `POST` to the route, read `identity`, `roleAttributes`,
   `adminMfa`, `userSession` and `limitations`, then unset the flag.
   Interpretation: `adminMfa.privileges` all `false` while the API still needs MFA reads would mean the
   runtime role cannot use the table; `bypassRls: true` or owner = `currentUser` means RLS would not restrict it.

## Removal
1. Delete `apps/api/src/admin/diagnostics/` (service, controller, spec).
2. Delete `apps/api/test/admin-runtime-diagnostic.e2e-spec.ts`.
3. In `apps/api/src/admin/admin.module.ts` remove the two diagnostic imports, the controller and the provider.
4. Delete this document and unset `ADMIN_MFA_RUNTIME_DIAGNOSTIC_ENABLED` wherever it was set.
5. Confirm: `grep -rn "runtime-identity\|RuntimeIdentityDiagnostic\|ADMIN_MFA_RUNTIME_DIAGNOSTIC" apps/api/src apps/api/test docs`
   returns nothing, and `npm run build` output (`dist`) contains no match.
6. Already-deployed code is removed only by a separate Owner-approved production deployment.
