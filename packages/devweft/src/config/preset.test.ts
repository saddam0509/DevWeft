import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig } from './index.ts';

// M6-04 (DW-021; ADR-031): preset-derived effective defaults. `student`
// derives spendPolicy free-only, learning on, maxWorkers 1; `standard`
// derives learning off and no spend value. Derivations apply at the layer the
// effective preset came from and go through the tighten-only rule exactly
// like directly-set values.

const SCHEMA = 'urn:devweft:schema:config:v1';
const dirs: string[] = [];

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function fixture(user?: object, project?: object): { userFile: string; projectFile: string } {
  const dir = mkdtempSync(join(tmpdirPath(), 'devweft-config-preset-'));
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

function tmpdirPath(): string {
  return process.env.TMPDIR ?? '/tmp';
}

const withSchema = (o: object) => ({ $schema: SCHEMA, ...o });

test('student preset sets free-only spend and learning on (user layer)', () => {
  const cfg = loadConfig(fixture(withSchema({ preset: 'student' })));
  assert.equal(cfg.get('spendPolicy'), 'free-only');
  assert.equal(cfg.explain('spendPolicy').source, 'user');
  assert.equal(cfg.get('learning'), true);
  assert.equal(cfg.explain('learning').source, 'user');
  assert.equal(cfg.get('maxWorkers'), 1);
  assert.equal(cfg.explain('maxWorkers').source, 'user');
});

test('standard preset keeps the learning layer off and writes no spend value', () => {
  const cfg = loadConfig(fixture(withSchema({ preset: 'standard' })));
  assert.equal(cfg.get('learning'), false);
  assert.equal(cfg.explain('learning').source, 'user');
  // No spend value derived: the built-in default stands.
  assert.equal(cfg.get('spendPolicy'), 'free-only');
  assert.equal(cfg.explain('spendPolicy').source, 'default');
});

test('a preset value stays individually overridable (user file beats student derivation)', () => {
  const cfg = loadConfig(fixture(withSchema({ preset: 'student', learning: false, spendPolicy: 'budget' })));
  assert.equal(cfg.get('learning'), false);
  assert.equal(cfg.explain('learning').source, 'user');
  assert.equal(cfg.get('spendPolicy'), 'budget');
  assert.equal(cfg.explain('spendPolicy').source, 'user');
});

test('the learning layer is off by default outside the student preset', () => {
  const cfg = loadConfig(fixture());
  assert.equal(cfg.get('learning'), false);
  assert.equal(cfg.explain('learning').source, 'default');
});

test('student preset turns the learning layer on', () => {
  const cfg = loadConfig(fixture(withSchema({ preset: 'student' })));
  assert.equal(cfg.get('learning'), true);
});

test('the learning layer can be turned on under the standard preset without changing spend', () => {
  const cfg = loadConfig(fixture(withSchema({ preset: 'standard', learning: true })));
  assert.equal(cfg.get('learning'), true);
  assert.equal(cfg.explain('learning').source, 'user');
  assert.equal(cfg.get('spendPolicy'), 'free-only');
  assert.equal(cfg.explain('spendPolicy').source, 'default');
});

test('project preset standard cannot widen the free-only user spend (reported)', () => {
  const cfg = loadConfig(fixture(
    withSchema({ preset: 'student', spendPolicy: 'free-only' }),
    withSchema({ preset: 'standard' }),
  ));
  // The project preset is refused: the effective preset stays the user's
  // `student`, so the derived spend is still free-only and learning still on.
  assert.equal(cfg.get('preset'), 'student');
  assert.equal(cfg.get('spendPolicy'), 'free-only');
  assert.equal(cfg.get('learning'), true);
  const presetExplain = cfg.explain('preset');
  assert.ok(presetExplain.ignoredWidening, 'the preset widening is reported');
  assert.equal(presetExplain.ignoredWidening?.approved, false);
  // No paid model becomes eligible through the preset: the effective spend
  // policy is still free-only.
  assert.equal(cfg.explain('spendPolicy').value, 'free-only');
});

test('project preset student tightens spend and reports source project', () => {
  const cfg = loadConfig(fixture(
    withSchema({ spendPolicy: 'budget' }),
    withSchema({ preset: 'student' }),
  ));
  assert.equal(cfg.get('spendPolicy'), 'free-only');
  assert.equal(cfg.explain('spendPolicy').source, 'project');
  assert.equal(cfg.get('learning'), true);
  assert.equal(cfg.explain('learning').source, 'project');
});

test('project preset does not bypass tighten-only approval', () => {
  const files = fixture(
    withSchema({ preset: 'student' }),
    withSchema({ preset: 'standard' }),
  );
  const denied = loadConfig(files);
  assert.equal(denied.get('preset'), 'student');
  assert.equal(denied.get('learning'), true);
  assert.ok(denied.explain('preset').ignoredWidening);
  assert.equal(denied.explain('preset').ignoredWidening?.approved, false);

  // With approval bound to the widening values, the project preset takes
  // effect exactly like a directly-set widening value.
  const approved = loadConfig({ ...files, isWideningApproved: () => true });
  assert.equal(approved.get('preset'), 'standard');
  assert.equal(approved.explain('preset').source, 'project');
  assert.equal(approved.explain('preset').ignoredWidening?.approved, true);
  assert.equal(approved.get('learning'), false);
});

test('maxWorkers preset derivation never widens (student derives the schema minimum)', () => {
  const cfg = loadConfig(fixture(withSchema({ preset: 'student', maxWorkers: 1 })));
  assert.equal(cfg.get('maxWorkers'), 1);
  assert.equal(cfg.explain('maxWorkers').source, 'user');
});

test('flag preset derives at flag layer', () => {
  const cfg = loadConfig({ ...fixture(), flags: { preset: 'student' } });
  assert.equal(cfg.get('learning'), true);
  assert.equal(cfg.explain('learning').source, 'flag');
  assert.equal(cfg.get('spendPolicy'), 'free-only');
  assert.equal(cfg.explain('spendPolicy').source, 'flag');
});
