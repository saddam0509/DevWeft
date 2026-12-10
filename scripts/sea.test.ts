// SEA packaging checks (M6-06; ADR-016, ADR-020).
//
// The pure decisions — platform support, the Node 26 `--build-sea` path, the
// sea-config shape, SHA-256 rendering, and the CI/smoke wiring — run with no
// installed packages and no network. The end-to-end build test runs only when
// Vite and a Node 26 binary are present; otherwise it skips with a reason, so
// `npm test` stays install-free (repository-build).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SEA_CONFIG_NAME,
  SEA_ENTRY_REL,
  SEA_OUT_DIR_REL,
  SEA_SHA256SUMS_NAME,
  buildSeaConfig,
  checksumLine,
  isSeaSupported,
  seaPlatformName,
  seaUnsupportedReason,
} from './sea.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PKG = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { scripts?: Record<string, string> };

test('sea config is the ES-module shape ADR-020 requires', () => {
  const cfg = buildSeaConfig('/repo/dist/devweft.mjs', '/repo/dist/devweft');
  assert.deepEqual(cfg, {
    main: '/repo/dist/devweft.mjs',
    output: '/repo/dist/devweft',
    mainFormat: 'module',
    disableExperimentalSEAWarning: true,
  });
});

test('sea artifact names are deterministic and fixed', () => {
  assert.equal(SEA_CONFIG_NAME, 'sea-config.json');
  assert.equal(SEA_SHA256SUMS_NAME, 'SHA256SUMS');
  assert.equal(SEA_OUT_DIR_REL, 'dist');
  assert.equal(SEA_ENTRY_REL, 'packages/devweft/src/main.ts');
});

test('checksum line is "<sha256>  <name>" in the release-gate format', () => {
  const content = Buffer.from('artefact-bytes');
  const expected = `${createHash('sha256').update(content).digest('hex')}  devweft\n`;
  assert.equal(checksumLine('devweft', content), expected);
});

test('supported platforms: linux, win32 and darwin/arm64; darwin x64 falls back to npm', () => {
  assert.equal(isSeaSupported({ platform: 'linux', arch: 'x64' }), true);
  assert.equal(isSeaSupported({ platform: 'linux', arch: 'arm64' }), true);
  assert.equal(isSeaSupported({ platform: 'win32', arch: 'x64' }), true);
  assert.equal(isSeaSupported({ platform: 'darwin', arch: 'arm64' }), true);
  assert.equal(isSeaSupported({ platform: 'darwin', arch: 'x64' }), false);
  assert.equal(isSeaSupported({ platform: 'freebsd', arch: 'x64' }), false);
  assert.equal(seaPlatformName({ platform: 'darwin', arch: 'arm64' }), 'macos-arm64');
  assert.equal(seaPlatformName({ platform: 'win32', arch: 'x64' }), 'windows-x64');
  assert.equal(seaPlatformName({ platform: 'linux', arch: 'x64' }), 'linux-x64');
});

test('unsupported platform reports the npm fallback, never a partial build', () => {
  assert.match(seaUnsupportedReason({ platform: 'darwin', arch: 'x64' }), /npm package/);
  assert.match(seaUnsupportedReason({ platform: 'darwin', arch: 'x64' }), /macOS x64/);
  assert.match(seaUnsupportedReason({ platform: 'freebsd', arch: 'x64' }), /freebsd\/x64/);
});

test('npm run sea is wired to the sea script', () => {
  assert.equal(PKG.scripts?.sea, 'node scripts/sea.ts');
});

test('CI has a sea job that builds on Node 26 and smoke-tests without uploading', () => {
  const yml = readFileSync(join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
  const job = yml.slice(yml.indexOf('\n  sea:'));
  assert.ok(job.length > 0, 'expected a sea job in ci.yml');
  assert.match(job, /node-version:\s*['"]?26\b/);
  assert.match(job, /npm run sea\b/);
  assert.match(job, /--version/);
  assert.match(job, /doctor --json/);
  assert.doesNotMatch(job, /upload-artifact/, 'the sea job must upload nothing');
});

test('the sea build smoke test passes end to end when Vite and Node 26 are present', (t) => {
  const viteBin = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  if (!existsSync(viteBin)) {
    t.skip('vite is not installed; run `npm ci` to enable the SEA build test');
    return;
  }
  const node26 = process.env.DEVWEFT_SEA_NODE ?? join(dirname(process.execPath), '..', 'bin', 'node');
  const probe = spawnSync(node26, ['--version'], { encoding: 'utf8' });
  const versionLine = (probe.stdout ?? '').trim();
  const major = Number.parseInt(versionLine.replace(/^v/, '').split('.')[0] ?? '', 10);
  if (probe.status !== 0 || !(major >= 26)) {
    t.skip(`Node 26 not available (found ${versionLine || 'none'}); set DEVWEFT_SEA_NODE to a Node 26 binary`);
    return;
  }
  const outDir = mkdtempSync(join(tmpdir(), 'devweft-sea-test-'));
  try {
    const build = spawnSync(
      process.execPath,
      [join(ROOT, 'scripts', 'sea.ts'), '--out', outDir, '--node', node26],
      { cwd: ROOT, encoding: 'utf8', timeout: 300_000 },
    );
    assert.equal(build.status, 0, `${build.stdout}\n${build.stderr}`);
    const binName = process.platform === 'win32' ? 'devweft.exe' : 'devweft';
    const bin = join(outDir, binName);
    assert.ok(existsSync(bin), `expected SEA binary at ${bin}`);
    const sums = readFileSync(join(outDir, 'SHA256SUMS'), 'utf8');
    assert.match(sums, /^[0-9a-f]{64}  \S+\n$/, sums);
    const version = spawnSync(bin, ['version'], { encoding: 'utf8' });
    assert.equal(version.status, 0, version.stderr);
    assert.match(version.stdout ?? '', /devweft \d/);
    const doctor = spawnSync(bin, ['doctor', '--json'], { encoding: 'utf8' });
    assert.equal(doctor.status, 0, doctor.stderr);
    const parsed = JSON.parse((doctor.stdout ?? '').trim()) as Record<string, unknown>;
    assert.equal(parsed.supported, true);
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});
