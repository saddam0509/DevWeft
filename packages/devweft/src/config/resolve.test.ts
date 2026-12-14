import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { loadConfig } from './index.ts';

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

test('built-in default applies when no file sets a key', () => {
  const cfg = loadConfig(fixture());
  assert.equal(cfg.get('spendPolicy'), 'free-only');
  assert.equal(cfg.explain('spendPolicy').source, 'default');
});

test('user file overrides the default and reports source user', () => {
  const cfg = loadConfig(fixture(withSchema({ testCommand: 'npm test' })));
  assert.equal(cfg.get('testCommand'), 'npm test');
  assert.equal(cfg.explain('testCommand').source, 'user');
});

test('project file overrides the user file for a non-trust key', () => {
  const cfg = loadConfig(fixture(withSchema({ testCommand: 'npm test' }), withSchema({ testCommand: 'make test' })));
  assert.equal(cfg.get('testCommand'), 'make test');
  assert.equal(cfg.explain('testCommand').source, 'project');
});

test('absent project file is not an error', () => {
  const cfg = loadConfig(fixture(withSchema({ testCommand: 'npm test' })));
  assert.equal(cfg.get('testCommand'), 'npm test');
  assert.deepEqual(cfg.widenings, []);
});

test('project settings do not leak across projects', () => {
  const a = loadConfig(fixture(undefined, withSchema({ testCommand: 'a-test' })));
  const b = loadConfig(fixture());
  assert.equal(a.get('testCommand'), 'a-test');
  assert.equal(b.get('testCommand'), '');
  assert.equal(b.explain('testCommand').source, 'default');
});

test('flag applies to one invocation only and wins over files', () => {
  const files = fixture(withSchema({ testCommand: 'npm test' }), withSchema({ testCommand: 'make test' }));
  const flagged = loadConfig({ ...files, flags: { testCommand: 'flag-test' } });
  assert.equal(flagged.get('testCommand'), 'flag-test');
  assert.equal(flagged.explain('testCommand').source, 'flag');
  const plain = loadConfig(files);
  assert.equal(plain.get('testCommand'), 'make test');
});

test('project narrows allowed runners: subset takes effect from project', () => {
  const cfg = loadConfig(fixture(
    withSchema({ allowedRunners: ['claude', 'codex'] }),
    withSchema({ allowedRunners: ['claude'] }),
  ));
  assert.deepEqual(cfg.get('allowedRunners'), ['claude']);
  assert.equal(cfg.explain('allowedRunners').source, 'project');
  assert.deepEqual(cfg.widenings, []);
});

test('project shrinks the egress allowlist', () => {
  const cfg = loadConfig(fixture(
    withSchema({ egressAllowlist: ['a.example', 'b.example'] }),
    withSchema({ egressAllowlist: ['a.example'] }),
  ));
  assert.deepEqual(cfg.get('egressAllowlist'), ['a.example']);
});

test('project lowers a budget', () => {
  const cfg = loadConfig(fixture(withSchema({ budgetCeiling: 100 }), withSchema({ budgetCeiling: 40 })));
  assert.equal(cfg.get('budgetCeiling'), 40);
  assert.equal(cfg.explain('budgetCeiling').source, 'project');
});

test('project makes approvals stricter', () => {
  const cfg = loadConfig(fixture(withSchema({ approvalMode: 'auto' }), withSchema({ approvalMode: 'manual' })));
  assert.equal(cfg.get('approvalMode'), 'manual');
  assert.equal(cfg.explain('approvalMode').source, 'project');
});

test('widening runners are ignored and reported', () => {
  const cfg = loadConfig(fixture(
    withSchema({ allowedRunners: ['claude'] }),
    withSchema({ allowedRunners: ['claude', 'codex'] }),
  ));
  assert.deepEqual(cfg.get('allowedRunners'), ['claude']);
  assert.equal(cfg.widenings.length, 1);
  assert.equal(cfg.widenings[0]?.key, 'allowedRunners');
  assert.deepEqual(cfg.explain('allowedRunners').ignoredWidening?.projectValue, ['claude', 'codex']);
});

test('widening egress is ignored and reported', () => {
  const cfg = loadConfig(fixture(
    withSchema({ egressAllowlist: ['a.example'] }),
    withSchema({ egressAllowlist: ['a.example', 'evil.example'] }),
  ));
  assert.deepEqual(cfg.get('egressAllowlist'), ['a.example']);
  assert.equal(cfg.widenings.length, 1);
  assert.equal(cfg.widenings[0]?.key, 'egressAllowlist');
});

test('widening a budget is ignored and reported', () => {
  const cfg = loadConfig(fixture(withSchema({ budgetCeiling: 10 }), withSchema({ budgetCeiling: 99 })));
  assert.equal(cfg.get('budgetCeiling'), 10);
  assert.equal(cfg.widenings[0]?.key, 'budgetCeiling');
});

test('widening approvals is ignored and reported', () => {
  const cfg = loadConfig(fixture(withSchema({ approvalMode: 'manual' }), withSchema({ approvalMode: 'auto' })));
  assert.equal(cfg.get('approvalMode'), 'manual');
  assert.equal(cfg.widenings[0]?.key, 'approvalMode');
});

test('a fresh clone grants nothing extra: every widening reported, user values effective', () => {
  const cfg = loadConfig(fixture(
    withSchema({ allowedRunners: ['claude'], budgetCeiling: 5 }),
    withSchema({ allowedRunners: ['claude', 'codex'], budgetCeiling: 500, spendPolicy: 'budget' }),
  ));
  assert.deepEqual(cfg.get('allowedRunners'), ['claude']);
  assert.equal(cfg.get('budgetCeiling'), 5);
  assert.equal(cfg.get('spendPolicy'), 'free-only');
  assert.deepEqual(cfg.widenings.map((w) => w.key).sort(), ['allowedRunners', 'budgetCeiling', 'spendPolicy']);
});

test('approval bound to the widening hash takes effect; changed values ask again; approval does not transfer', () => {
  const files = fixture(
    withSchema({ allowedRunners: ['claude'] }),
    withSchema({ allowedRunners: ['claude', 'codex'] }),
  );
  // Capture the binding the module asks about.
  let asked: { projectId: string; hash: string } | undefined;
  const probe = loadConfig({ ...files, projectId: 'A' });
  const hash = probe.widenings[0]?.hash;
  assert.ok(hash);
  const approve = (projectId: string, h: string) => {
    asked = { projectId, hash: h };
    return projectId === 'A' && h === hash;
  };
  const approved = loadConfig({ ...files, projectId: 'A', isWideningApproved: approve });
  assert.deepEqual(asked, { projectId: 'A', hash });
  assert.deepEqual(approved.get('allowedRunners'), ['claude', 'codex']);
  assert.equal(approved.explain('allowedRunners').source, 'project');
  assert.equal(approved.explain('allowedRunners').ignoredWidening?.approved, true);

  // Same approval, different project: ignored again.
  const other = loadConfig({ ...files, projectId: 'B', isWideningApproved: approve });
  assert.deepEqual(other.get('allowedRunners'), ['claude']);
  assert.equal(other.explain('allowedRunners').ignoredWidening?.approved, false);

  // Widening values changed after approval: hash differs, ignored again.
  const changed = fixture(
    withSchema({ allowedRunners: ['claude'] }),
    withSchema({ allowedRunners: ['claude', 'gemini'] }),
  );
  const stale = loadConfig({ ...changed, projectId: 'A', isWideningApproved: approve });
  assert.deepEqual(stale.get('allowedRunners'), ['claude']);
  assert.notEqual(stale.widenings[0]?.hash, hash);
});

test('invalid files fail closed with file and key path; invalid values are not effective', () => {
  assert.throws(
    () => loadConfig(fixture(withSchema({ nope: 1 }))),
    (err: unknown) => {
      assert.match(String(err), /unknown-key/);
      assert.match(String(err), /config\.json/);
      assert.match(String(err), /nope/);
      return true;
    },
  );
});

test('secret key in a file is rejected and never effective', () => {
  assert.throws(
    () => loadConfig(fixture(withSchema({ token: 'abc' }))),
    /forbidden-key/,
  );
});

test('missing $schema in a file is an error naming the file', () => {
  assert.throws(
    () => loadConfig(fixture({ testCommand: 'x' })),
    /missing-schema/,
  );
});

test('unparseable JSON fails closed naming the file', () => {
  const files = fixture();
  mkdirSync(join(files.userFile, '..'), { recursive: true });
  writeFileSync(files.userFile, '{not json');
  assert.throws(() => loadConfig(files), /invalid-json/);
});

test('get/explain reject unknown keys at runtime', () => {
  const cfg = loadConfig(fixture());
  const bad = 'nope' as never;
  assert.throws(() => cfg.get(bad), /unknown-key/);
  assert.throws(() => cfg.explain(bad), /unknown-key/);
});

test('Defaults keep refresh and gateway off (scenario: Defaults keep refresh and gateway off)', () => {
  const cfg = loadConfig(fixture());
  assert.equal(cfg.get('catalogueRefresh'), false);
  assert.equal(cfg.explain('catalogueRefresh').source, 'default');
  assert.equal(cfg.get('gatewayBaseUrl'), '');
  assert.equal(cfg.explain('gatewayBaseUrl').source, 'default');
});

test('Project file cannot widen catalogue refresh (scenario: Project file cannot widen catalogue refresh)', () => {
  const cfg = loadConfig(fixture(
    withSchema({ catalogueRefresh: false }),
    withSchema({ catalogueRefresh: true }),
  ));
  assert.equal(cfg.get('catalogueRefresh'), false);
  assert.equal(cfg.widenings[0]?.key, 'catalogueRefresh');
  assert.equal(cfg.explain('catalogueRefresh').ignoredWidening?.projectValue, true);
});

test('Project file cannot set the gateway (scenario: Project file cannot set the gateway)', () => {
  const cfg = loadConfig(fixture(
    withSchema({ gatewayBaseUrl: 'http://127.0.0.1:20128' }),
    withSchema({ gatewayBaseUrl: 'http://127.0.0.1:9999' }),
  ));
  assert.equal(cfg.get('gatewayBaseUrl'), 'http://127.0.0.1:20128');
  assert.equal(cfg.widenings[0]?.key, 'gatewayBaseUrl');
  assert.equal(cfg.explain('gatewayBaseUrl').ignoredWidening?.projectValue, 'http://127.0.0.1:9999');

  const unset = loadConfig(fixture(undefined, withSchema({ gatewayBaseUrl: 'http://127.0.0.1:9999' })));
  assert.equal(unset.get('gatewayBaseUrl'), '');
  assert.equal(unset.explain('gatewayBaseUrl').ignoredWidening?.projectValue, 'http://127.0.0.1:9999');
});

test('Editor command defaults empty, user-only (project-files-and-overview 1.3)', () => {
  const cfg = loadConfig(fixture());
  assert.equal(cfg.get('editor.command'), '');
  assert.equal(cfg.explain('editor.command').source, 'default');

  const withUser = loadConfig(fixture(
    withSchema({ 'editor.command': 'code -w' }),
    withSchema({ 'editor.command': 'evil-editor' }),
  ));
  assert.equal(withUser.get('editor.command'), 'code -w');
  assert.equal(withUser.widenings[0]?.key, 'editor.command');
  assert.equal(withUser.explain('editor.command').ignoredWidening?.projectValue, 'evil-editor');

  const unset = loadConfig(fixture(undefined, withSchema({ 'editor.command': 'evil-editor' })));
  assert.equal(unset.get('editor.command'), '');
  assert.equal(unset.explain('editor.command').ignoredWidening?.projectValue, 'evil-editor');
});

test('Non-loopback gateway URL is rejected (scenario: Non-loopback gateway URL is rejected)', () => {
  assert.throws(
    () => loadConfig(fixture(withSchema({ gatewayBaseUrl: 'https://example.com' }))),
    /gatewayBaseUrl/,
  );
});

test('array values returned by get are copies, not the stored layer', () => {
  const cfg = loadConfig(fixture(withSchema({ allowedRunners: ['claude'] })));
  (cfg.get('allowedRunners') as string[]).push('evil');
  assert.deepEqual(cfg.get('allowedRunners'), ['claude']);
});
