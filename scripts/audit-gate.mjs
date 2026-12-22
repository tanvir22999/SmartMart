#!/usr/bin/env node
// CI dependency-audit gate: fails on any high/critical advisory EXCEPT the explicitly
// listed, time-boxed exceptions below. Usage: node scripts/audit-gate.mjs <dir> [<dir> ...]
import { spawnSync } from 'node:child_process';

// TEMPORARY EXCEPTIONS (Owner-approved 2026-12-22). Remove each entry once upstream patches land
// (re-run `npm audit` after upgrading prisma / @prisma/config; delete the entry when it no longer appears).
// Both are transitive dependencies of the Prisma CLI / @prisma/config. Their vulnerable code paths are not
// used by SmartMart: the app talks to PostgreSQL through @prisma/adapter-pg (no MySQL server or driver use),
// and `effect` is used only by Prisma's config loader. Note: they ARE present in the installed production
// dependency tree (via @prisma/client -> prisma), so this is an accepted-risk exception, not an "unshipped" one.
const ALLOWED = new Map([
  ['ghsa-f763-mv98-7rv9', 'mysql2 SQL injection under NO_BACKSLASH_ESCAPES (via prisma; MySQL not used)'],
  ['ghsa-7589-6fvf-x4pw', 'effect ReDoS in Schema.TemplateLiteral (via @prisma/config; CLI config loading only)'],
]);

const ghsa = (url) => /GHSA-[0-9a-z-]+/i.exec(url ?? '')?.[0]?.toLowerCase();

let failed = false;
for (const dir of process.argv.slice(2)) {
  const run = spawnSync('npm', ['audit', '--json', '--audit-level=high'], { cwd: dir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  let report;
  try {
    report = JSON.parse(run.stdout);
  } catch {
    console.error(`[audit-gate] ${dir}: could not parse npm audit output (exit ${run.status}).\n${run.stderr}`);
    failed = true;
    continue;
  }
  if (report.error) {
    console.error(`[audit-gate] ${dir}: npm audit error: ${report.error.summary ?? JSON.stringify(report.error)}`);
    failed = true;
    continue;
  }
  const blocking = [];
  const excepted = new Set();
  for (const [name, vuln] of Object.entries(report.vulnerabilities ?? {})) {
    for (const via of vuln.via) {
      if (typeof via === 'string' || !['high', 'critical'].includes(via.severity)) continue;
      const id = ghsa(via.url);
      if (id && ALLOWED.has(id)) excepted.add(id);
      else blocking.push(`${name}: ${via.title} (${via.url ?? 'no advisory url'})`);
    }
  }
  for (const id of excepted) console.log(`[audit-gate] ${dir}: EXCEPTED ${id} - ${ALLOWED.get(id)}`);
  if (blocking.length) {
    failed = true;
    console.error(`[audit-gate] ${dir}: ${blocking.length} blocking high/critical advisory(ies):`);
    for (const line of blocking) console.error(`  - ${line}`);
  } else {
    console.log(`[audit-gate] ${dir}: PASS (no non-excepted high/critical advisories)`);
  }
}
process.exit(failed ? 1 : 0);
