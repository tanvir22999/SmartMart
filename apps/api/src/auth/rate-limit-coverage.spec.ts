import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_ROOT = resolve(import.meta.dirname, '..');

function findControllers(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === 'generated') continue;
      results.push(...findControllers(full));
    } else if (entry.endsWith('.controller.ts')) {
      results.push(full);
    }
  }
  return results.sort();
}

describe('NFR-SEC-04 route policy coverage', () => {
  it('assigns an explicit @RateLimit policy to every controller handler', () => {
    const missing: string[] = [];
    const protectedPublicReads: string[] = [];
    const controllers = findControllers(SRC_ROOT);
    expect(controllers.length).toBeGreaterThanOrEqual(22);

    for (const file of controllers) {
      const rel = relative(SRC_ROOT, file).replaceAll('\\', '/');
      const lines = readFileSync(file, 'utf8').split(/\r?\n/);

      let classPolicy: string | null = null;
      let classGuarded = false;
      let pendingMethodPolicy: string | null = null;
      let pendingHttp: string | null = null;
      let inClass = false;

      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i].trim();

        if (line.startsWith('@Controller(')) {
          classPolicy = null;
          classGuarded = false;
          inClass = false;
          pendingMethodPolicy = null;
          pendingHttp = null;
        }
        const rlMatch = line.match(/@RateLimit\('([A-Z_]+)'\)/);
        if (rlMatch) {
          if (!inClass) classPolicy = rlMatch[1];
          else pendingMethodPolicy = rlMatch[1];
        }
        if (!inClass && line.includes('@UseGuards(')) {
          classGuarded = true;
        }
        if (line.startsWith('export class ')) {
          inClass = true;
          continue;
        }

        if (inClass) {
          const httpMatch = line.match(/^@(Get|Post|Put|Patch|Delete)\(([^)]*)\)/);
          if (httpMatch) {
            pendingHttp = `${httpMatch[1].toUpperCase()} ${httpMatch[2] || '/'}`;
          }
          if (pendingHttp && /^(async\s+)?[a-zA-Z0-9_]+\s*\(/.test(line)) {
            const effective = pendingMethodPolicy ?? classPolicy;
            if (!effective) {
              missing.push(`${rel}:${i + 1} (${pendingHttp})`);
            }
            if (classGuarded && pendingHttp.startsWith('GET ') && effective === 'PUBLIC_READ') {
              protectedPublicReads.push(`${rel}:${i + 1} (${pendingHttp})`);
            }
            pendingHttp = null;
            pendingMethodPolicy = null;
          }
        }
      }
    }

    expect(missing).toEqual([]);
    expect(protectedPublicReads).toEqual([]);
  });

  it('classifies POST /compare as PUBLIC_READ rather than USER_WRITE', () => {
    const content = readFileSync(
      join(SRC_ROOT, 'catalogue', 'public-catalogue.controller.ts'),
      'utf8',
    );
    expect(content).toContain("@RateLimit('PUBLIC_READ')");
    expect(content).toContain("@Post('compare')");
    expect(content).not.toContain("@RateLimit('USER_WRITE')");
  });
});
