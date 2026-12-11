import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { loadConfig, setConfigValue } from './index.ts';
import type { ConfigValue } from './index.ts';
import { defaultRolesConfig } from '../roles/index.ts';
import type { RoleRules, RolesConfig } from '../roles/index.ts';

// M9-04 (ADR-041 decision 6, ADR-031): the `roles` config key holds a
// RolesConfig object, validates through the roles validator, and a
// project file may only tighten it.

const SCHEMA = 'urn:devweft:schema:config:v1';
const dirs: string[] = [];

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function fixture(user?: object, project?: object): { userFile: string; projectFile: string } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-rolescfg-'));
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

/** Full RoleRules with the permissive defaults filled in. */
function rules(over: Partial<RoleRules> = {}): RoleRules {
  return { freeOnly: false, budgetCeiling: null, requireToolCalls: false, egmReview: 'off', ...over };
}

function withCoder(base: RolesConfig, patch: Partial<RolesConfig['assignments'][number]>): RolesConfig {
  return {
    version: 1,
    assignments: base.assignments.map((a) => (a.role === 'coder'
      ? { ...a, ...patch, rules: patch.rules ? { ...a.rules, ...patch.rules } : a.rules }
      : a)),
  };
}

test('default roles value reproduces today: every role empty chain', () => {
  const cfg = loadConfig(fixture());
  const value = cfg.get('roles') as unknown as RolesConfig;
  assert.deepEqual(value, defaultRolesConfig());
  assert.equal(cfg.explain('roles').source, 'default');
});

test('user roles value loads and reports source user', () => {
  const roles = withCoder(defaultRolesConfig(), { chain: ['acme/free-a'] });
  const cfg = loadConfig(fixture(withSchema({ roles })));
  assert.deepEqual(cfg.get('roles') as unknown as RolesConfig, roles);
  assert.equal(cfg.explain('roles').source, 'user');
});

test('project roles may tighten a chain', () => {
  const user = withCoder(defaultRolesConfig(), { chain: ['acme/free-a', 'acme/paid-b'] });
  const project = withCoder(defaultRolesConfig(), { chain: ['acme/free-a'] });
  const cfg = loadConfig(fixture(withSchema({ roles: user }), withSchema({ roles: project })));
  const value = cfg.get('roles') as unknown as RolesConfig;
  assert.deepEqual(value.assignments.find((a) => a.role === 'coder')?.chain, ['acme/free-a']);
  assert.equal(cfg.explain('roles').source, 'project');
});

test('project roles widening a chain is ignored and reported', () => {
  const user = withCoder(defaultRolesConfig(), { chain: ['acme/free-a'] });
  const project = withCoder(defaultRolesConfig(), { chain: ['acme/free-a', 'evil/x'] });
  const cfg = loadConfig(fixture(withSchema({ roles: user }), withSchema({ roles: project })));
  const value = cfg.get('roles') as unknown as RolesConfig;
  assert.deepEqual(value.assignments.find((a) => a.role === 'coder')?.chain, ['acme/free-a']);
  assert.equal(cfg.widenings.length, 1);
  assert.equal(cfg.widenings[0]?.key, 'roles');
});

test('project roles loosening a rule is ignored and reported', () => {
  const user = withCoder(defaultRolesConfig(), { rules: rules({ freeOnly: true }) });
  const project = withCoder(defaultRolesConfig(), { rules: rules({ freeOnly: false }) });
  const cfg = loadConfig(fixture(withSchema({ roles: user }), withSchema({ roles: project })));
  const value = cfg.get('roles') as unknown as RolesConfig;
  assert.equal(value.assignments.find((a) => a.role === 'coder')?.rules.freeOnly, true);
  assert.equal(cfg.widenings.length, 1);
});

test('project roles raising a budget ceiling is widening', () => {
  const user = withCoder(defaultRolesConfig(), { rules: rules({ budgetCeiling: 5 }) });
  const project = withCoder(defaultRolesConfig(), { rules: rules({ budgetCeiling: 50 }) });
  const cfg = loadConfig(fixture(withSchema({ roles: user }), withSchema({ roles: project })));
  const value = cfg.get('roles') as unknown as RolesConfig;
  assert.equal(value.assignments.find((a) => a.role === 'coder')?.rules.budgetCeiling, 5);
  assert.equal(cfg.widenings.length, 1);
});

test('project roles may lower a budget ceiling (tightening)', () => {
  const user = withCoder(defaultRolesConfig(), { rules: rules({ budgetCeiling: 50 }) });
  const project = withCoder(defaultRolesConfig(), { rules: rules({ budgetCeiling: 5 }) });
  const cfg = loadConfig(fixture(withSchema({ roles: user }), withSchema({ roles: project })));
  const value = cfg.get('roles') as unknown as RolesConfig;
  assert.equal(value.assignments.find((a) => a.role === 'coder')?.rules.budgetCeiling, 5);
  assert.equal(cfg.widenings.length, 0);
});

test('project roles re-enabling a disabled role is widening', () => {
  const user = withCoder(defaultRolesConfig(), { enabled: false });
  const project = withCoder(defaultRolesConfig(), { enabled: true });
  const cfg = loadConfig(fixture(withSchema({ roles: user }), withSchema({ roles: project })));
  const value = cfg.get('roles') as unknown as RolesConfig;
  assert.equal(value.assignments.find((a) => a.role === 'coder')?.enabled, false);
  assert.equal(cfg.widenings.length, 1);
});

test('malformed roles values fail validation at load', () => {
  const bad = { ...defaultRolesConfig(), version: 2 };
  assert.throws(
    () => loadConfig(fixture(withSchema({ roles: bad }))),
    /invalid-value|version/,
  );
});

test('setConfigValue writes roles through the validated path and rejects bad values', () => {
  const { userFile } = fixture();
  const roles = withCoder(defaultRolesConfig(), { chain: ['acme/free-a'] });
  setConfigValue(userFile, 'roles', roles as unknown as ConfigValue);
  const cfg = loadConfig({ userFile });
  assert.deepEqual((cfg.get('roles') as unknown as RolesConfig).assignments.find((a) => a.role === 'coder')?.chain, ['acme/free-a']);

  const bad = { ...roles, assignments: [...roles.assignments, roles.assignments[0]] } as unknown as ConfigValue;
  assert.throws(() => setConfigValue(userFile, 'roles', bad));
  // Rejected write left the file byte-identical in effect.
  const after = loadConfig({ userFile });
  assert.deepEqual((after.get('roles') as unknown as RolesConfig).assignments.find((a) => a.role === 'coder')?.chain, ['acme/free-a']);
});
