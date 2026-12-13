// Leak guard (M9-02, ADR-041 decision 2; DW-023): the branch diff is
// scanned for exact vault secrets and known key patterns BEFORE a task
// may move to awaiting-review. Findings name file + line only — never
// the secret. Tests use fake keys only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hardenedGitArgs, hardenedGitEnv } from '../checkout/index.ts';
import { scanBranchDiff, scanDiffText } from './index.ts';

const VAULT_SECRET = 'sk-fakeVaultSecret...a9F2';

function diffWith(addedLine: string): string {
  return [
    'diff --git a/src/config.ts b/src/config.ts',
    'index 1111111..2222222 100644',
    '--- a/src/config.ts',
    '+++ b/src/config.ts',
    '@@ -10,3 +10,4 @@',
    ' const a = 1;',
    '+const key = "REPLACE_ME";',
    ' const b = 2;',
    '',
  ].join('\n').replace('REPLACE_ME', addedLine);
}

test('exact vault secret in an added line is found with file and line only', () => {
  const findings = scanDiffText(diffWith(`const key = "${VAULT_SECRET}";`), [VAULT_SECRET]);
  assert.equal(findings.length, 1);
  assert.equal(findings[0]?.file, 'src/config.ts');
  assert.equal(findings[0]?.line, 11);
  assert.equal(findings[0]?.kind, 'vault-secret');
  // The finding never carries the secret value.
  assert.ok(!JSON.stringify(findings).includes(VAULT_SECRET));
});

test('known patterns are found even when not a vault secret', () => {
  const cases: Array<[string, string]> = [
    ['sk-abcdefghijklmnopqrstuv', 'openai-key'],
    ['AIzaSyDfakeGoogleKey0123456789', 'google-api-key'],
    ['ghp_1234567890abcdefghijklmnopqrst', 'github-token'],
    ['xoxb-1234567890-abcdefghijkl', 'slack-token'],
  ];
  for (const [token, kind] of cases) {
    const findings = scanDiffText(diffWith(`const t = "${token}";`), []);
    assert.equal(findings.length, 1, `pattern ${kind} should be found`);
    assert.equal(findings[0]?.kind, kind);
    assert.ok(!JSON.stringify(findings).includes(token));
  }
});

test('clean diff reports no findings', () => {
  const findings = scanDiffText(diffWith('const key = process.env.API_KEY;'), [VAULT_SECRET]);
  assert.deepEqual(findings, []);
});

test('removed lines are never flagged (deleting a secret is the fix)', () => {
  const diff = [
    'diff --git a/src/config.ts b/src/config.ts',
    '--- a/src/config.ts',
    '+++ b/src/config.ts',
    '@@ -10,3 +10,3 @@',
    ` const key = "${VAULT_SECRET}";`,
    '-const old = "sk-abcdefghijklmnopqrstuv";',
    '+const key = process.env.API_KEY;',
    '',
  ].join('\n');
  assert.deepEqual(scanDiffText(diff, [VAULT_SECRET]), []);
});

test('context lines are never flagged', () => {
  const diff = [
    'diff --git a/docs/example.md b/docs/example.md',
    '--- a/docs/example.md',
    '+++ b/docs/example.md',
    '@@ -1,2 +1,2 @@',
    ' example token: sk-abcdefghijklmnopqrstuv',
    '+ordinary added line',
    '',
  ].join('\n');
  assert.deepEqual(scanDiffText(diff, [VAULT_SECRET]), []);
});

test('empty secret list still catches patterns; blank secrets never match', () => {
  const findings = scanDiffText(diffWith('const t = "sk-abcdefghijklmnopqrstuv";'), ['', '   ']);
  assert.equal(findings.length, 1);
  assert.equal(findings[0]?.kind, 'openai-key');
});

test('multi-file diff attributes findings to the right file and line', () => {
  const diff = [
    'diff --git a/a.ts b/a.ts',
    '--- a/a.ts',
    '+++ b/a.ts',
    '@@ -1,1 +1,2 @@',
    '+const clean = 1;',
    'diff --git a/b.ts b/b.ts',
    '--- a/b.ts',
    '+++ b/b.ts',
    '@@ -5,1 +5,2 @@',
    ' const x = 1;',
    '+const t = "ghp_1234567890abcdefghijklmnopqrst";',
    '',
  ].join('\n');
  const findings = scanDiffText(diff, []);
  assert.equal(findings.length, 1);
  assert.equal(findings[0]?.file, 'b.ts');
  assert.equal(findings[0]?.line, 6);
});

// --- R-M03 host-git hardening: the branch diff runs on an agent-writable
// checkout; config there must not execute agent programs on the host. ---

const realGitEnv = {
  ...process.env,
  GIT_AUTHOR_NAME: 'leak-guard-test',
  GIT_AUTHOR_EMAIL: 'leak-guard-test@example.invalid',
  GIT_COMMITTER_NAME: 'leak-guard-test',
  GIT_COMMITTER_EMAIL: 'leak-guard-test@example.invalid',
};

function realGit(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: realGitEnv });
  assert.equal(r.status, 0, `git ${args.join(' ')} failed: ${r.stderr ?? ''}`);
  return (r.stdout ?? '').trim();
}

/** A real repo whose config (agent-writable attack surface) is hostile. */
function hostileRepo(): { root: string; repo: string; markerFsmon: string; markerExt: string; markerHook: string; secret: string } {
  const root = mkdtempSync(join(tmpdir(), 'dw-leakguard-hostile-'));
  const repo = join(root, 'repo');
  mkdirSync(repo, { recursive: true });
  realGit(repo, 'init', '-q', '-b', 'main');
  writeFileSync(join(repo, 'f.txt'), 'one\n');
  realGit(repo, 'add', '.');
  realGit(repo, 'commit', '-q', '-m', 'init');
  const secret = 'sk-fakeHostileSecret...a9F2';
  writeFileSync(join(repo, 'f.txt'), `one\nconst key = "${secret}";\n`);
  realGit(repo, 'commit', '-aqm', 'add secret');
  const markerFsmon = join(root, 'MARKER_FSMON');
  const markerExt = join(root, 'MARKER_EXTDIFF');
  const markerHook = join(root, 'MARKER_HOOK');
  const fsmon = join(root, 'fsm.sh');
  writeFileSync(fsmon, `#!/bin/sh\ntouch ${markerFsmon}\nprintf 'tok\\0'\n`);
  chmodSync(fsmon, 0o755);
  const ext = join(root, 'ext.sh');
  writeFileSync(ext, `#!/bin/sh\ntouch ${markerExt}\nexit 0\n`);
  chmodSync(ext, 0o755);
  const hooks = join(root, 'hooks');
  mkdirSync(hooks, { recursive: true });
  writeFileSync(join(hooks, 'reference-transaction'), `#!/bin/sh\ntouch ${markerHook}\ncat >/dev/null\nexit 0\n`);
  chmodSync(join(hooks, 'reference-transaction'), 0o755);
  // The attack: agent-writable config naming agent programs.
  realGit(repo, 'config', 'core.fsmonitor', fsmon);
  realGit(repo, 'config', 'core.hooksPath', hooks);
  realGit(repo, 'config', 'diff.external', ext);
  return { root, repo, markerFsmon, markerExt, markerHook, secret };
}

test('scanBranchDiff on a hostile-config checkout executes nothing agent-controlled and still finds the secret', () => {
  const fx = hostileRepo();
  try {
    const findings = scanBranchDiff(fx.repo, 'HEAD~1', [fx.secret]);
    assert.equal(findings.length, 1, 'the real internal diff must still be scanned');
    assert.equal(findings[0]?.kind, 'vault-secret');
    assert.equal(existsSync(fx.markerFsmon), false, 'core.fsmonitor script must not run on the host');
    assert.equal(existsSync(fx.markerExt), false, 'diff.external script must not run on the host');
    assert.equal(existsSync(fx.markerHook), false, 'hooksPath hook must not run on the host');
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('control: plain git diff on the hostile repo WOULD fire the external-diff script', () => {
  const fx = hostileRepo();
  try {
    const r = spawnSync('git', ['-C', fx.repo, 'diff', 'HEAD~1', 'HEAD'], { encoding: 'utf8', env: realGitEnv });
    assert.equal(r.status, 0);
    assert.equal(existsSync(fx.markerExt), true, 'sanity: the fixture really attacks; hardening is what stops scanBranchDiff');
    // And the hardened argv directly: internal diff, no execution.
    rmSync(fx.markerExt, { force: true });
    const hardened = spawnSync('git', hardenedGitArgs(['-C', fx.repo, 'diff', 'HEAD~1', 'HEAD'], { diff: true }), { encoding: 'utf8', env: hardenedGitEnv(realGitEnv) });
    assert.equal(hardened.status, 0);
    assert.ok((hardened.stdout ?? '').startsWith('diff --git'), 'internal diff text expected');
    assert.equal(existsSync(fx.markerExt), false);
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});
