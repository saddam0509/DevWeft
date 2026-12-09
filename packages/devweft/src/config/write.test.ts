import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { loadConfig, setConfigValue, unsetConfigValue } from './index.ts';

const SCHEMA = 'urn:devweft:schema:config:v1';
const dirs: string[] = [];

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function fixture(): { dir: string; userFile: string; projectFile: string } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-config-'));
  dirs.push(dir);
  return {
    dir,
    userFile: join(dir, 'config', 'config.json'),
    projectFile: join(dir, 'repo', '.devweft', 'config.json'),
  };
}

test('setting a valid user value writes the file with $schema and get returns it', () => {
  const { userFile } = fixture();
  setConfigValue(userFile, 'testCommand', 'npm test');
  const raw = JSON.parse(readFileSync(userFile, 'utf8')) as Record<string, unknown>;
  assert.equal(raw['$schema'], SCHEMA);
  assert.equal(raw['testCommand'], 'npm test');
  assert.equal(loadConfig({ userFile }).get('testCommand'), 'npm test');
});

test('setting with --project targets the project file and leaves the user file unchanged', () => {
  const { userFile, projectFile } = fixture();
  setConfigValue(userFile, 'testCommand', 'npm test');
  const userBefore = readFileSync(userFile, 'utf8');
  setConfigValue(projectFile, 'testCommand', 'make test');
  assert.equal(readFileSync(userFile, 'utf8'), userBefore);
  const raw = JSON.parse(readFileSync(projectFile, 'utf8')) as Record<string, unknown>;
  assert.equal(raw['testCommand'], 'make test');
  assert.equal(loadConfig({ userFile, projectFile }).get('testCommand'), 'make test');
});

test('invalid set is refused naming file and key, and the target file is unchanged', () => {
  const { userFile } = fixture();
  setConfigValue(userFile, 'testCommand', 'npm test');
  const before = readFileSync(userFile, 'utf8');
  assert.throws(() => setConfigValue(userFile, 'budgetCeiling', -1), /config\.json/);
  assert.equal(readFileSync(userFile, 'utf8'), before);
  assert.throws(() => setConfigValue(userFile, 'nope' as never, 1), /unknown-key/);
  assert.throws(() => setConfigValue(userFile, 'token' as never, 'x'), /forbidden-key/);
  assert.equal(readFileSync(userFile, 'utf8'), before);
});

test('unset falls back to the next layer (built-in default)', () => {
  const { userFile } = fixture();
  setConfigValue(userFile, 'testCommand', 'npm test');
  unsetConfigValue(userFile, 'testCommand');
  assert.equal(loadConfig({ userFile }).get('testCommand'), '');
  assert.equal(loadConfig({ userFile }).explain('testCommand').source, 'default');
  const raw = JSON.parse(readFileSync(userFile, 'utf8')) as Record<string, unknown>;
  assert.equal('testCommand' in raw, false);
  assert.equal(raw['$schema'], SCHEMA);
});

test('unset of a key that is not set is a no-op success', () => {
  const { userFile } = fixture();
  setConfigValue(userFile, 'testCommand', 'npm test');
  unsetConfigValue(userFile, 'budgetCeiling');
  assert.equal(loadConfig({ userFile }).get('testCommand'), 'npm test');
});

test('set preserves other keys already in the file', () => {
  const { userFile } = fixture();
  mkdirSync(join(userFile, '..'), { recursive: true });
  writeFileSync(userFile, JSON.stringify({ $schema: SCHEMA, budgetCeiling: 25 }));
  setConfigValue(userFile, 'testCommand', 'npm test');
  const cfg = loadConfig({ userFile });
  assert.equal(cfg.get('budgetCeiling'), 25);
  assert.equal(cfg.get('testCommand'), 'npm test');
});

test('a refused write does not create a missing file', () => {
  const { userFile } = fixture();
  assert.throws(() => setConfigValue(userFile, 'budgetCeiling', -5));
  assert.equal(existsSync(userFile), false);
});
