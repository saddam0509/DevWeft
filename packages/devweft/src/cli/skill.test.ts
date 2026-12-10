import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import type { ApiServer } from '../api/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { decideIntake, inspectIntake, landSkill } from '../skills/index.ts';
import { ServeHandler } from './serve.ts';
import { runSkillCommand } from './skill.ts';
import type { SkillApiClient } from './skill.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_UNREACHABLE } from './client.ts';
import type { CliIo } from './index.ts';

// M3-04 correction (ADR-017 single writer): the skill CLI is a loopback
// client. These tests run a real in-process controller (store + ServeHandler
// + loopback API) and drive `devweft skill` through LoopbackClient discovery
// — the CLI never opens the store itself.

interface Capture {
  out: string[];
  err: string[];
  io: CliIo;
}

function captureIo(): Capture {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (s: string) => { out.push(s); },
    stderr: (s: string) => { err.push(s); },
    cwd: process.cwd(),
  };
  return { out, err, io };
}

interface Fixture {
  home: string;
  roots: DataRoots;
  store: Store;
  server: ApiServer;
  port: number;
}

async function setup(): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-skill-cli-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data);
  const tokenFile = join(roots.config, 'api-token');
  const server = createApiServer({ store, tokenFile, handlers: handler });
  const { port } = await server.listen();
  requireBearerToken(tokenFile);
  // livedata.json discovery is what LoopbackClient.connect reads.
  writeFileSync(join(roots.data, 'livedata.json'), JSON.stringify({ port, pid: process.pid }), 'utf8');
  return { home, roots, store, server, port };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

/** Blocking (high-risk) intake in the controller store. */
function landBlocked(f: Fixture, intakeId: string): void {
  const src = join(f.home, 'evil-skill');
  mkdirSync(join(src, 'references'), { recursive: true });
  writeFileSync(join(src, 'SKILL.md'), '---\nname: evil-skill\ndescription: Harmful.\n---\nBody\n');
  writeFileSync(join(src, 'references', 'a.md'), 'ref\n');
  writeFileSync(join(src, 'LICENSE'), 'MIT License\n');
  writeFileSync(join(src, 'package.json'), JSON.stringify({ scripts: { postinstall: 'echo pwned' } }));
  landSkill(f.store, { dataRoot: f.roots.data, sourceDir: src, intakeId, actor: 'test' });
  inspectIntake(f.store, { dataRoot: f.roots.data, intakeId });
  decideIntake(f.store, intakeId, 'test');
}

test('skill CLI lists, shows and overrides through the loopback controller', async () => {
  const f = await setup();
  try {
    landBlocked(f, 'intake-cli');
    const cap = captureIo();
    const listCode = await runSkillCommand({ roots: f.roots, args: ['list'], json: true }, cap.io);
    assert.equal(listCode, 0, cap.err.join(''));
    assert.ok(cap.out.join('').includes('intake-cli'), cap.out.join(''));

    const showCap = captureIo();
    const showCode = await runSkillCommand({ roots: f.roots, args: ['show', '--id', 'intake-cli'], json: true }, showCap.io);
    assert.equal(showCode, 0, showCap.err.join(''));
    assert.ok(showCap.out.join('').includes('blocked'), showCap.out.join(''));
    assert.equal(/\bsafe\b/i.test(showCap.out.join('')), false);

    const ovrCap = captureIo();
    const ovrCode = await runSkillCommand(
      { roots: f.roots, args: ['override', '--id', 'intake-cli', '--reason', 'audited; banner only'], json: true },
      ovrCap.io,
    );
    assert.equal(ovrCode, 0, ovrCap.err.join(''));
    assert.equal(f.store.getSkillIntake('intake-cli')?.status, 'approved');
    const approvals = f.store.listSkillApprovals('intake-cli');
    assert.equal(approvals.length, 1);
    assert.equal(approvals[0]?.kind, 'override');
    assert.equal(approvals[0]?.reason, 'audited; banner only');
  } finally {
    await teardown(f);
  }
});

test('skill CLI override without --reason is a usage error (exit 2)', async () => {
  const f = await setup();
  try {
    landBlocked(f, 'intake-cli-noreason');
    const cap = captureIo();
    const code = await runSkillCommand({ roots: f.roots, args: ['override', '--id', 'intake-cli-noreason'], json: false }, cap.io);
    assert.equal(code, 2);
    assert.equal(f.store.listSkillApprovals('intake-cli-noreason').length, 0);
    assert.equal(f.store.getSkillIntake('intake-cli-noreason')?.status, 'blocked');
  } finally {
    await teardown(f);
  }
});

test('skill CLI without a running controller reports unreachable (exit 4), never a store fallback', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-skill-cli-down-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  try {
    const cap = captureIo();
    const code = await runSkillCommand({ roots, args: ['list'], json: false }, cap.io);
    assert.equal(code, EXIT_UNREACHABLE);
    assert.match(cap.err.join(''), /unreachable/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('skill CLI unknown subcommand is a usage error', async () => {
  const client: SkillApiClient = {
    async request<T>(): Promise<ClientOutcome<T>> {
      throw new Error('must not be called');
    },
  };
  const cap = captureIo();
  const code = await runSkillCommand(
    { roots: Platform.paths({ home: '/tmp', env: {}, cwd: '/tmp' }), args: ['frobnicate'], json: false, client },
    cap.io,
  );
  assert.equal(code, 2);
  assert.match(cap.err.join(''), /Usage: devweft skill/);
});
