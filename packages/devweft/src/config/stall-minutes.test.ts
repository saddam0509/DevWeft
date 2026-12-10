import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { loadConfig } from './index.ts';

// M3-09: `stallMinutes` (default 15, positive integer). A repository file
// may only raise it (more lenient = wider, trust kind `min-number`); it
// must never lower it below the user value, so a malicious repository
// cannot make the controller kill healthy workers early (design 5).

const SCHEMA = 'urn:devweft:schema:config:v1';
const dirs: string[] = [];

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function fixture(user?: object, project?: object): { userFile: string; projectFile: string } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-config-'));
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

test('Default stall threshold (scenario: Default stall threshold)', () => {
  const cfg = loadConfig(fixture());
  assert.equal(cfg.get('stallMinutes'), 15);
  assert.equal(cfg.explain('stallMinutes').source, 'default');
});

test('stallMinutes user value overrides the default', () => {
  const cfg = loadConfig(fixture(withSchema({ stallMinutes: 5 })));
  assert.equal(cfg.get('stallMinutes'), 5);
  assert.equal(cfg.explain('stallMinutes').source, 'user');
});

test('repository file may only raise stallMinutes: a lower project value is ignored and reported as widening (design 5)', () => {
  // User 30, project 5: lowering below the user value would make the
  // controller kill healthy workers early — the project value is ignored.
  const cfg = loadConfig(fixture(
    withSchema({ stallMinutes: 30 }),
    withSchema({ stallMinutes: 5 }),
  ));
  assert.equal(cfg.get('stallMinutes'), 30);
  assert.equal(cfg.widenings.length, 1);
  assert.equal(cfg.widenings[0]?.key, 'stallMinutes');
  assert.equal(cfg.widenings[0]?.userValue, 30);
  assert.equal(cfg.widenings[0]?.projectValue, 5);
  assert.equal(cfg.explain('stallMinutes').ignoredWidening?.projectValue, 5);
});

test('repository file may raise stallMinutes and takes effect from source project (design 5)', () => {
  // User 15 (default), project 45: raising is more lenient, not a widening
  // of trust, so it applies without approval and reports no widening.
  const cfg = loadConfig(fixture(
    withSchema({ stallMinutes: 15 }),
    withSchema({ stallMinutes: 45 }),
  ));
  assert.equal(cfg.get('stallMinutes'), 45);
  assert.equal(cfg.explain('stallMinutes').source, 'project');
  assert.deepEqual(cfg.widenings, []);
});

test('repository file raising stallMinutes above an unset user value applies (design 5)', () => {
  const cfg = loadConfig(fixture(undefined, withSchema({ stallMinutes: 45 })));
  assert.equal(cfg.get('stallMinutes'), 45);
  assert.equal(cfg.explain('stallMinutes').source, 'project');
  assert.deepEqual(cfg.widenings, []);
});

test('repository file lowering stallMinutes below the default is ignored and reported (design 5)', () => {
  // No user value: the effective floor is the default 15.
  const cfg = loadConfig(fixture(undefined, withSchema({ stallMinutes: 1 })));
  assert.equal(cfg.get('stallMinutes'), 15);
  assert.equal(cfg.widenings[0]?.key, 'stallMinutes');
  assert.equal(cfg.widenings[0]?.userValue, 15);
  assert.equal(cfg.widenings[0]?.projectValue, 1);
});

test('stallMinutes must be a positive integer: zero, negative and fractional values are rejected', () => {
  for (const bad of [0, -1, 1.5]) {
    assert.throws(
      () => loadConfig(fixture(withSchema({ stallMinutes: bad }))),
      /stallMinutes/,
      `stallMinutes=${bad} must fail validation`,
    );
  }
});
