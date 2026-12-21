import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCli } from './index.ts';
import type { CliIo } from './index.ts';

function io(): { io: CliIo; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    io: {
      stdout: (t) => out.push(t),
      stderr: (t) => err.push(t),
      prompt: async () => '',
      cwd: process.cwd(),
      env: {},
    },
  };
}

test('architect status prints the built-in plan as text and JSON', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-cli-architect-'));
  try {
    const home = join(dir, 'home');

    const text = io();
    const textRes = await runCli(['--home', home, 'architect', 'status', '--weight', 'heavy'], text.io);
    assert.equal(textRes.code, 0, text.err.join(''));
    const lines = text.out.join('');
    assert.match(lines, /^architecture: /);
    assert.match(lines, /task weight: heavy -> \w+ step/);
    assert.match(lines, /note: /);
    assert.match(lines, /not listed/, 'no model is listed in allowedRunners, so none is chosen');

    const json = io();
    const jsonRes = await runCli(['--home', home, 'architect', 'status', '--weight', 'small', '--json'], json.io);
    assert.equal(jsonRes.code, 0, json.err.join(''));
    const parsed = JSON.parse(json.out.join('')) as { source: string; weight: string; plan: { step: string; statuses: unknown[] } };
    assert.equal(parsed.weight, 'small');
    assert.equal(typeof parsed.source, 'string');
    assert.ok(parsed.plan.statuses.length > 0);
    assert.equal(typeof parsed.plan.step, 'string');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('architect status refuses an unknown weight, an unknown argument and an invalid config', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-cli-architect-bad-'));
  try {
    const home = join(dir, 'home');

    const weight = io();
    assert.equal((await runCli(['--home', home, 'architect', 'status', '--weight', 'huge'], weight.io)).code, 2);
    assert.match(weight.err.join(''), /unknown weight/);

    const extra = io();
    assert.equal((await runCli(['--home', home, 'architect', 'status', '--nope'], extra.io)).code, 2);
    assert.match(extra.err.join(''), /unknown argument "--nope"/);

    // First run to create the home layout, then damage architecture.json.
    const probe = io();
    assert.equal((await runCli(['--home', home, 'architect', 'status', '--json'], probe.io)).code, 0, probe.err.join(''));
    mkdirSync(join(home, 'config'), { recursive: true });
    writeFileSync(join(home, 'config', 'architecture.json'), '{"version":');
    const bad = io();
    const badRes = await runCli(['--home', home, 'architect', 'status'], bad.io);
    assert.equal(badRes.code, 1);
    assert.match(bad.err.join(''), /the config is invalid/);
    assert.equal(bad.out.join(''), '', 'an invalid config prints no plan');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
