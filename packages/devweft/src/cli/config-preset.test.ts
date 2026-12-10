import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { loadConfig } from '../config/index.ts';
import { runConfigCommand } from './config.ts';
import { EXIT_OK } from './client.ts';
import type { CliIo } from './index.ts';

// M6-04 (DW-021; ADR-031): `devweft config preset <student|standard>` writes
// the ordinary `preset` key only, through the validated write path; the
// derived effective values follow in `loadConfig` and stay explainable.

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

test('config preset student writes only the preset key and derives learning on', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-config-preset-cli-'));
  try {
    const roots = rootsFor(home);
    Platform.ensureRoots(roots);
    const { io, out } = ioFor(home);
    const code = await runConfigCommand({ roots, action: 'preset', preset: 'student', project: false, all: false, json: false, cwd: home }, io);
    assert.equal(code, EXIT_OK);
    assert.match(out.join(''), /preset = student/);
    const userFile = join(roots.config, 'config.json');
    const written = JSON.parse(readFileSync(userFile, 'utf8')) as Record<string, unknown>;
    assert.equal(written.preset, 'student');
    assert.equal('learning' in written, false, 'no derived value is written');
    assert.equal('spendPolicy' in written, false, 'no derived spend value is written');
    const cfg = loadConfig({ userFile });
    assert.equal(cfg.get('learning'), true);
    assert.equal(cfg.explain('learning').source, 'user');
    assert.equal(cfg.get('spendPolicy'), 'free-only');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('config preset standard derives learning off and keeps the default spend', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-config-preset-cli-'));
  try {
    const roots = rootsFor(home);
    Platform.ensureRoots(roots);
    const { io } = ioFor(home);
    const code = await runConfigCommand({ roots, action: 'preset', preset: 'standard', project: false, all: false, json: false, cwd: home }, io);
    assert.equal(code, EXIT_OK);
    const cfg = loadConfig({ userFile: join(roots.config, 'config.json') });
    assert.equal(cfg.get('learning'), false);
    assert.equal(cfg.explain('spendPolicy').source, 'default');
    assert.equal(cfg.get('spendPolicy'), 'free-only');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('config preset --project targets the project file only', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-config-preset-cli-'));
  try {
    const roots = rootsFor(home);
    Platform.ensureRoots(roots);
    mkdirSync(join(home, '.devweft'), { recursive: true });
    const { io } = ioFor(home);
    const code = await runConfigCommand({ roots, action: 'preset', preset: 'student', project: true, all: false, json: false, cwd: home }, io);
    assert.equal(code, EXIT_OK);
    const projectFile = join(home, '.devweft', 'config.json');
    assert.ok(existsSync(projectFile));
    const written = JSON.parse(readFileSync(projectFile, 'utf8')) as Record<string, unknown>;
    assert.equal(written.preset, 'student');
    const userFile = join(roots.config, 'config.json');
    const userWritten = existsSync(userFile) ? JSON.parse(readFileSync(userFile, 'utf8')) as Record<string, unknown> : {};
    assert.equal('preset' in userWritten, false, 'user file untouched');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('config preset with a missing name fails without writing', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-config-preset-cli-'));
  try {
    const roots = rootsFor(home);
    Platform.ensureRoots(roots);
    const { io, out } = ioFor(home);
    const code = await runConfigCommand({ roots, action: 'preset', project: false, all: false, json: false, cwd: home }, io);
    assert.notEqual(code, EXIT_OK);
    assert.equal(out.join(''), '');
    assert.equal(existsSync(join(roots.config, 'config.json')), false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
