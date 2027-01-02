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
import type { VaultCommandRunner } from './index.ts';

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
    const scan = scanBranchDiff(fx.repo, 'HEAD~1', [fx.secret]);
    assert.equal(scan.status, 'scanned');
    if (scan.status !== 'scanned') return;
    assert.equal(scan.findings.length, 1, 'the real internal diff must still be scanned');
    assert.equal(scan.findings[0]?.kind, 'vault-secret');
    assert.equal(existsSync(fx.markerFsmon), false, 'core.fsmonitor script must not run on the host');
    assert.equal(existsSync(fx.markerExt), false, 'diff.external script must not run on the host');
    assert.equal(existsSync(fx.markerHook), false, 'hooksPath hook must not run on the host');
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

// --- R-M04 (#115): scan unavailable is distinct from scanned-clean. A
// missing checkout, an absent base ref, a git failure or a throwing runner
// must never return an empty findings list that looks clean. ---

test('scanBranchDiff: missing checkout, absent base ref, git failure and runner throw are unavailable with causes', () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-leakguard-unavail-'));
  try {
    const neverCalled = (): never => { throw new Error('runner must not run for missing inputs'); };

    // No base ref and no repository for the merge-base fallback: still
    // unavailable/missing-base-ref, and git never runs (runner throws).
    const noBase = scanBranchDiff(root, null, [VAULT_SECRET], { runner: neverCalled });
    assert.deepEqual(noBase, {
      status: 'unavailable',
      reason: 'missing-base-ref',
      detail: `no base ref recorded for checkout ${root} and no repository supplied for the merge-base fallback`,
    });

    const blankBase = scanBranchDiff(root, '  ', [VAULT_SECRET], { runner: neverCalled });
    assert.equal(blankBase.status, 'unavailable');
    if (blankBase.status === 'unavailable') assert.equal(blankBase.reason, 'missing-base-ref');

    const absent = join(root, 'no-such-checkout');
    const missing = scanBranchDiff(absent, 'main', [VAULT_SECRET], { runner: neverCalled });
    assert.deepEqual(missing, {
      status: 'unavailable',
      reason: 'missing-checkout',
      detail: `checkout not found at ${absent}`,
    });

    const gitFailed = scanBranchDiff(root, 'main', [VAULT_SECRET], {
      runner: () => ({ status: 129, stdout: '', stderr: `fatal: ${VAULT_SECRET}` }),
      gitPath: '/usr/bin/git',
    });
    assert.equal(gitFailed.status, 'unavailable');
    if (gitFailed.status === 'unavailable') {
      assert.equal(gitFailed.reason, 'git-failed');
      assert.match(gitFailed.detail, /exited 129/);
    }
    assert.ok(!JSON.stringify(gitFailed).includes(VAULT_SECRET), 'detail must never quote git stderr');

    const threw = scanBranchDiff(root, 'main', [VAULT_SECRET], {
      runner: () => { throw new TypeError(`cannot spawn ${VAULT_SECRET}`); },
      gitPath: '/usr/bin/git',
    });
    assert.equal(threw.status, 'unavailable');
    if (threw.status === 'unavailable') {
      assert.equal(threw.reason, 'runner-threw');
      assert.match(threw.detail, /TypeError/);
    }
    assert.ok(!JSON.stringify(threw).includes(VAULT_SECRET), 'detail must never quote the thrown message');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('scanBranchDiff: a clean real diff scans clean (findings empty, status scanned)', () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-leakguard-clean-'));
  const repo = join(root, 'repo');
  mkdirSync(repo, { recursive: true });
  try {
    realGit(repo, 'init', '-q', '-b', 'main');
    writeFileSync(join(repo, 'f.txt'), 'one\n');
    realGit(repo, 'add', '.');
    realGit(repo, 'commit', '-q', '-m', 'init');
    writeFileSync(join(repo, 'f.txt'), 'one\nconst key = process.env.API_KEY;\n');
    realGit(repo, 'commit', '-aqm', 'clean change');
    const scan = scanBranchDiff(repo, 'HEAD~1', [VAULT_SECRET]);
    assert.deepEqual(scan, { status: 'scanned', findings: [] });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// --- R-M04 + R-M03 (#114): the checkout pointer validation runs before the
// scan when a repository path is supplied; a tampered pointer is
// unavailable and no host git runs on the checkout. ---

test('scanBranchDiff: tampered .git pointer with repositoryPath is unavailable/invalid-checkout and git never runs', () => {
  const fx = hostileRepo();
  try {
    // Replace the real .git directory with a pointer file escaping the
    // repository's worktrees area — the #114 tamper shape.
    rmSync(join(fx.repo, '.git'), { recursive: true, force: true });
    writeFileSync(join(fx.repo, '.git'), `gitdir: ${fx.root}\n`);
    let runnerCalls = 0;
    const scan = scanBranchDiff(fx.repo, 'HEAD~1', [fx.secret], {
      repositoryPath: fx.repo,
      runner: () => { runnerCalls += 1; return { status: 0, stdout: '', stderr: '' }; },
      gitPath: '/usr/bin/git',
    });
    assert.equal(scan.status, 'unavailable');
    if (scan.status === 'unavailable') {
      assert.equal(scan.reason, 'invalid-checkout');
      assert.match(scan.detail, /outside the expected worktrees area/);
    }
    assert.equal(runnerCalls, 0, 'no host git must run on a checkout whose pointer fails validation');
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

// --- R-M04 (#115) correction: a legacy task with no recorded base ref ---
// The serve/API creation path records the resolved base SHA at checkout
// creation (existing `base_ref` column, no migration). Rows created before
// that have baseRef null; the scan derives the base from the merge-base of
// the checkout HEAD and the repository HEAD. Only when that fails too is
// the result unavailable/missing-base-ref.

test('scanBranchDiff: legacy task with no recorded base ref scans via the merge-base fallback, clean diff passes', () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-leakguard-legacy-'));
  const repo = join(root, 'repo');
  mkdirSync(repo, { recursive: true });
  const checkout = join(root, 'checkout');
  try {
    realGit(repo, 'init', '-q', '-b', 'main');
    writeFileSync(join(repo, 'f.txt'), 'one\n');
    realGit(repo, 'add', '.');
    realGit(repo, 'commit', '-q', '-m', 'init');
    const baseSha = realGit(repo, 'rev-parse', 'HEAD');
    // A shared checkout on a task branch, like createCheckoutProvider makes.
    realGit(repo, 'clone', '--shared', '-q', '--branch', 'main', '--', repo, checkout);
    // Clean worker work on the task branch.
    writeFileSync(join(checkout, 'f.txt'), 'one\nconst clean = 1;\n');
    realGit(checkout, 'commit', '-aqm', 'clean work');
    // null baseRef, repository supplied: merge-base fallback finds baseSha.
    const scan = scanBranchDiff(checkout, null, [VAULT_SECRET], { repositoryPath: repo });
    assert.deepEqual(scan, { status: 'scanned', findings: [] });
    assert.ok(baseSha.length >= 7, 'fixture sanity: base SHA resolved');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('scanBranchDiff: legacy merge-base fallback still catches a fake secret in the diff', () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-leakguard-legacy-secret-'));
  const repo = join(root, 'repo');
  mkdirSync(repo, { recursive: true });
  const checkout = join(root, 'checkout');
  const secret = 'sk-fakeLegacySecret...a9F2';
  try {
    realGit(repo, 'init', '-q', '-b', 'main');
    writeFileSync(join(repo, 'f.txt'), 'one\n');
    realGit(repo, 'add', '.');
    realGit(repo, 'commit', '-q', '-m', 'init');
    realGit(repo, 'clone', '--shared', '-q', '--branch', 'main', '--', repo, checkout);
    writeFileSync(join(checkout, 'f.txt'), `one\nconst key = "${secret}";\n`);
    realGit(checkout, 'commit', '-aqm', 'leaky work');
    const scan = scanBranchDiff(checkout, null, [secret], { repositoryPath: repo });
    assert.equal(scan.status, 'scanned');
    if (scan.status !== 'scanned') return;
    assert.equal(scan.findings.length, 1);
    assert.equal(scan.findings[0]?.kind, 'vault-secret');
    assert.ok(!JSON.stringify(scan).includes(secret), 'findings must never carry the secret');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('scanBranchDiff: merge-base fallback failure is unavailable/missing-base-ref, never clean', () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-leakguard-legacy-fail-'));
  const repo = join(root, 'repo');
  mkdirSync(repo, { recursive: true });
  const checkout = join(root, 'checkout');
  try {
    realGit(repo, 'init', '-q', '-b', 'main');
    writeFileSync(join(repo, 'f.txt'), 'one\n');
    realGit(repo, 'add', '.');
    realGit(repo, 'commit', '-q', '-m', 'init');
    realGit(repo, 'clone', '--shared', '-q', '--branch', 'main', '--', repo, checkout);
    // Injected runner: the repository HEAD cannot be resolved (exit 128
    // with a secret in stderr, which must never surface). The fallback fails
    // closed as missing-base-ref before any diff runs.
    let diffRan = false;
    const runner: VaultCommandRunner = (_file, args) => {
      if (args.includes('diff')) diffRan = true;
      return { status: 128, stdout: '', stderr: `fatal: ${VAULT_SECRET} must never surface` };
    };
    const failed = scanBranchDiff(checkout, null, [VAULT_SECRET], { repositoryPath: repo, runner, gitPath: '/usr/bin/git' });
    assert.equal(failed.status, 'unavailable');
    if (failed.status === 'unavailable') {
      assert.equal(failed.reason, 'missing-base-ref');
      assert.match(failed.detail, /repository HEAD resolution exited 128/);
    }
    assert.ok(!JSON.stringify(failed).includes(VAULT_SECRET), 'fallback detail must never quote git output');
    assert.equal(diffRan, false, 'no diff runs when the base cannot be derived');
  } finally {
    rmSync(root, { recursive: true, force: true });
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

test('added lines that look like file headers are scanned as content', () => {
  const diff = (lines: string[]): string => ['diff --git a/a.md b/a.md', '--- a/a.md', '+++ b/a.md', `@@ -0,0 +1,${lines.length} @@`, ...lines, ''].join('\n');
  const want = (line: number) => [{ file: 'a.md', line, kind: 'vault-secret' }];
  assert.deepEqual(scanDiffText(diff([`+++ ${VAULT_SECRET}`]), [VAULT_SECRET]), want(1));
  assert.deepEqual(scanDiffText(diff(['+++ /dev/null', `+${VAULT_SECRET}`]), [VAULT_SECRET]), want(2));
  assert.deepEqual(scanDiffText(diff(['+++ other', `+${VAULT_SECRET}`]), [VAULT_SECRET]), want(2));
  assert.deepEqual(scanDiffText(diff(['+++ ']), [VAULT_SECRET]), []);
  const two = `${diff(['+ok'])}--- a/b.md\n+++ b/b.md\n@@ -0,0 +1 @@\n+${VAULT_SECRET}\n`;
  assert.deepEqual(scanDiffText(two, [VAULT_SECRET]), [{ file: 'b.md', line: 1, kind: 'vault-secret' }]);
});

test('scanBranchDiff completes for a branch adding a 2 MiB binary', () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-leakguard-bin-'));
  try {
    realGit(root, 'init', '-q', '-b', 'main');
    realGit(root, 'commit', '-q', '--allow-empty', '-m', 'init');
    writeFileSync(join(root, 'big.bin'), Buffer.alloc(2 * 1024 * 1024, Buffer.from('data\0line\n')));
    realGit(root, 'add', '.');
    realGit(root, 'commit', '-q', '-m', 'binary');
    assert.deepEqual(scanBranchDiff(root, 'HEAD~1', []), { status: 'scanned', findings: [] });
  } finally { rmSync(root, { recursive: true, force: true }); }
});
