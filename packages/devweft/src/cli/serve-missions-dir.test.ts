// R-P02ad (learning-paths 5.1 closure note): production `devweft serve`
// must forward a default mission packs dir so the bundled flagship pack
// (`apartment-maintenance-001`) enrols on a CLI-booted serve. These tests
// boot through the real CLI entry (`main.ts` → `cli/index.ts` option
// assembly → `runServe`), never `runServe` with the option preset — the
// gap this task closes. The bundled pack materialises under the data
// root (`<data>/missions/<id>/`, design D1 layout), never overwriting
// existing pack content, and a refused packs root degrades to the
// empty-map 404 (logged), never a crashed serve.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Platform } from '../platform/index.ts';
import { openStore } from '../store/index.ts';
import { buildApartmentFixturePack } from '../learning/index.ts';

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');
const APARTMENT_MISSION = 'apartment-maintenance-001';

interface BootedCli {
  home: string;
  port: number;
  token: string;
  stop: () => Promise<void>;
  output: () => string;
}

async function bootCliServe(home: string): Promise<BootedCli> {
  const roots = Platform.paths({ home });
  const env = { ...process.env, DEVWEFT_HOME: home };
  const child: ChildProcess = spawn(process.execPath, [MAIN, 'serve'], { cwd: REPO_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let text = '';
  child.stdout?.on('data', (d: Buffer) => { text += d.toString(); });
  child.stderr?.on('data', (d: Buffer) => { text += d.toString(); });
  const livePath = join(roots.data, 'livedata.json');
  const deadline = Date.now() + 30_000;
  let port = 0;
  while (Date.now() < deadline) {
    if (existsSync(livePath)) {
      try {
        const live = JSON.parse(readFileSync(livePath, 'utf8')) as { port: number; pid?: number };
        // Readiness means THIS child wrote the file (pid match): after a
        // restart in the same home, the previous instance's livedata.json
        // still names a now-dead port.
        if (live.pid === child.pid) port = live.port;
      } catch { /* serve still writing */ }
    }
    if (port > 0) break;
    if (child.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!(port > 0)) {
    child.kill('SIGKILL');
    assert.fail(`CLI serve did not publish livedata.json: ${text}`);
  }
  const token = readFileSync(join(roots.config, 'api-token'), 'utf8').trim();
  if (token.length === 0) {
    child.kill('SIGKILL');
    assert.fail('serve wrote its api-token');
  }
  // livedata.json can land before the listener accepts connections under load: wait until it answers.
  for (;;) {
    try { await fetch(`http://127.0.0.1:${port}/v1/version`, { headers: { authorization: `Bearer ${token}` } }); break; } catch {
      if (Date.now() > deadline) {
        child.kill('SIGKILL');
        throw new Error(`CLI serve never answered on ${port}: ${text}`);
      }
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  return {
    home,
    port,
    token,
    output: () => text,
    stop: async () => {
      child.kill('SIGTERM');
      await new Promise<void>((r) => {
        const timer = setTimeout(() => { child.kill('SIGKILL'); r(); }, 5_000);
        child.on('close', () => { clearTimeout(timer); r(); });
      });
    },
  };
}

async function req(port: number, method: string, path: string, token: string, body?: unknown): Promise<{ status: number; body: string }> {
  const res = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      host: `127.0.0.1:${port}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: await res.text() };
}

/** Fresh home with one registered project (proj-1) so enrol can succeed. */
function seedHome(): { home: string; repoPath: string } {
  const home = mkdtempSync(join(tmpdir(), 'devweft-serve-missions-'));
  const roots = Platform.paths({ home });
  Platform.ensureRoots(roots);
  const repoPath = join(home, 'repo');
  mkdirSync(repoPath, { recursive: true });
  const store = openStore(join(roots.data, 'devweft.db'));
  try {
    store.addProject({ id: 'proj-1', repositoryPath: repoPath, targetBranch: 'main' });
  } finally {
    store.close();
  }
  return { home, repoPath };
}

test('CLI-booted serve loads the bundled flagship pack and enrols it (R-P02ad)', { timeout: 60_000 }, async () => {
  const { home } = seedHome();
  const roots = Platform.paths({ home });
  const b = await bootCliServe(home);
  try {
    const manifest = join(roots.data, 'missions', APARTMENT_MISSION, 'mission.json');
    assert.ok(existsSync(manifest), `bundled flagship pack materialised under the data root: ${manifest}`);

    const enrolled = await req(b.port, 'POST', `/v1/learning/projects/proj-1/missions/${APARTMENT_MISSION}/enrol`, b.token, {});
    assert.equal(enrolled.status, 200, enrolled.body);
    const snap = (JSON.parse(enrolled.body) as { snapshot: { enrolment: Record<string, unknown>; chapters: Array<Record<string, unknown>> } }).snapshot;
    assert.equal(snap.enrolment.missionVersion, '1.0.0');
    assert.equal(snap.enrolment.projectId, 'proj-1');
    assert.ok(snap.chapters.some((c) => c.chapterId === 'problem-discovery'));
  } finally {
    await b.stop();
    rmSync(home, { recursive: true, force: true });
  }
});

test('CLI boot never overwrites an existing flagship pack under the data root (R-P02ad)', { timeout: 60_000 }, async () => {
  const { home } = seedHome();
  const roots = Platform.paths({ home });
  const packRoot = join(roots.data, 'missions', APARTMENT_MISSION);
  const chapterPath = join(packRoot, 'chapters', 'problem-discovery.md');

  const first = await bootCliServe(home);
  await first.stop();
  assert.ok(existsSync(chapterPath), 'first boot materialised the flagship pack');

  // The installed pack is now the user's: edit it, then reboot.
  writeFileSync(chapterPath, `${readFileSync(chapterPath, 'utf8')}\nUSER EDIT — must survive reboot\n`, 'utf8');
  writeFileSync(join(packRoot, 'user-note.txt'), 'user-owned note\n', 'utf8');

  const second = await bootCliServe(home);
  try {
    assert.match(readFileSync(chapterPath, 'utf8'), /USER EDIT — must survive reboot/, 'user edit was never overwritten');
    assert.equal(readFileSync(join(packRoot, 'user-note.txt'), 'utf8'), 'user-owned note\n');

    const enrolled = await req(second.port, 'POST', `/v1/learning/projects/proj-1/missions/${APARTMENT_MISSION}/enrol`, second.token, {});
    assert.equal(enrolled.status, 200, enrolled.body);
  } finally {
    await second.stop();
    rmSync(home, { recursive: true, force: true });
  }
});

test('a refused (symlinked) mission packs root degrades to logged 404s, never a crashed serve (R-P02ad)', { skip: process.platform === 'win32' ? 'POSIX symlink only' : false, timeout: 60_000 }, async () => {
  const { home } = seedHome();
  const roots = Platform.paths({ home });

  // A perfectly valid pack lives behind a symlinked packs root: the
  // serve seam must refuse the root (excluded + logged), so the mission
  // answers 404 while serve itself boots and serves other routes.
  const realPack = buildApartmentFixturePack().packDir;
  const linkTarget = packRootTarget(home);
  mkdirSync(linkTarget, { recursive: true });
  cpSync(realPack, join(linkTarget, APARTMENT_MISSION), { recursive: true });
  rmSync(dirname(realPack), { recursive: true, force: true });
  symlinkSync(linkTarget, join(roots.data, 'missions'), 'dir');

  const b = await bootCliServe(home);
  try {
    const enrol = await req(b.port, 'POST', `/v1/learning/projects/proj-1/missions/${APARTMENT_MISSION}/enrol`, b.token, {});
    assert.equal(enrol.status, 404, enrol.body);

    const logPath = join(roots.logs, 'controller.jsonl');
    assert.ok(existsSync(logPath), 'serve wrote its controller log');
    const log = readFileSync(logPath, 'utf8');
    assert.match(log, /mission pack refused/, 'the refused packs root was logged');
    assert.ok(log.includes(join(roots.data, 'missions')), 'the refusal names the packs root');
  } finally {
    await b.stop();
    rmSync(home, { recursive: true, force: true });
  }
});

function packRootTarget(home: string): string {
  return join(home, 'real-missions');
}
