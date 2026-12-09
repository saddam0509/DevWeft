// `devweft doctor` (ADR-032, ADR-023, ADR-035; deferred M1-03a/M1-05
// rendering). Runs with no server: renders the platform report (paths,
// warnings, registered checks, outbound destinations), the sandbox levels
// with honest reasons, and — only with `--bundle` — lists contents first
// then writes redacted local copies. Never modifies settings unless the
// user asked for a bundle; never uploads anything.

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { createSandboxBackend } from '../sandbox/index.ts';
import { createRedactor } from '../log/index.ts';
import { sanitize, jsonLine } from './render.ts';
import { EXIT_OK, EXIT_FAILURE } from './client.ts';
import type { CliIo } from './index.ts';

export interface DoctorOptions {
  roots: DataRoots;
  home?: string;
  bundle: boolean;
  json: boolean;
  cwd: string;
}

function repositoryPath(cwd: string): string | undefined {
  // The platform doctor warns about WSL2/network paths for repositories;
  // the CLI passes the invocation directory when it looks like a repo root.
  return existsSync(join(cwd, '.git')) ? cwd : undefined;
}

export async function runDoctor(options: DoctorOptions, io: CliIo): Promise<number> {
  const extraPaths = repositoryPath(options.cwd) ? [options.cwd] : [];
  const report = Platform.doctor({ env: process.env, home: options.home, extraPaths });

  if (!report.supported) {
    const message = report.refusal ?? 'unsupported platform';
    if (options.json) {
      io.stderr(`${jsonLine({ error: { code: 'unsupported-platform', message } })}\n`);
    } else {
      io.stdout(`devweft doctor\n\nUnsupported platform\n  ${sanitize(message)}\n`);
      io.stdout(`\nResolved paths:\n  config: ${report.paths.config}\n  data:   ${report.paths.data}\n  logs:   ${report.paths.logs}\n  cache:  ${report.paths.cache}\n`);
    }
    return EXIT_FAILURE;
  }

  const backend = createSandboxBackend();
  const levels = await backend.levels().catch(() => [] as Awaited<ReturnType<typeof backend.levels>>);

  let exitCode = EXIT_OK;
  const hasFail = report.checks.some((c) => c.status === 'fail');
  if (hasFail) exitCode = EXIT_FAILURE;

  if (options.json) {
    io.stdout(jsonLine({
      supported: true,
      paths: report.paths,
      warnings: report.warnings,
      checks: report.checks,
      sandboxLevels: levels.map((l) => ({ level: l.level, available: l.available, label: l.label, ...(l.reason ? { reason: l.reason } : {}) })),
      outboundDestinations: report.outboundDestinations,
    }) + '\n');
  } else {
    io.stdout('devweft doctor\n');
    io.stdout('\nPaths:\n');
    io.stdout(`  config: ${report.paths.config}\n`);
    io.stdout(`  data:   ${report.paths.data}\n`);
    io.stdout(`  logs:   ${report.paths.logs}\n`);
    io.stdout(`  cache:  ${report.paths.cache}\n`);
    if (report.warnings.length > 0) {
      io.stdout('\nWarnings:\n');
      for (const w of report.warnings) io.stdout(`  warning: ${sanitize(w)}\n`);
    }
    io.stdout('\nChecks:\n');
    if (report.checks.length === 0) io.stdout('  (none registered)\n');
    for (const check of report.checks) {
      io.stdout(`  ${check.id}: ${check.status} — ${sanitize(check.detail)}\n`);
    }
    io.stdout('\nSandbox levels:\n');
    for (const level of levels) {
      const state = level.available ? 'available' : `unavailable${level.reason ? `: ${level.reason}` : ''}`;
      io.stdout(`  ${level.label}: ${sanitize(state)}\n`);
    }
    io.stdout('\nOutbound destinations:\n');
    if (report.outboundDestinations.length === 0) io.stdout('  (none configured)\n');
    for (const dest of report.outboundDestinations) io.stdout(`  ${sanitize(dest)}\n`);
  }

  if (options.bundle && !options.json) {
    const code = await writeBundle(options.roots, io);
    if (code !== EXIT_OK) return code;
  } else if (options.bundle && options.json) {
    const code = await writeBundle(options.roots, io, true);
    if (code !== EXIT_OK) return code;
  }

  return exitCode;
}

async function writeBundle(roots: DataRoots, io: CliIo, json = false): Promise<number> {
  const redactor = createRedactor();
  const tokenPath = join(roots.config, 'api-token');
  if (existsSync(tokenPath)) {
    try { redactor.registerSecret(readFileSync(tokenPath, 'utf8').trim()); } catch { /* best effort */ }
  }
  const bundleRoot = join(roots.data, 'support-bundle');
  const included: Array<{ source: string; dest: string }> = [];

  const logFiles: string[] = [];
  const ctrlLog = join(roots.logs, 'controller.jsonl');
  if (existsSync(ctrlLog)) logFiles.push(ctrlLog);
  const tasksRoot = join(roots.logs, 'tasks');
  if (existsSync(tasksRoot)) {
    for (const task of readdirSync(tasksRoot)) {
      const dir = join(tasksRoot, task);
      try {
        if (!statSync(dir).isDirectory()) continue;
        for (const f of readdirSync(dir)) {
          if (f.endsWith('.log')) logFiles.push(join(dir, f));
        }
      } catch { /* unreadable task dir: skip */ }
    }
  }
  for (const file of logFiles) {
    const rel = file.slice(roots.logs.length).replace(/^[/\\]/, '');
    included.push({ source: file, dest: join(bundleRoot, 'logs', rel) });
  }
  const configFile = join(roots.config, 'config.json');
  if (existsSync(configFile)) {
    included.push({ source: configFile, dest: join(bundleRoot, 'config', 'config.json') });
  }

  // List first (living scenario), then write.
  if (json) {
    io.stdout(jsonLine({ bundle: { files: included.map((i) => i.source) } }) + '\n');
  } else {
    io.stdout('\nSupport bundle contents:\n');
    for (const item of included) io.stdout(`  ${item.source}\n`);
    if (included.length === 0) io.stdout('  (no log or config files found)\n');
  }

  for (const item of included) {
    mkdirSync(join(item.dest, '..'), { recursive: true });
    const raw = readFileSync(item.source, 'utf8');
    writeFileSync(item.dest, redactor.redact(raw), { mode: 0o600 });
  }
  mkdirSync(bundleRoot, { recursive: true });
  if (!json) io.stdout(`wrote support bundle to ${bundleRoot} (${included.length} file(s))\n`);
  return EXIT_OK;
}
