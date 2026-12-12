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
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SEA_CONFIG_NAME,
  SEA_ENTRY_REL,
  SEA_NOTICES_ASSET_KEY,
  SEA_NOTICES_REL,
  SEA_OUT_DIR_REL,
  SEA_SHA256SUMS_NAME,
  SEA_WEB_DIST_REL,
  buildSeaConfig,
  buildSea,
  checksumLine,
  collectWebDistAssets,
  isSeaSupported,
  noticesAssetFor,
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
  assert.equal(SEA_WEB_DIST_REL, 'packages/web/dist');
  assert.equal(SEA_NOTICES_ASSET_KEY, 'THIRD-PARTY-NOTICES.md');
  assert.equal(SEA_NOTICES_REL, 'THIRD-PARTY-NOTICES.md');
});

test('the notices asset maps the stable key to the root notices file (app-e2e-sea-licences-notices-embed)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-sea-notices-'));
  try {
    writeFileSync(join(dir, SEA_NOTICES_REL), '# Third-party notices\n');
    const asset = noticesAssetFor(dir);
    assert.deepEqual(asset, { 'THIRD-PARTY-NOTICES.md': join(dir, SEA_NOTICES_REL) });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the notices asset is absent when the file is missing — the build then refuses, writing no artefact', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-sea-notices-'));
  try {
    assert.deepEqual(noticesAssetFor(dir), {});
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the SEA build refuses when the notices file cannot be located (no executable, no checksums)', (t) => {
  // A build root with no THIRD-PARTY-NOTICES.md is refused before any
  // artefact is written, naming the missing input.
  const node26 = process.env.DEVWEFT_SEA_NODE ?? join(dirname(process.execPath), '..', 'bin', 'node');
  const probe = spawnSync(node26, ['--version'], { encoding: 'utf8' });
  const versionLine = (probe.stdout ?? '').trim();
  const major = Number.parseInt(versionLine.replace(/^v/, '').split('.')[0] ?? '', 10);
  if (probe.status !== 0 || !(major >= 26)) {
    t.skip(`Node 26 not available (found ${versionLine || 'none'}); set DEVWEFT_SEA_NODE to a Node 26 binary`);
    return;
  }
  const viteBin = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  if (!existsSync(viteBin)) {
    t.skip('vite is not installed; run `npm ci` to enable the SEA build test');
    return;
  }
  const seed = mkdtempSync(join(tmpdir(), 'devweft-sea-refuse-'));
  try {
    // A minimal build root: CLI entry present, notices file absent.
    const root = join(seed, 'root');
    mkdirSync(join(root, 'packages', 'devweft', 'src'), { recursive: true });
    writeFileSync(join(root, SEA_ENTRY_REL), 'export {};\n');
    const outDir = join(seed, 'out');
    const webDir = join(root, 'packages', 'web');
    const result = buildSea(root, outDir, node26, viteBin, { platform: 'linux', arch: 'x64' }, { webDir, webViteBin: viteBin });
    assert.equal(result.status, 2);
    assert.match(result.output, /THIRD-PARTY-NOTICES\.md/);
    assert.equal(existsSync(join(outDir, 'devweft')), false);
    assert.equal(existsSync(join(outDir, 'devweft.exe')), false);
    assert.equal(existsSync(join(outDir, SEA_SHA256SUMS_NAME)), false);
  } finally {
    rmSync(seed, { recursive: true, force: true });
  }
});

test('sea config carries a sorted assets dictionary only when assets are given', () => {
  const withAssets = buildSeaConfig('/repo/dist/devweft.mjs', '/repo/dist/devweft', {
    'assets/index-AbC123.js': '/repo/packages/web/dist/assets/index-AbC123.js',
    'index.html': '/repo/packages/web/dist/index.html',
  });
  assert.deepEqual(withAssets.assets, {
    'assets/index-AbC123.js': '/repo/packages/web/dist/assets/index-AbC123.js',
    'index.html': '/repo/packages/web/dist/index.html',
  });
  assert.deepEqual(Object.keys(withAssets.assets ?? {}), ['assets/index-AbC123.js', 'index.html']);
  const without = buildSeaConfig('/repo/dist/devweft.mjs', '/repo/dist/devweft');
  assert.equal('assets' in without, false);
});

test('the dist walk returns sorted POSIX keys and excludes dot-directories', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-sea-dist-'));
  try {
    const dist = join(dir, 'dist');
    mkdirSync(join(dist, 'assets'), { recursive: true });
    mkdirSync(join(dist, '.vite'), { recursive: true });
    mkdirSync(join(dist, 'assets', '.hidden'), { recursive: true });
    writeFileSync(join(dist, 'index.html'), '<title>DevWeft</title>\n');
    writeFileSync(join(dist, 'assets', 'index-AbC123.js'), 'console.log(1);\n');
    writeFileSync(join(dist, 'assets', 'app-Css987.css'), 'body{}\n');
    writeFileSync(join(dist, '.vite', 'bundled-packages.json'), '{"packages":[]}\n');
    writeFileSync(join(dist, 'assets', '.hidden', 'secret.js'), 'nope\n');
    const assets = collectWebDistAssets(dist);
    assert.deepEqual(Object.keys(assets), [
      'assets/app-Css987.css',
      'assets/index-AbC123.js',
      'index.html',
    ]);
    assert.equal(assets['index.html'], join(dist, 'index.html'));
    assert.equal(assets['assets/index-AbC123.js'], join(dist, 'assets', 'index-AbC123.js'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the dist walk returns {} for a missing or empty dist', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-sea-dist-'));
  try {
    assert.deepEqual(collectWebDistAssets(join(dir, 'no-such-dist')), {});
    const empty = join(dir, 'empty');
    mkdirSync(empty, { recursive: true });
    assert.deepEqual(collectWebDistAssets(empty), {});
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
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

test('the packaged binary alone serves the embedded web UI (binary copied to an empty dir)', async (t) => {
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
  const { spawn } = await import('node:child_process');
  const { copyFileSync } = await import('node:fs');
  const outDir = mkdtempSync(join(tmpdir(), 'devweft-sea-test-'));
  const aloneDir = mkdtempSync(join(tmpdir(), 'devweft-sea-alone-'));
  const home = mkdtempSync(join(tmpdir(), 'devweft-sea-home-'));
  let child: ReturnType<typeof spawn> | undefined;
  let exited: number | null = null;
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
    const cfg = JSON.parse(readFileSync(join(outDir, SEA_CONFIG_NAME), 'utf8')) as { assets?: Record<string, string> };
    assert.ok(cfg.assets && 'index.html' in cfg.assets, 'sea-config must embed the web UI assets');
    assert.equal(cfg.assets?.[SEA_NOTICES_ASSET_KEY], join(ROOT, SEA_NOTICES_REL), 'sea-config must embed the shipped notices file');
    // The binary alone: copy it into an empty directory (no packages/web/dist beside it).
    const aloneBin = join(aloneDir, binName);
    copyFileSync(bin, aloneBin);
    child = spawn(aloneBin, ['--home', home, 'serve', '--port', '0'], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr?.on('data', (c: Buffer) => { stderr += c.toString(); });
    child.on('exit', (code) => { exited = code ?? -1; });
    const livedataPath = join(home, 'data', 'livedata.json');
    const deadline = Date.now() + 30_000;
    while (!existsSync(livedataPath) && exited === null && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 200));
    }
    assert.equal(exited, null, `binary exited before listening: ${stderr.trim()}`);
    const livedata = JSON.parse(readFileSync(livedataPath, 'utf8')) as { port: number; pid: number };
    const base = `http://127.0.0.1:${livedata.port}`;
    const uiUrl = readFileSync(join(home, 'data', 'ui-url.txt'), 'utf8').trim();
    const boot = await fetch(uiUrl, { redirect: 'manual', signal: AbortSignal.timeout(10_000) });
    assert.equal(boot.status, 303, `bootstrap ticket returned HTTP ${boot.status}`);
    const cookie = boot.headers.get('set-cookie');
    assert.ok(cookie && cookie.startsWith('dw_session='), 'bootstrap must set the session cookie');
    const sessionCookie = (cookie as string).split(';')[0] as string;
    const root = await fetch(`${base}/`, {
      headers: { cookie: sessionCookie },
      signal: AbortSignal.timeout(10_000),
    });
    const rootBody = await root.text();
    assert.equal(root.status, 200, `GET / must serve the embedded UI, got HTTP ${root.status}: ${rootBody.slice(0, 200)}`);
    assert.ok(rootBody.includes('<title>DevWeft</title>'), 'GET / must serve the DevWeft UI index');
    const assetMatch = /\/assets\/[A-Za-z0-9._-]+\.js/.exec(rootBody);
    assert.ok(assetMatch, 'index.html must reference a hashed asset');
    const asset = await fetch(`${base}${assetMatch[0]}`, {
      headers: { cookie: sessionCookie },
      signal: AbortSignal.timeout(10_000),
    });
    assert.equal(asset.status, 200, `hashed asset ${assetMatch[0]} returned HTTP ${asset.status}`);
    await asset.arrayBuffer();
  } finally {
    if (child && exited === null) {
      child.kill('SIGTERM');
      await new Promise((r) => setTimeout(r, 500));
    }
    rmSync(outDir, { recursive: true, force: true });
    rmSync(aloneDir, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});
