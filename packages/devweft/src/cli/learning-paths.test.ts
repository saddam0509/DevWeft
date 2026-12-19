import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildLearningPathCatalogue } from '../learning/index.ts';
import { runLearningPathsCommand } from './learning-paths.ts';
import type { LearningPathsApiClient } from './learning-paths.ts';
import type { CliIo } from './index.ts';

function fakeIo(): { io: CliIo; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (s) => out.push(s),
    stderr: (s) => err.push(s),
    prompt: async () => '',
    isTTY: false,
    cwd: '/tmp',
    env: {},
    signal: new AbortController().signal,
  };
  return { io, out, err };
}

function stubClient(handler: (method: string, path: string) => unknown): LearningPathsApiClient {
  return {
    async request<T>(method: string, path: string) {
      return { ok: true, value: handler(method, path) as T };
    },
  };
}

test('devweft learn paths requests GET /v1/learning/paths and prints honest lines', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-learn-paths-'));
  try {
    const roots = { config: home, data: home, logs: home, cache: home };
    const cat = buildLearningPathCatalogue();
    const calls: string[] = [];
    const { io, out, err } = fakeIo();
    const code = await runLearningPathsCommand(
      {
        roots,
        json: false,
        connect: async () => ({
          ok: true,
          value: stubClient((method, path) => {
            calls.push(`${method} ${path}`);
            return cat;
          }),
        }),
      },
      io,
    );
    assert.equal(code, 0);
    assert.deepEqual(calls, ['GET /v1/learning/paths']);
    assert.equal(err.length, 0);
    const text = out.join('');
    assert.ok(text.includes('web-foundations'));
    assert.ok(text.includes('missing locally'));
    assert.ok(text.includes('planned'));
    assert.ok(text.includes('No pack is downloaded'));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('devweft learn paths --json prints the catalogue object and reports unreachable controller', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-learn-paths-'));
  try {
    const roots = { config: home, data: home, logs: home, cache: home };
    const cat = buildLearningPathCatalogue([{ id: 'pack.local-projects', version: '1.0.0' }]);
    const { io, out } = fakeIo();
    const code = await runLearningPathsCommand(
      { roots, json: true, connect: async () => ({ ok: true, value: stubClient(() => cat) }) },
      io,
    );
    assert.equal(code, 0);
    assert.equal(JSON.parse(out.join('')).totals.installedPacks, 1);
    const failed = fakeIo();
    const failCode = await runLearningPathsCommand(
      {
        roots,
        json: false,
        connect: async () => ({ ok: false, exitCode: 4, message: 'controller unreachable' }),
      },
      failed.io,
    );
    assert.equal(failCode, 4);
    assert.match(failed.err.join(''), /controller unreachable/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
