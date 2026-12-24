// TEMPORARY: read-only production Prisma runtime identity diagnostic.
// Remove after the Owner's investigation (see docs/ADMIN_MFA_RUNTIME_DIAGNOSTIC.md).
import {
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

export const DIAGNOSTIC_FLAG = 'ADMIN_MFA_RUNTIME_DIAGNOSTIC_ENABLED';
export const RATE_LIMIT_MAX = 5;
export const RATE_LIMIT_WINDOW_MS = 60_000;

type Limitation = { section: string; reason: string };
type Row = Record<string, unknown>;

/** Structural subset of the Prisma interactive-transaction client we use. */
type DiagnosticTx = {
  $executeRaw(query: TemplateStringsArray, ...values: unknown[]): Promise<unknown>;
  $queryRaw<T = Row[]>(query: TemplateStringsArray, ...values: unknown[]): Promise<T>;
};

const asBool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null);
const asText = (v: unknown): string | null => (typeof v === 'string' ? v : null);

@Injectable()
export class RuntimeIdentityDiagnosticService {
  private readonly hits = new Map<string, number[]>();

  constructor(private readonly prisma: PrismaService) {}

  /** Only the exact (case-insensitive) value "true" enables the diagnostic. */
  isEnabled(): boolean {
    return (process.env[DIAGNOSTIC_FLAG] ?? '').trim().toLowerCase() === 'true';
  }

  /** In-memory, per-instance fixed window. Nothing is persisted. */
  assertWithinRateLimit(adminId: string, now = Date.now()): void {
    const recent = (this.hits.get(adminId) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
    if (recent.length >= RATE_LIMIT_MAX) {
      this.hits.set(adminId, recent);
      throw new HttpException('Too many diagnostic requests. Try again later.', HttpStatus.TOO_MANY_REQUESTS);
    }
    recent.push(now);
    this.hits.set(adminId, recent);
    if (this.hits.size > 1000) {
      for (const [key, times] of this.hits) {
        if (times.every((t) => now - t >= RATE_LIMIT_WINDOW_MS)) this.hits.delete(key);
      }
    }
  }

  async run(adminId: string) {
    if (!this.isEnabled()) throw new NotFoundException();
    this.assertWithinRateLimit(adminId);
    try {
      return await this.prisma.$transaction(
        (tx) => this.inspect(tx as unknown as DiagnosticTx),
        { maxWait: 5_000, timeout: 15_000 },
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      // Never surface raw SQL errors, stack traces or connection details.
      throw new ServiceUnavailableException('The diagnostic could not be completed.');
    }
  }

  private async inspect(tx: DiagnosticTx) {
    // Must be the first statement of the transaction.
    await tx.$executeRaw`SET TRANSACTION READ ONLY`;

    const limitations: Limitation[] = [];
    const pids: unknown[] = [];

    const identityRows = await tx.$queryRaw<Row[]>`
      SELECT current_database()::text AS database_name,
             session_user::text AS session_user_name,
             current_user::text AS current_user_name,
             current_role::text AS current_role_name,
             pg_backend_pid() AS backend_pid,
             current_setting('transaction_read_only') AS transaction_read_only`;
    const identity = identityRows[0];
    if (!identity || identity.transaction_read_only !== 'on') {
      // Read-only enforcement could not be verified: refuse to continue.
      throw new ServiceUnavailableException('The diagnostic could not be completed.');
    }
    pids.push(identity.backend_pid);

    // Each section runs behind a savepoint so a missing catalog privilege is
    // reported as a limitation instead of aborting or being fabricated.
    const section = async <T>(name: string, fn: () => Promise<T>): Promise<T | null> => {
      await tx.$executeRaw`SAVEPOINT diagnostic_section`;
      try {
        const value = await fn();
        await tx.$executeRaw`RELEASE SAVEPOINT diagnostic_section`;
        return value;
      } catch {
        await tx.$executeRaw`ROLLBACK TO SAVEPOINT diagnostic_section`;
        await tx.$executeRaw`RELEASE SAVEPOINT diagnostic_section`;
        limitations.push({ section: name, reason: 'catalog_unavailable_or_permission_denied' });
        return null;
      }
    };
    const track = (rows: Row[]) => {
      for (const r of rows) pids.push(r.backend_pid);
      return rows;
    };

    // pg_roles never exposes password hashes.
    const roleAttributes = await section('roleAttributes', async () =>
      track(await tx.$queryRaw<Row[]>`
        SELECT rolname::text AS role_name, rolsuper, rolbypassrls, rolinherit,
               rolcreaterole, rolcreatedb, rolcanlogin, pg_backend_pid() AS backend_pid
        FROM pg_roles
        WHERE rolname IN (current_user, session_user)
        ORDER BY rolname`),
    );

    // Direct memberships of the effective role only. pg_has_role answers
    // whether the membership is actually effective; a name alone proves nothing.
    const roleMemberships = await section('roleMemberships', async () =>
      track(await tx.$queryRaw<Row[]>`
        SELECT g.rolname::text AS granted_role,
               pg_has_role(current_user, g.oid, 'MEMBER') AS is_member,
               pg_has_role(current_user, g.oid, 'USAGE') AS inherits_privileges,
               pg_backend_pid() AS backend_pid
        FROM pg_auth_members am
        JOIN pg_roles g ON g.oid = am.roleid
        JOIN pg_roles m ON m.oid = am.member
        WHERE m.rolname = current_user
        ORDER BY g.rolname
        LIMIT 50`),
    );

    // Catalog metadata and privilege-check functions only; no table rows.
    const tables = await section('tables', async () =>
      track(await tx.$queryRaw<Row[]>`
        SELECT c.relname::text AS table_name,
               pg_get_userbyid(c.relowner)::text AS owner,
               has_table_privilege(current_user, c.oid, 'SELECT') AS can_select,
               has_table_privilege(current_user, c.oid, 'INSERT') AS can_insert,
               has_table_privilege(current_user, c.oid, 'UPDATE') AS can_update,
               has_table_privilege(current_user, c.oid, 'DELETE') AS can_delete,
               c.relrowsecurity AS rls_enabled,
               c.relforcerowsecurity AS rls_forced,
               pg_backend_pid() AS backend_pid
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
          AND c.relname IN ('AdminMfa', 'UserSession')
        ORDER BY c.relname`),
    );

    const sessionColumn = await section('userSessionColumn', async () =>
      track(await tx.$queryRaw<Row[]>`
        SELECT a.attname::text AS column_name,
               has_column_privilege(current_user, c.oid, a.attnum, 'SELECT') AS can_select,
               has_column_privilege(current_user, c.oid, a.attnum, 'UPDATE') AS can_update,
               pg_backend_pid() AS backend_pid
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        JOIN pg_attribute a ON a.attrelid = c.oid
        WHERE n.nspname = 'public' AND c.relname = 'UserSession'
          AND a.attname = 'adminMfaVerifiedAt' AND NOT a.attisdropped`),
    );

    // Policy names/commands/roles only; expressions are deliberately omitted.
    const policies = await section('policies', async () =>
      track(await tx.$queryRaw<Row[]>`
        SELECT tablename::text AS table_name, policyname::text AS policy_name,
               cmd::text AS command, permissive::text AS permissive,
               array_to_string(roles, ',') AS roles, pg_backend_pid() AS backend_pid
        FROM pg_policies
        WHERE schemaname = 'public' AND tablename IN ('AdminMfa', 'UserSession')
        ORDER BY tablename, policyname`),
    );

    const singleBackend = pids.every((pid) => pid === pids[0]);
    if (!singleBackend) {
      limitations.push({ section: 'connection', reason: 'queries_did_not_share_one_backend' });
    }

    const found = (name: string) => (tables ?? []).find((t) => t.table_name === name);
    const describeTable = (name: string) => {
      if (tables === null) return null; // limitation already recorded
      const t = found(name);
      if (!t) return { exists: false as const };
      return {
        exists: true as const,
        owner: asText(t.owner),
        privileges: {
          select: asBool(t.can_select),
          insert: asBool(t.can_insert),
          update: asBool(t.can_update),
          delete: asBool(t.can_delete),
        },
        rowLevelSecurity: { enabled: asBool(t.rls_enabled), forced: asBool(t.rls_forced) },
        policies:
          policies === null
            ? null
            : policies
                .filter((p) => p.table_name === name)
                .map((p) => ({
                  name: asText(p.policy_name),
                  command: asText(p.command),
                  permissive: asText(p.permissive),
                  roles: asText(p.roles),
                })),
      };
    };

    const notes = [
      'Role memberships list direct memberships visible to this role only; a role name alone does not prove it is usable.',
      'Describes this runtime connection only, not other pool connections or other hosts.',
    ];

    return {
      status: limitations.length > 0 ? ('PARTIAL' as const) : ('OK' as const),
      generatedAt: new Date().toISOString(),
      readOnlyTransaction: { requested: true, verified: true },
      singleBackendConnection: { verified: singleBackend, backendPid: identity.backend_pid },
      identity: {
        database: asText(identity.database_name),
        sessionUser: asText(identity.session_user_name),
        currentUser: asText(identity.current_user_name),
        currentRole: asText(identity.current_role_name),
      },
      roleAttributes: (roleAttributes ?? []).map((r) => ({
        role: asText(r.role_name),
        superuser: asBool(r.rolsuper),
        bypassRls: asBool(r.rolbypassrls),
        inherit: asBool(r.rolinherit),
        createRole: asBool(r.rolcreaterole),
        createDb: asBool(r.rolcreatedb),
        canLogin: asBool(r.rolcanlogin),
      })),
      roleMemberships:
        roleMemberships === null
          ? null
          : roleMemberships.map((r) => ({
              grantedRole: asText(r.granted_role),
              isMember: asBool(r.is_member),
              inheritsPrivileges: asBool(r.inherits_privileges),
            })),
      adminMfa: describeTable('AdminMfa'),
      userSession: {
        table: describeTable('UserSession'),
        adminMfaVerifiedAtColumn:
          sessionColumn === null
            ? null
            : sessionColumn[0]
              ? {
                  exists: true as const,
                  canSelect: asBool(sessionColumn[0].can_select),
                  canUpdate: asBool(sessionColumn[0].can_update),
                }
              : { exists: false as const },
      },
      limitations,
      notes,
    };
  }
}
