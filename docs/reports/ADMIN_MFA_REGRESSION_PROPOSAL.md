# Admin MFA regression: investigation, implementation proposal and test plan

Status: **PROPOSAL ONLY.** No MFA code, migration, grant, role, RLS or production setting is changed by this document. Implementation requires explicit Owner authorization. Baseline: `origin/main` `ab9c587`, compared with `2c6ab48`.

## 1. Findings (VERIFIED from git history)
- `apps/api/src/admin/admin-mfa.service.ts` was 266 lines through `5dbc7f0` (2026-12-21). Its content is identical at `2c6ab48` and `5dbc7f0`. It implemented TOTP enrolment (`setup`), `enable` with recovery codes, `verifySession` (sets `UserSession.adminMfaVerifiedAt`), `assertSessionVerified` with a 30-minute idle timeout, account-scoped attempt locking and audit rows.
- `ac58b08` (Tanvir Hossain, 2026-12-24 13:19, "align admin-mfa service with prisma schema and generate client") reduced it to about 50 lines and added `npx prisma generate &&` to `apps/api/vercel.json`. `4de4173`, `c60f4bd` and `b80c6a5` then adjusted the stub (401 instead of 403; base32 secret returned from setup).
- On main now: `status` reports `enabled:false`; `setup` returns a secret but persists nothing except an audit row; `enable` and `verifySession` throw ConflictException ("not enabled in the current database schema"); `assertSessionVerified` always throws 401. Every route under `AdminMfaGuard` is therefore unreachable for every admin.
- `prisma/schema.prisma` (root) contains `AdminMfa` and `UserSession.adminMfaVerifiedAt`; `apps/api/prisma/schema.prisma` contains neither. `apps/api` `build` is `npx nest build`; `npx prisma generate` run inside `apps/api` uses the `apps/api` schema unless `--schema` is given.
- Migration `20261218183000_admin_mfa_session_gate` is recorded finished in production (read-only check, see `SUPABASE_RLS_MIGRATION_VERIFICATION.md` in PR #75) and the `AdminMfa` table exists.

## 2. Probable cause (HYPOTHESIS, not verified)
The deployed API build generated its Prisma client from `apps/api/prisma/schema.prisma`, which lacks `AdminMfa`; type-checking `admin-mfa.service.ts` then failed, and the service was stubbed to pass the build. The commit message does not say so; confirm with its author. The Owner states the stub is a regression, not the final SRS state.

## 3. Proposed implementation (needs Owner authorization)
1. Fix the cause: make the build generate the client from the Owner-designated root schema (for example `prisma generate --schema ../../prisma/schema.prisma` in the build/Vercel command), or reconcile the two schemas. Reconciling schemas is a schema decision needing separate approval; changing the generate command is not a schema change.
2. Restore `admin-mfa.service.ts` from `5dbc7f0` (identical to `2c6ab48`), then re-apply the later intended main changes: setup audit without secret data (`c6c5214`), no unsupported recovery-policy wording (`5dbc7f0`), 401 guard semantics (`c60f4bd`), base32 secret in the setup response (`b80c6a5`), and the TOTP tamper check from PR #74. Diff against main's `admin-totp.ts` before copying.
3. Keep `AdminMfaGuard` on admin routes unchanged. Keep PR #70's diagnostic default-off.
4. No migration is expected (table and column exist in production per read-only inspection). Before enabling in any environment confirm the runtime role can write `adminMfaVerifiedAt`. Role/grant changes stay out of scope.

## 4. Test plan
- Existing: `apps/api/src/admin/admin-totp.spec.ts` (unit) and `apps/api/test/admin-mfa.e2e-spec.ts` (TOTP before admin APIs, one-time recovery codes).
- Add or verify: wrong code increments attempts and locks per account; session without `adminMfaVerifiedAt` gets 401; verified session passes and refreshes idle time; idle over 30 minutes gets 401; revoked session gets 401; recovery code works once; setup audit row has no secret; tampered stored secret fails (PR #74).
- Environment: disposable PostgreSQL built from root-schema migrations; run typecheck, lint, API unit tests and the e2e files above; also build the API as Vercel does, with the client generated from the root schema, to prove the original build failure is gone.
- Re-run dependent e2e suites (business-verification, catalogue); they failed on `4de4173` because of the stub.

## 5. Approval gate
Do not start until the Owner confirms (a) go-ahead to restore, (b) which schema generates the client, (c) the production runtime role can write `adminMfaVerifiedAt`.

## 6. Evidence update (2026-12-25, read-only; SELECTs and `git show` only)
- VERIFIED: production `UserSession."adminMfaVerifiedAt"` exists (`timestamptz`, nullable). Production `AdminMfa` has 7 columns (`userId`, `secretCiphertext`, `enabledAt`, `lastTotpStep`, `recoveryCodeHashes`, `createdAt`, `updatedAt`) with types, nullability and defaults equal to migration `20261218183000_admin_mfa_session_gate` and the root `prisma/schema.prisma` model. No table drift found. (A first aggregate query appeared to show `recoveryCodeHash`; that was name truncation in the aggregate, and a per-column query disproved it.)
- VERIFIED: both tables are owned by `postgres`, have RLS enabled, and grants exist only for `postgres` and `service_role` (including INSERT/UPDATE/SELECT on `adminMfaVerifiedAt`). `anon` and `authenticated` hold nothing.
- UNVERIFIED: which database role the production API connects as. Only `postgres` and `service_role` can write `adminMfaVerifiedAt`; if the API uses another role, writes would fail. The default-off diagnostic in PR #70 is the intended read-only way to answer this; it has not been deployed or run.
- VERIFIED (repo): `smartmart-ci.yml` always passes `--schema prisma/schema.prisma` (root). There is no `apps/api/prisma.config.ts`, and the root `prisma.config.ts` points at the root schema. `apps/api/vercel.json` runs plain `npx prisma generate` from `apps/api`, whose default is `apps/api/prisma/schema.prisma` (39 models, no `AdminMfa`; root has 40). This is consistent with, but does not prove, the cause hypothesis in section 2; the actual Vercel build log for smartmart-api is not accessible (the connected Vercel account does not hold that project).
- VERIFIED (CI, PR #78 run on 2026-12-24): the same 8 API e2e tests fail on a merge of main (`ab9c587`) with an unrelated change: 6 in `catalogue.e2e-spec.ts`, 1 in `admin-mfa.e2e-spec.ts`, 1 in `business-verification.e2e-spec.ts`.
- Still required before implementation: Owner approval, the Vercel build log or confirmation of the generate command, and the runtime role (via the diagnostic or the Owner).
