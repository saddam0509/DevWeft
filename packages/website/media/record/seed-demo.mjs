// Deterministic demo seeding for website recordings (website-v2-story 4.1).
//
// Thin wrapper over the existing demo seeder (scripts/demo/seed.ts, R-U06):
// the demo project data is NOT duplicated here. Same seed + fixed epoch
// reproduce identical ids, timestamps and counts (42 tasks across three
// projects, all lifecycle statuses) through the real public paths.
//
//   node seed-demo.mjs [--home <dir>] [--force] [--dry-run]
//
// Default behaviour is the real seed into a scratch home under the OS temp
// dir. `--dry-run` prints exactly what would run and writes nothing.
// Refuses homes inside this repository and (via seed.ts) relative paths,
// live platform homes and non-empty homes without --force. No network, no
// model calls, no credentials: the seeder writes fake demo identities only.
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SEED = 1;
/** Fixed demo window start (matches seed.ts DEFAULT_EPOCH). */
export const EPOCH = '2026-12-15T08:00:00Z';

const recordDir = resolve(fileURLToPath(new URL('.', import.meta.url)));
const repoRoot = resolve(recordDir, '..', '..', '..', '..');

export function defaultHome() {
  return join(tmpdir(), 'devweft-website-media-home');
}

export function seedCommand(home, { force = false } = {}) {
  const args = [join(repoRoot, 'scripts', 'demo', 'seed.ts'), '--home', home, '--seed', String(SEED), '--epoch', EPOCH];
  if (force) args.push('--force');
  return { file: process.execPath, args };
}

/** Guard: the demo home must be absolute and outside the repository. */
export function checkHome(home) {
  if (!isAbsolute(home)) return `demo home must be an absolute path, got "${home}"`;
  const rel = relative(repoRoot, resolve(home));
  if (rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))) {
    return `demo home "${home}" is inside the repository; recordings seed scratch homes under the OS temp dir only`;
  }
  return null;
}

export function usage() {
  return [
    'Usage: node seed-demo.mjs [--home <dir>] [--force] [--dry-run]',
    `Seeds a disposable demo DEVWEFT_HOME (seed ${SEED}, epoch ${EPOCH}) via scripts/demo/seed.ts.`,
    'Default home: <tmpdir>/devweft-website-media-home. --dry-run writes nothing.',
  ].join('\n');
}

export function parseArgs(argv) {
  const opts = { home: defaultHome(), force: false, dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--home') {
      const v = argv[++i];
      if (v === undefined) return { error: '--home needs a value' };
      opts.home = v;
    } else if (arg === '--force') {
      opts.force = true;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else {
      return { error: `unknown argument "${arg}"` };
    }
  }
  return opts;
}

export function main(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  if (opts.error) {
    process.stderr.write(`seed-demo: ${opts.error}\n${usage()}\n`);
    return 2;
  }
  if (opts.help) {
    process.stdout.write(`${usage()}\n`);
    return 0;
  }
  const homeError = checkHome(opts.home);
  if (homeError) {
    process.stderr.write(`seed-demo: ${homeError}\n`);
    return 2;
  }
  const { file, args } = seedCommand(opts.home, { force: opts.force });
  const rendered = `${file} ${args.join(' ')}`;
  if (opts.dryRun) {
    process.stdout.write(`dry-run: would run: ${rendered}\n`);
    process.stdout.write(`dry-run: home ${opts.home} (seed ${SEED}, epoch ${EPOCH}); nothing written\n`);
    process.stdout.write(`then serve with: DEVWEFT_HOME=${opts.home} ${process.execPath} ${join(repoRoot, 'packages', 'devweft', 'src', 'main.ts')} serve --port 0\n`);
    return 0;
  }
  const res = spawnSync(file, args, { encoding: 'utf8', env: process.env });
  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  if (res.status !== 0) {
    process.stderr.write(`seed-demo: seeder exited ${res.status ?? 'without a code'}\n`);
    return res.status ?? 1;
  }
  process.stdout.write(`seed-demo: demo home ready at ${opts.home}\n`);
  return 0;
}

const invokedAsScript =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedAsScript) {
  process.exitCode = main();
}
