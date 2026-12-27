import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '../../auth/auth.guard.js';
import { RolesGuard } from '../../auth/roles.guard.js';
import { ROLES_KEY } from '../../auth/decorators/roles.decorator.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  DIAGNOSTIC_FLAG,
  RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_MS,
  RuntimeIdentityDiagnosticService,
} from './runtime-identity-diagnostic.service.js';
import { RuntimeIdentityDiagnosticController } from './runtime-identity-diagnostic.controller.js';

const sqlOf = (strings: TemplateStringsArray) => strings.join('?');
const PID = 4242;

/** Fake interactive-transaction client recording every statement. */
function fakeTx(overrides: { failSection?: RegExp; readOnly?: string; pidFor?: (sql: string) => number } = {}) {
  const executed: string[] = [];
  const queried: string[] = [];
  const tx = {
    $executeRaw: vi.fn(async (s: TemplateStringsArray) => { executed.push(sqlOf(s)); return 0; }),
    $queryRaw: vi.fn(async (s: TemplateStringsArray) => {
      const sql = sqlOf(s);
      queried.push(sql);
      const pid = overrides.pidFor?.(sql) ?? PID;
      if (overrides.failSection?.test(sql)) throw new Error('permission denied for relation pg_policies at host db.secret.example password=hunter2');
      if (/current_database/.test(sql)) {
        return [{ database_name: 'postgres', session_user_name: 'app_rt', current_user_name: 'app_rt',
          current_role_name: 'app_rt', backend_pid: pid, transaction_read_only: overrides.readOnly ?? 'on' }];
      }
      if (/FROM pg_roles/.test(sql) && /rolsuper/.test(sql)) {
        return [{ role_name: 'app_rt', rolsuper: false, rolbypassrls: false, rolinherit: true,
          rolcreaterole: false, rolcreatedb: false, rolcanlogin: true, backend_pid: pid }];
      }
      if (/pg_auth_members/.test(sql)) return [{ granted_role: 'readers', is_member: true, inherits_privileges: true, backend_pid: pid }];
      if (/has_column_privilege/.test(sql)) return [{ column_name: 'adminMfaVerifiedAt', can_select: true, can_update: true, backend_pid: pid }];
      if (/has_table_privilege/.test(sql)) {
        return [{ table_name: 'AdminMfa', owner: 'postgres', can_select: false, can_insert: false, can_update: false,
          can_delete: false, rls_enabled: true, rls_forced: false, backend_pid: pid }];
      }
      if (/pg_policies/.test(sql)) return [];
      return [];
    }),
  };
  return { tx, executed, queried };
}

function build(tx: ReturnType<typeof fakeTx>['tx'] | null, opts?: { reject?: Error }) {
  const transaction = vi.fn(async (fn: (t: unknown) => unknown) => {
    if (opts?.reject) throw opts.reject;
    return fn(tx);
  });
  const service = new RuntimeIdentityDiagnosticService({ $transaction: transaction } as unknown as PrismaService);
  return { service, transaction };
}

describe('RuntimeIdentityDiagnosticService', () => {
  const original = process.env[DIAGNOSTIC_FLAG];
  beforeEach(() => { process.env[DIAGNOSTIC_FLAG] = 'true'; });
  afterEach(() => {
    if (original === undefined) delete process.env[DIAGNOSTIC_FLAG]; else process.env[DIAGNOSTIC_FLAG] = original;
  });

  it.each([undefined, '', 'false', '0', 'yes', '1'])('is unavailable when the flag is %j and never opens a transaction', async (value) => {
    if (value === undefined) delete process.env[DIAGNOSTIC_FLAG]; else process.env[DIAGNOSTIC_FLAG] = value;
    const { service, transaction } = build(fakeTx().tx);
    await expect(service.run('admin-1')).rejects.toBeInstanceOf(NotFoundException);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('runs inside one transaction and sets READ ONLY before any query', async () => {
    const f = fakeTx();
    const { service, transaction } = build(f.tx);
    const result = await service.run('admin-1');
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(f.executed[0]).toMatch(/SET TRANSACTION READ ONLY/);
    expect(f.tx.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(f.tx.$queryRaw.mock.invocationCallOrder[0]);
    expect(result.readOnlyTransaction).toEqual({ requested: true, verified: true });
    expect(result.identity.currentUser).toBe('app_rt');
    expect(result.adminMfa).toMatchObject({ exists: true, owner: 'postgres', rowLevelSecurity: { enabled: true, forced: false } });
    expect(result.status).toBe('OK');
  });

  it('refuses to continue when read-only mode cannot be verified', async () => {
    const f = fakeTx({ readOnly: 'off' });
    const { service } = build(f.tx);
    await expect(service.run('admin-1')).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(f.queried).toHaveLength(1);
  });

  it('verifies every query ran on one backend and reports a limitation otherwise', async () => {
    const ok = await build(fakeTx().tx).service.run('a1');
    expect(ok.singleBackendConnection).toEqual({ verified: true, backendPid: PID });

    const f = fakeTx({ pidFor: (sql) => (/pg_auth_members/.test(sql) ? 1 : PID) });
    const bad = await build(f.tx).service.run('a2');
    expect(bad.singleBackendConnection.verified).toBe(false);
    expect(bad.limitations).toContainEqual({ section: 'connection', reason: 'queries_did_not_share_one_backend' });
    expect(bad.status).toBe('PARTIAL');
  });

  it('never changes role or session authorization and never touches MFA secrets', async () => {
    const f = fakeTx();
    await build(f.tx).service.run('admin-1');
    const all = [...f.executed, ...f.queried].join('\n');
    expect(all).not.toMatch(/\bSET\s+(SESSION\s+|LOCAL\s+)?(ROLE|SESSION\s+AUTHORIZATION)\b/i);
    expect(all).not.toMatch(/\bRESET\s+(ROLE|SESSION)/i);
    expect(all).not.toMatch(/secretCiphertext|recoveryCodeHashes|lastTotpStep/);
    expect(all).not.toMatch(/\bFROM\s+("?public"?\.)?"?AdminMfa"?/i); // no row reads
    // Every non-savepoint write statement is limited to transaction control.
    for (const s of f.executed) expect(s).toMatch(/^\s*(SET TRANSACTION READ ONLY|SAVEPOINT|RELEASE SAVEPOINT|ROLLBACK TO SAVEPOINT)/);
  });

  it('reports a denied catalog section as a limitation without fabricating values or leaking the error', async () => {
    const f = fakeTx({ failSection: /pg_policies/ });
    const result = await build(f.tx).service.run('admin-1');
    expect(result.limitations).toContainEqual({ section: 'policies', reason: 'catalog_unavailable_or_permission_denied' });
    expect(result.adminMfa).toMatchObject({ exists: true, policies: null });
    expect(result.status).toBe('PARTIAL');
    expect(f.executed.filter((s) => /ROLLBACK TO SAVEPOINT/.test(s))).toHaveLength(1);
    const json = JSON.stringify(result);
    expect(json).not.toMatch(/hunter2|db\.secret\.example|permission denied/);
  });

  it('turns database failures into a safe 503 with no SQL, host or credentials', async () => {
    const { service } = build(null, { reject: new Error('connect ECONNREFUSED postgresql://user:pw@db.example:5432/x') });
    const error = await service.run('admin-1').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect(JSON.stringify((error as HttpException).getResponse())).not.toMatch(/postgresql|pw@|ECONNREFUSED|SELECT/);
  });

  it('rate limits per admin within the window and recovers after it', () => {
    const { service } = build(fakeTx().tx);
    for (let i = 0; i < RATE_LIMIT_MAX; i++) service.assertWithinRateLimit('a', 1_000);
    expect(() => service.assertWithinRateLimit('a', 1_001)).toThrowError(expect.objectContaining({ status: 429 }));
    expect(() => service.assertWithinRateLimit('b', 1_001)).not.toThrow();
    expect(() => service.assertWithinRateLimit('a', 1_000 + RATE_LIMIT_WINDOW_MS + 1)).not.toThrow();
  });
});

describe('RuntimeIdentityDiagnosticController wiring', () => {
  it('requires the existing AuthGuard + RolesGuard with ADMIN only', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, RuntimeIdentityDiagnosticController) as unknown[];
    expect(guards).toEqual([AuthGuard, RolesGuard]);
    expect(new Reflector().get(ROLES_KEY, RuntimeIdentityDiagnosticController)).toEqual(['ADMIN']);
  });

  it('exposes a single POST route and no input parameters', () => {
    const proto = RuntimeIdentityDiagnosticController.prototype as unknown as { run: object };
    expect(Object.getOwnPropertyNames(RuntimeIdentityDiagnosticController.prototype).filter((n) => n !== 'constructor')).toEqual(['run']);
    expect(Reflect.getMetadata('method', proto.run)).toBe(1); // RequestMethod.POST
    expect(Reflect.getMetadata('path', proto.run)).toBe('runtime-identity');
    const params = Reflect.getMetadata('__routeArguments__', RuntimeIdentityDiagnosticController, 'run') as Record<string, { data?: unknown }>;
    // Only @Req and @Res; no @Body, @Query or @Param.
    expect(Object.keys(params).every((k) => /^(0|1):/.test(k))).toBe(true);
  });

  it('sets Cache-Control: no-store', async () => {
    const run = vi.fn().mockResolvedValue({ status: 'OK' });
    const controller = new RuntimeIdentityDiagnosticController({ run } as unknown as RuntimeIdentityDiagnosticService);
    const setHeader = vi.fn();
    await controller.run({ user: { id: 'a1' } } as never, { setHeader } as never);
    expect(setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(run).toHaveBeenCalledWith('a1');
  });
});
