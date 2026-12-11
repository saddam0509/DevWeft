// Leak guard (M9-02, ADR-041 decision 2; DW-023): the branch diff is
// scanned for exact vault secrets and known key patterns BEFORE a task
// may move to awaiting-review. Findings name file + line only — never
// the secret. Tests use fake keys only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scanDiffText } from './index.ts';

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
