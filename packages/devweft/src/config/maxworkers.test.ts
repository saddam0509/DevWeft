import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig } from './index.ts';
import { KEY_SPECS, specFor } from './schema.ts';

// M6-01 task 2.1 (configuration spec; DW-021; ADR-031): `maxWorkers` is a
// positive integer with default 2, capped only downward by a repository
// file (trust kind max-number, like budgetCeiling). Never pin a schema
// version: the $schema constant is shared.

const SCHEMA = 'urn:devweft:schema:config:v1';
const dirs: string[] = [];

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function fixture(user?: object, project?: object): { userFile: string; projectFile: string } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-maxworkers-'));
  dirs.push(dir);
  const userFile = join(dir, 'config', 'config.json');
  const projectFile = join(dir, 'repo', '.devweft', 'config.json');
  if (user) {
    mkdirSync(join(dir, 'config'), { recursive: true });
    writeFileSync(userFile, JSON.stringify(user));
  }
  if (project) {
    mkdirSync(join(dir, 'repo', '.devweft'), { recursive: true });
    writeFileSync(projectFile, JSON.stringify(project));
  }
  return { userFile, projectFile };
}

const withSchema = (o: object) => ({ $schema: SCHEMA, ...o });

test('maxWorkers spec: positive-integer kind with default 2 and max-number trust', () => {
  const spec = specFor('maxWorkers');
  assert.ok(spec);
  assert.equal(spec.kind, 'number');
  assert.equal(spec.minimum, 1);
  assert.equal(spec.default, 2);
  assert.deepEqual(spec.trust, { kind: 'max-number' });
  assert.ok(KEY_SPECS.some((s) => s.key === 'maxWorkers'));
});

test('default cap applies when no file sets maxWorkers (scenario: Default cap)', () => {
  const cfg = loadConfig(fixture());
  assert.equal(cfg.get('maxWorkers'), 2);
  assert.equal(cfg.explain('maxWorkers').source, 'default');
});

test('repository file cannot raise the cap (scenario: Repository file cannot raise the cap)', () => {
  const cfg = loadConfig(fixture(withSchema({ maxWorkers: 4 }), withSchema({ maxWorkers: 8 })));
  assert.equal(cfg.get('maxWorkers'), 4);
  assert.equal(cfg.widenings.length, 1);
  assert.equal(cfg.widenings[0]?.key, 'maxWorkers');
  assert.equal(cfg.explain('maxWorkers').ignoredWidening?.userValue, 4);
  assert.equal(cfg.explain('maxWorkers').ignoredWidening?.projectValue, 8);
});

test('repository file may lower the cap (max-number tighten-only)', () => {
  const cfg = loadConfig(fixture(withSchema({ maxWorkers: 4 }), withSchema({ maxWorkers: 1 })));
  assert.equal(cfg.get('maxWorkers'), 1);
  assert.equal(cfg.explain('maxWorkers').source, 'project');
  assert.deepEqual(cfg.widenings, []);
});

test('user file value applies when set above the default', () => {
  const cfg = loadConfig(fixture(withSchema({ maxWorkers: 6 })));
  assert.equal(cfg.get('maxWorkers'), 6);
  assert.equal(cfg.explain('maxWorkers').source, 'user');
});

// worker-memory-budget: per-worker RAM budget, default 1024 MB, user-only.
test('workerMemoryMb defaults to 1024; a repository file cannot lower it (scenario: A repository file cannot lower the per-worker budget)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-worker-mem-'));
  dirs.push(dir);
  const userFile = join(dir, 'config.json');
  const projectFile = join(dir, 'project.json');
  assert.equal(loadConfig({ userFile, projectFile }).get('workerMemoryMb'), 1024);
  writeFileSync(projectFile, JSON.stringify({ $schema: SCHEMA, workerMemoryMb: 256 }));
  const cfg = loadConfig({ userFile, projectFile });
  assert.equal(cfg.get('workerMemoryMb'), 1024);
  assert.ok(cfg.widenings.some((w) => w.key === 'workerMemoryMb'), 'project value reported');
  assert.equal(specFor('workerMemoryMb')?.minimum, 256);
});
