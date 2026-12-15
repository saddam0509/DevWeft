import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { EXIT_OK, EXIT_USAGE, EXIT_UNREACHABLE } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { runLearnCommand } from './learn.ts';
import type { LearnApiClient, LearnAidsBody, LearnExplanationBody, LearnExplanationsBody } from './learn.ts';
import type { CliIo } from './index.ts';

// M6-04 (DW-021; ADR-017/020): `devweft learn` is a loopback client only — it
// never opens the store or the config; with no controller running it reports
// unreachable (exit 4); output renders the labelled aids as data.

interface Capture {
  io: CliIo;
  out: string[];
  err: string[];
}

function ioFor(cwd: string): Capture {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (t: string) => { out.push(t); },
    stderr: (t: string) => { err.push(t); },
    prompt: async () => '',
    cwd,
    env: {},
  };
  return { io, out, err };
}

function rootsFor(home: string): DataRoots {
  return Platform.paths({ home, env: {}, cwd: home });
}

function stubClient(responses: Record<string, unknown>): { client: LearnApiClient; calls: Array<{ method: string; path: string }> } {
  const calls: Array<{ method: string; path: string }> = [];
  const client: LearnApiClient = {
    async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
      calls.push({ method, path });
      const body = responses[path.split('?')[0] as string];
      if (body === undefined) {
        return { ok: false, exitCode: 1, message: `no stub for ${path}` } as ClientOutcome<T>;
      }
      return { ok: true, value: body as T };
    },
  };
  return { client, calls };
}

const aidsBody: LearnAidsBody = {
  projectId: 'p1',
  learningOn: true,
  state: 'indexed',
  entries: [{ path: 'src/helper.ts', kind: 'code' }],
  git: [{ action: 'push', command: 'git push', effect: 'Uploads local commits to the remote branch.' }],
  checklistEntryPoint: { id: 'debug-checklist', label: 'Guided debugging checklist' },
};

const explainBody: LearnExplanationBody = {
  taskId: 't1',
  status: 'generated',
  explanation: {
    taskId: 't1',
    diffRef: 'checkpoint:1',
    model: 'acme/free-1',
    generatedAt: 1_700_000_000_000,
    text: 'Adds helper().',
    label: 'generated',
  },
};

test('learn status prints the learning layer state (human mode)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-learn-cli-'));
  try {
    const { io, out } = ioFor(home);
    const { client, calls } = stubClient({ '/v1/learning/project/p1/aids': aidsBody });
    const code = await runLearnCommand({ roots: rootsFor(home), action: 'status', args: ['--project', 'p1'], json: false, client }, io);
    assert.equal(code, EXIT_OK);
    assert.match(out.join(''), /learning layer: on/);
    assert.equal(calls[0]?.path, '/v1/learning/project/p1/aids');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('learn structure renders entries and git equivalents with no model', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-learn-cli-'));
  try {
    const { io, out } = ioFor(home);
    const { client } = stubClient({ '/v1/learning/project/p1/aids': aidsBody });
    const code = await runLearnCommand({ roots: rootsFor(home), action: 'structure', args: ['--project', 'p1'], json: false, client }, io);
    assert.equal(code, EXIT_OK);
    const text = out.join('');
    assert.match(text, /src\/helper\.ts/);
    assert.match(text, /git push/);
    assert.match(text, /Guided debugging checklist/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('learn structure requires --project', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-learn-cli-'));
  try {
    const { io, err } = ioFor(home);
    const { client, calls } = stubClient({});
    const code = await runLearnCommand({ roots: rootsFor(home), action: 'structure', args: [], json: false, client }, io);
    assert.equal(code, EXIT_USAGE);
    assert.match(err.join(''), /--project/);
    assert.equal(calls.length, 0, 'no connection is made on a usage error');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('learn explanation renders the labelled stored record', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-learn-cli-'));
  try {
    const { io, out } = ioFor(home);
    const body: LearnExplanationsBody = {
      taskId: 't1',
      label: 'generated',
      rows: [{ taskId: 't1', diffRef: 'checkpoint:1', model: 'acme/free-1', generatedAt: 1, text: 'Adds helper().', label: 'generated' }],
      total: 1,
    };
    const { client, calls } = stubClient({ '/v1/learning/explanations': body });
    const code = await runLearnCommand({ roots: rootsFor(home), action: 'explanation', args: ['--task', 't1'], json: false, client }, io);
    assert.equal(code, EXIT_OK);
    assert.match(out.join(''), /\[generated\].*t1.*checkpoint:1.*acme\/free-1/);
    assert.equal(calls[0]?.path, '/v1/learning/explanations?taskId=t1&limit=100&offset=0');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('learn explain posts to the handler-gated route and renders the result', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-learn-cli-'));
  try {
    const { io, out } = ioFor(home);
    const { client, calls } = stubClient({ '/v1/learning/tasks/t1/explain': explainBody });
    const code = await runLearnCommand({ roots: rootsFor(home), action: 'explain', args: ['--task', 't1', '--project', 'p1'], json: false, client }, io);
    assert.equal(code, EXIT_OK);
    assert.equal(calls[0]?.method, 'POST');
    assert.equal(calls[0]?.path, '/v1/learning/tasks/t1/explain');
    assert.match(out.join(''), /\[generated\] task t1 \(checkpoint:1\) by acme\/free-1\n  Adds helper\(\)\./);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('learn explain skipped renders the reason', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-learn-cli-'));
  try {
    const { io, out } = ioFor(home);
    const body: LearnExplanationBody = { taskId: 't1', status: 'skipped', reason: 'spend-excluded', detail: 'all candidate models are paid under free-only' };
    const { client } = stubClient({ '/v1/learning/tasks/t1/explain': body });
    const code = await runLearnCommand({ roots: rootsFor(home), action: 'explain', args: ['--task', 't1', '--project', 'p1'], json: false, client }, io);
    assert.equal(code, EXIT_OK);
    assert.match(out.join(''), /skipped: all candidate models are paid under free-only/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('learn with no controller reports unreachable (exit 4)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-learn-cli-'));
  try {
    const { io, err } = ioFor(home);
    const code = await runLearnCommand({ roots: rootsFor(home), action: 'status', args: ['--project', 'p1'], json: false }, io);
    assert.equal(code, EXIT_UNREACHABLE);
    assert.match(err.join(''), /unreachable/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
