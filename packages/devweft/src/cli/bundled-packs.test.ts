// learning-path-packs: every bundled pack and mission passes the project's own
// validators, and a CLI-booted serve installs a path and enrols its mission.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadMissionPack } from '../learning/index.ts';
import { CATALOGUE_PACKS, LEARNING_PATHS } from '../learning/path-catalogue.ts';
import { classifyPackFolder, loadPackManifest } from '../packs/index.ts';
import { Platform } from '../platform/index.ts';
import { openStore } from '../store/index.ts';
import { packAssetsFor } from '../../../../scripts/sea.ts';
import { createSeaUiAssetSource } from '../api/sea-assets.ts';
import { bundledPackDir, installBundledPacks, type SeaPackDeps } from './missions-install.ts';

test('every bundled pack and mission validates and covers its catalogue skills', () => {
  const shipped = readdirSync(new URL('../../packs/', import.meta.url)).sort();
  assert.deepEqual(shipped, CATALOGUE_PACKS.map((p) => p.packId).sort());
  for (const pack of CATALOGUE_PACKS) {
    const dir = bundledPackDir(pack.packId);
    const manifest = loadPackManifest(dir);
    assert.ok(manifest.ok, `${pack.packId}: ${JSON.stringify(manifest.ok ? [] : manifest.issues)}`);
    assert.equal(manifest.pack.id, pack.packId);
    assert.equal(manifest.pack.version, pack.version);
    assert.ok(classifyPackFolder(dir).ok, `${pack.packId} is refused by admission`);
    const readme = readFileSync(join(dir, manifest.pack.entrypoint), 'utf8');
    for (const skill of pack.skills) assert.ok(readme.includes(skill), `${pack.packId} README lacks ${skill}`);

    const missionDir = join(dir, 'mission');
    const loaded = loadMissionPack(missionDir);
    assert.ok(loaded.status === 'loaded', `${pack.packId}: ${loaded.status === 'refused' ? loaded.detail : ''}`);
    assert.equal(loaded.mission.id, pack.missionId);
    assert.ok(loaded.mission.chapters.length >= 5 && loaded.mission.chapters.length <= 7);
    assert.equal(loaded.mission.constraints.incremental_budget, 0);
    for (const chapter of loaded.mission.chapters) {
      assert.ok(chapter.checks.every((c) => ['file-exists', 'tests-pass', 'learner-confirms', 'git-has-commit'].includes(c)));
      const lesson = readFileSync(join(missionDir, chapter.content), 'utf8');
      for (const heading of ['Goal:', '## Steps', '## Evidence', '## Common mistakes']) {
        assert.ok(lesson.includes(heading), `${pack.missionId}/${chapter.id} lacks ${heading}`);
      }
    }
  }
});

test('a CLI-booted serve installs a bundled path and enrols its mission', { timeout: 60_000 }, async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-bundled-'));
  const roots = Platform.paths({ home });
  Platform.ensureRoots(roots);
  mkdirSync(join(home, 'repo'), { recursive: true });
  const store = openStore(join(roots.data, 'devweft.db'));
  try {
    store.addProject({ id: 'proj-1', repositoryPath: join(home, 'repo'), targetBranch: 'main' });
  } finally {
    store.close();
  }
  const child = spawn(process.execPath, [fileURLToPath(new URL('../main.ts', import.meta.url)), 'serve'], {
    env: { ...process.env, DEVWEFT_HOME: home },
    stdio: 'ignore',
  });
  try {
    const live = join(roots.data, 'livedata.json');
    let port = 0;
    for (let i = 0; i < 300 && port === 0; i++) {
      await new Promise((r) => setTimeout(r, 100));
      if (existsSync(live)) {
        try {
          port = (JSON.parse(readFileSync(live, 'utf8')) as { port: number }).port;
        } catch { /* still writing */ }
      }
    }
    assert.ok(port > 0, 'serve did not start');
    const token = readFileSync(join(roots.config, 'api-token'), 'utf8').trim();
    const req = async (method: string, path: string, body?: unknown) => {
      const res = await fetch(`http://127.0.0.1:${port}${path}`, {
        method,
        headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      return { status: res.status, body: (await res.json()) as any };
    };
    const mission = '/v1/learning/projects/proj-1/missions/web-foundations-001';

    assert.equal((await req('POST', `${mission}/enrol`, {})).status, 404);
    assert.equal((await req('POST', '/v1/learning/paths/install', {})).status, 400);
    assert.equal((await req('POST', '/v1/learning/paths/install', { pathId: 'nope' })).status, 404);
    assert.equal((await req('POST', '/v1/learning/paths/install', { packId: '../x' })).status, 404);

    const installed = await req('POST', '/v1/learning/paths/install', { pathId: 'web-foundations' });
    assert.equal(installed.status, 200, JSON.stringify(installed.body));
    assert.deepEqual(installed.body.installed.map((p: any) => p.packId), ['pack.web-foundations', 'pack.local-projects']);
    assert.match(installed.body.installed[0].digest, /^[0-9a-f]{64}$/);
    // Installing again is a no-op reuse.
    const again = await req('POST', '/v1/learning/paths/install', { packId: 'pack.web-foundations' });
    assert.equal(again.body.installed[0].reused, true);

    const paths = (await req('GET', '/v1/learning/paths')).body.paths;
    const web = paths.find((p: any) => p.pathId === 'web-foundations');
    assert.equal(web.availability, 'installed');
    assert.equal(web.packs[0].mission.id, 'web-foundations-001');
    assert.equal(paths.find((p: any) => p.pathId === 'data-and-sql').availability, 'partial');
    const enrolled = await req('POST', `${mission}/enrol`, {});
    assert.equal(enrolled.status, 200, JSON.stringify(enrolled.body));

    // learn-mission-picker: the installed missions list, served without a restart.
    const listed = await req('GET', '/v1/learning/missions');
    assert.equal(listed.status, 200);
    assert.deepEqual(listed.body.missions.map((m: any) => m.id).sort(), ['apartment-maintenance-001', 'local-projects-001', 'web-foundations-001']);
  } finally {
    child.kill('SIGTERM');
    await new Promise((r) => child.on('close', r));
    rmSync(home, { recursive: true, force: true });
  }
});

test('the single binary installs a bundled pack from its embedded assets', () => {
  const assets = packAssetsFor(fileURLToPath(new URL('../../../../', import.meta.url)));
  assert.ok(assets['packs/pack.data-sql/mission/mission.json'], 'the SEA config embeds the packs');
  const sea: SeaPackDeps = {
    isSea: () => true,
    getAssetKeys: () => [...Object.keys(assets), 'index.html'],
    getAsset: (key) => new Uint8Array(readFileSync(assets[key]!)).buffer,
  };
  const home = mkdtempSync(join(tmpdir(), 'devweft-sea-packs-'));
  const roots = Platform.paths({ home });
  Platform.ensureRoots(roots);
  const store = openStore(join(roots.data, 'devweft.db'));
  try {
    const missions = join(roots.data, 'missions');
    const [installed] = installBundledPacks(store, roots, missions, ['pack.data-sql'], sea);
    assert.equal(installed!.missionId, 'data-sql-001');
    assert.equal(loadMissionPack(join(missions, 'data-sql-001')).status, 'loaded');
    // The web UI source never serves the embedded packs.
    const ui = createSeaUiAssetSource(sea);
    assert.ok(ui?.has('index.html'));
    assert.deepEqual(ui?.assetKeys(), ['index.html']);
  } finally {
    store.close();
    rmSync(home, { recursive: true, force: true });
  }
});
