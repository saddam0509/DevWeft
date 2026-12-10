import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { candidatesFromConfig, mergeOverlayCandidates, removeOwnedDiscoveryFiles } from './serve.ts';
import { loadConfig, setConfigValue } from '../config/index.ts';
import { eligible, priceClass } from '../models/index.ts';
import type { EligibilityContext } from '../models/index.ts';
import { Platform } from '../platform/index.ts';

const REPO_ROOT = resolve(new URL('.', import.meta.url).pathname, '../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');

function tempHome(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-serve-'));
}

// Fix A (ADR-021/038): an `allowedRunners` identifier alone must not be
// assigned invented free/local prices, listing or capabilities.
test('Fix A: configured runner identifiers get no invented price, listing or capabilities', () => {
  const home = tempHome();
  try {
    const roots = Platform.paths({ home });
    mkdirSync(roots.config, { recursive: true });
    const userFile = join(roots.config, 'config.json');
    setConfigValue(userFile, 'allowedRunners', ['acme/reasoning-model', 'local/llama', 'not-a-runner']);
    const config = loadConfig({ userFile });

    const candidates = candidatesFromConfig(config);
    assert.equal(candidates.length, 2, 'only well-formed provider/model keys become candidates');
    assert.deepEqual(
      candidates.map((c) => `${c.provider}/${c.model}`),
      ['acme/reasoning-model', 'local/llama'],
    );
    for (const candidate of candidates) {
      assert.deepEqual(candidate.entry, {}, 'no invented catalogue entry');
      assert.equal(candidate.listed, false, 'an identifier alone is not a listing');
      assert.equal(candidate.overlay, undefined, 'no invented access overlay');
      assert.equal(priceClass(candidate.entry, candidate.overlay?.access), 'unknown', 'no invented free/local price');
    }

    const ctx: EligibilityContext = {
      role: 'worker',
      minContext: 0,
      now: 0,
      policy: { spend: 'free-only', approvedUnknown: new Set<string>() },
      project: { trainingConsent: false },
    };
    for (const candidate of candidates) {
      const result = eligible(candidate, ctx);
      assert.equal(result.eligible, false, 'unknown configured runner is not leased (ADR-021)');
      assert.ok(result.reasons.includes('access-unverified'), 'unverified: no invented access');
      assert.ok(result.reasons.includes('not-listed'), 'unlisted: no invented listing');
      assert.ok(result.reasons.includes('spend-unknown'), 'price unknown, never invented free');
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// Fix B (ADR-017): old shutdown must preserve both replacement discovery
// files; the owning-instance (pid) check in livedata.json is reused.
test('Fix B: old shutdown preserves replacement discovery files; owned files are removed', () => {
  const home = tempHome();
  try {
    const roots = Platform.paths({ home });
    mkdirSync(roots.data, { recursive: true });
    const livePath = join(roots.data, 'livedata.json');
    const uiPath = join(roots.data, 'ui-url.txt');
    const replacementPid = 424242;

    // Replacement instance wrote discovery after a fast restart.
    writeFileSync(livePath, JSON.stringify({ port: 9999, pid: replacementPid }) + '\n');
    writeFileSync(uiPath, 'http://127.0.0.1:9999/ui?t=replacement\n');

    // The old instance (different pid) shuts down: both files preserved.
    removeOwnedDiscoveryFiles(roots.data, replacementPid + 1);
    assert.equal(existsSync(livePath), true, 'livedata.json preserved for the replacement');
    assert.equal(existsSync(uiPath), true, 'ui-url.txt preserved for the replacement');
    assert.equal(JSON.parse(readFileSync(livePath, 'utf8')).pid, replacementPid);

    // The owning instance shuts down: both files removed.
    removeOwnedDiscoveryFiles(roots.data, replacementPid);
    assert.equal(existsSync(livePath), false, 'owned livedata.json removed');
    assert.equal(existsSync(uiPath), false, 'owned ui-url.txt removed');

    // Missing live data: nothing to remove, no throw.
    removeOwnedDiscoveryFiles(roots.data, replacementPid);
    assert.equal(existsSync(uiPath), false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// Fix A end-to-end (ADR-021/038): with only an unknown configured runner, a
// planned task promotes to `ready` under the serve tick but is never leased.
test('Fix A end-to-end: unknown configured runner stays ready without a lease', async () => {
  const home = tempHome();
  const roots = Platform.paths({ home });
  mkdirSync(roots.config, { recursive: true });
  setConfigValue(join(roots.config, 'config.json'), 'allowedRunners', ['acme/reasoning-model']);

  const child: ChildProcess = spawn(process.execPath, [MAIN, 'serve'], {
    cwd: REPO_ROOT,
    env: { ...process.env, DEVWEFT_HOME: home },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  child.stdout?.on('data', (c: Buffer) => { out += c.toString('utf8'); });
  try {
    const livePath = join(roots.data, 'livedata.json');
    const deadline = Date.now() + 15000;
    let port = 0;
    while (Date.now() < deadline) {
      if (existsSync(livePath)) {
        try {
          port = (JSON.parse(readFileSync(livePath, 'utf8')) as { port: number }).port;
        } catch { /* serve still writing */ }
      }
      if (port > 0) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    assert.ok(port > 0, `serve did not publish livedata.json: ${out}`);

    const plan = spawn(process.execPath, [MAIN, 'task', 'plan', '--project', 'p1', '--id', 't1', '--objective', 'Do the thing', '--acceptance', 'It works'], {
      cwd: REPO_ROOT,
      env: { ...process.env, DEVWEFT_HOME: home },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const planCode = await new Promise<number>((resolvePromise) => {
      plan.on('close', (code) => resolvePromise(code ?? -1));
    });
    assert.equal(planCode, 0, 'task plan succeeds');

    // The scheduler tick promotes draft -> ready but must not lease: the
    // configured runner is unverified, so the task stays ready.
    const deadline2 = Date.now() + 10000;
    let status = '';
    while (Date.now() < deadline2) {
      const got = spawn(process.execPath, [MAIN, 'task', 'status', 't1'], {
        cwd: REPO_ROOT,
        env: { ...process.env, DEVWEFT_HOME: home },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let statusOut = '';
      got.stdout?.on('data', (c: Buffer) => { statusOut += c.toString('utf8'); });
      await new Promise<void>((resolvePromise) => got.on('close', () => resolvePromise()));
      status = statusOut;
      if (status.includes('ready') && !status.includes('leased')) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    assert.match(status, /ready/, 'task promotes to ready under config-only candidates');
    assert.doesNotMatch(status, /leased/, 'unknown runner is never leased (ADR-021)');

    // Protected-merge approval is unavailable in M1 (ADR-028): any body —
    // including {"human":true} — gets 501, the task is unchanged, and a
    // `transition-refused` event records the refusal.
    const token = readFileSync(join(roots.config, 'api-token'), 'utf8').trim();
    for (const body of [{}, { human: true }, { human: false }]) {
      const res = await fetch(`http://127.0.0.1:${port}/v1/tasks/t1/approve-merge`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', host: `127.0.0.1:${port}` },
        body: JSON.stringify(body),
      });
      assert.equal(res.status, 501, `body ${JSON.stringify(body)}`);
      const envelope = await res.json() as { error?: { code?: string; message?: string } };
      assert.equal(envelope.error?.code, 'protected-approval-unavailable');
      assert.match(envelope.error?.message ?? '', /Protected-branch merges are approved and performed by the owner with git \(ADR-028\)/);
    }

    const afterApprove = spawn(process.execPath, [MAIN, 'task', 'status', 't1'], {
      cwd: REPO_ROOT,
      env: { ...process.env, DEVWEFT_HOME: home },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let afterOut = '';
    afterApprove.stdout?.on('data', (c: Buffer) => { afterOut += c.toString('utf8'); });
    await new Promise<void>((resolvePromise) => afterApprove.on('close', () => resolvePromise()));
    assert.match(afterOut, /ready/, 'task unchanged after refused approve-merge');
    assert.doesNotMatch(afterOut, /approved-merge/, 'no approval was recorded');

    // `/v1/events` is a live SSE stream: read bounded chunks, then abort —
    // never await the full body (it only ends when the client disconnects).
    const controller = new AbortController();
    const eventsRes = await fetch(`http://127.0.0.1:${port}/v1/events`, {
      headers: { authorization: `Bearer ${token}`, host: `127.0.0.1:${port}` },
      signal: controller.signal,
    });
    assert.equal(eventsRes.status, 200);
    const reader = eventsRes.body?.getReader();
    assert.ok(reader, 'events stream has a reader');
    let eventsText = '';
    const readDeadline = Date.now() + 10000;
    while (Date.now() < readDeadline && !/protected-approval-unavailable/.test(eventsText)) {
      const { done, value } = await reader.read();
      if (done) break;
      eventsText += new TextDecoder().decode(value);
    }
    controller.abort();
    assert.match(eventsText, /transition-refused/, 'refusal recorded as an event');
    assert.match(eventsText, /protected-approval-unavailable/);
  } finally {
    child.kill('SIGTERM');
    await new Promise<void>((resolvePromise) => {
      const timer = setTimeout(() => { child.kill('SIGKILL'); resolvePromise(); }, 5000);
      child.on('close', () => { clearTimeout(timer); resolvePromise(); });
    });
    rmSync(home, { recursive: true, force: true });
  }
});

// M1-14 (#31, tasks 1.3): overlay candidate replaces matching bare candidate.
test('M1-14: merged overlay candidate is eligible for a fake runner under free-only', () => {
  const home = tempHome();
  try {
    const roots = Platform.paths({ home });
    mkdirSync(roots.config, { recursive: true });
    setConfigValue(join(roots.config, 'config.json'), 'allowedRunners', ['local/fake-runner']);
    const entries: Array<import('../models/index.ts').ReviewedOverlayEntry> = [{
      provider: 'local',
      model: 'fake-runner',
      access: 'local',
      cost: { input: 0, output: 0 },
      limit: { context: 32000 },
      toolCall: true,
      trainsOnPrompts: false,
      reviewedBy: 'owner',
      reviewedAt: '2026-12-09',
      evidence: 'Local fake CLI used for release scenario 8; no network.',
    }];
    const bare = candidatesFromConfig(loadConfig({ userFile: join(roots.config, 'config.json') }));
    const merged = mergeOverlayCandidates(bare, entries, ['local/fake-runner']);
    const ctx: EligibilityContext = {
      role: 'worker',
      minContext: 32000,
      now: Date.now(),
      policy: { spend: 'free-only', approvedUnknown: new Set<string>() },
      project: { trainingConsent: false },
    };
    assert.deepEqual(eligible(merged[0] as never, ctx), { eligible: true, reasons: [] });
    // Without the overlay the bare candidate stays unverified.
    assert.equal(eligible(bare[0] as never, ctx).eligible, false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
