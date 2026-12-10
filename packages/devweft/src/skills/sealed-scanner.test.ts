import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { createSandboxBackend } from '../sandbox/index.ts';
import type { SandboxBackend, SandboxExit, SandboxHandle, SandboxLevel, SandboxSpec } from '../sandbox/index.ts';
import { createSkillSpectorScanner, normaliseJsonFindings } from './index.ts';

// M3-04 (ADR-022/ADR-024): the SkillSpector adapter runs sealed at L2 via
// SandboxBackend.run(spec, 'L2') — no network, no credentials, no LLM stage.
// Tests use a stub backend and never execute a real scanner.

interface RecordedRun {
  spec: SandboxSpec;
  level: SandboxLevel;
}

function stubBackend(respond: (spec: SandboxSpec) => SandboxHandle): {
  backend: SandboxBackend;
  runs: RecordedRun[];
} {
  const runs: RecordedRun[] = [];
  const backend: SandboxBackend = {
    async levels() {
      return [{ level: 'L2' as SandboxLevel, available: true, label: 'L2' }];
    },
    async run(spec: SandboxSpec, level: SandboxLevel): Promise<SandboxHandle> {
      runs.push({ spec, level });
      return respond(spec);
    },
  };
  return { backend, runs };
}

function handleWith(stdout: string, exit: SandboxExit): SandboxHandle {
  const stream = Readable.from([Buffer.from(stdout, 'utf8')]);
  return {
    level: 'L2',
    label: 'L2',
    stdout: stream,
    stderr: Readable.from([]),
    stdin: null,
    exit: Promise.resolve(exit),
    async stop(): Promise<void> {},
    detail: 'stub',
  };
}

test('scanner runs sealed with no network and no provider credentials in its environment', async () => {
  const { backend, runs } = stubBackend(() =>
    handleWith(JSON.stringify([]), { code: 0, signal: null, reason: 'completed' }),
  );
  const scanner = createSkillSpectorScanner(backend, { command: '/opt/skillspector/bin/skillspector' });
  const outcome = await scanner.scan('/data/quarantine/intake-1');
  assert.equal(runs.length, 1);
  const run = runs[0] as RecordedRun;
  assert.equal(run.level, 'L2');
  assert.equal(run.spec.network, false);
  assert.deepEqual(run.spec.env, {});
  assert.equal(run.spec.command, '/opt/skillspector/bin/skillspector');
  assert.ok((run.spec.readOnlyPaths ?? []).includes('/data/quarantine/intake-1'));
  assert.equal(outcome.completed, true);
  assert.equal(outcome.findings.length, 0);
  assert.equal(outcome.scanner, 'skillspector');
});

test('no model call during sealed scan: adapter always passes --no-llm', async () => {
  const { backend, runs } = stubBackend(() =>
    handleWith(JSON.stringify([{ severity: 'low', code: 'style', message: 'nit' }]), {
      code: 0,
      signal: null,
      reason: 'completed',
    }),
  );
  const scanner = createSkillSpectorScanner(backend, { command: '/usr/bin/skillspector', version: '0.4.0' });
  const outcome = await scanner.scan('/data/quarantine/intake-2');
  const args = runs[0]?.spec.args ?? [];
  assert.ok(args.includes('--no-llm'), `args must include --no-llm: ${args.join(' ')}`);
  assert.ok(args.includes('--format'));
  assert.ok(args.includes('json'));
  assert.ok(args.includes('--fail-on-incomplete'));
  assert.equal(Object.keys(runs[0]?.spec.env ?? {}).length, 0);
  assert.equal(outcome.scannerVersion, '0.4.0');
  assert.equal(outcome.completed, true);
  assert.deepEqual(
    outcome.findings.map((f) => f.code),
    ['style'],
  );
});

test('scanner network attempt is refused: an unavailable or crashed run is incomplete, never clean', async () => {
  // L2 unavailable (the real backend today): the handle exits
  // sandbox-unavailable with no stdout.
  const unavailable = stubBackend(() =>
    handleWith('', { code: null, signal: null, reason: 'sandbox-unavailable' }),
  );
  const scannerA = createSkillSpectorScanner(unavailable.backend, { command: '/usr/bin/skillspector' });
  const outcomeA = await scannerA.scan('/data/quarantine/intake-3');
  assert.equal(outcomeA.completed, false);
  assert.equal(outcomeA.findings.length, 0);

  // Crashed process: exit reason crashed, garbage stdout.
  const crashed = stubBackend(() => handleWith('not json at all', { code: 1, signal: null, reason: 'crashed' }));
  const scannerB = createSkillSpectorScanner(crashed.backend, { command: '/usr/bin/skillspector' });
  const outcomeB = await scannerB.scan('/data/quarantine/intake-3');
  assert.equal(outcomeB.completed, false);

  // Completed exit but unparsable stdout: incomplete, not zero findings.
  const garbage = stubBackend(() => handleWith('<html>proxy error</html>', { code: 0, signal: null, reason: 'completed' }));
  const scannerC = createSkillSpectorScanner(garbage.backend, { command: '/usr/bin/skillspector' });
  const outcomeC = await scannerC.scan('/data/quarantine/intake-3');
  assert.equal(outcomeC.completed, false);
});

test('real backend: sealed scanner requests L2 and completes on Linux', { skip: process.platform !== 'linux' }, async (t) => {
  const backend = createSandboxBackend();
  const l2 = (await backend.levels()).find((l) => l.level === 'L2');
  if (!l2?.available) {
    return t.skip(`L2 sealed unavailable on this host: ${l2?.reason ?? 'unknown'}`);
  }
  const root = mkdtempSync(join(tmpdir(), 'dw-sealed-scan-'));
  const fake = join(root, 'fake-skillspector');
  try {
    writeFileSync(fake, '#!/bin/sh\necho \'[{"severity":"low","code":"style","message":"nit"}]\'\n');
    chmodSync(fake, 0o755);
    const scanner = createSkillSpectorScanner(backend, { command: fake });
    const outcome = await scanner.scan(root);
    assert.equal(outcome.completed, true, 'real L2 sealed run must complete through the sandbox backend');
    assert.deepEqual(
      outcome.findings.map((f) => f.code),
      ['style'],
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('sealed scanner output normalises through the shared JSON normaliser', async () => {
  const payload = JSON.stringify([
    { severity: 'high', code: 'exfiltration', file_path: 'SKILL.md', line: 1, message: 'sends data out' },
  ]);
  const { backend } = stubBackend(() => handleWith(payload, { code: 0, signal: null, reason: 'completed' }));
  const scanner = createSkillSpectorScanner(backend, { command: '/usr/bin/skillspector' });
  const outcome = await scanner.scan('/data/quarantine/intake-4');
  assert.equal(outcome.completed, true);
  assert.deepEqual(outcome.findings, normaliseJsonFindings(payload));
});
