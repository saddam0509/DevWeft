import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRedactor } from './redactor.ts';

test('clean text passes through unchanged (scenario: Clean text passes through unchanged)', () => {
  const r = createRedactor();
  const text = 'deploy finished; 3 tests, all green';
  assert.equal(r.redact(text), text);
});

test('exact-match registered secret is redacted everywhere', () => {
  const r = createRedactor();
  r.registerSecret('s3cr3t-value');
  assert.equal(
    r.redact('the key is s3cr3t-value, ok?'),
    'the key is [REDACTED:secret], ok?',
  );
});

test('a near-miss value is not treated as the registered secret', () => {
  const r = createRedactor();
  r.registerSecret('s3cr3t-value');
  // A longer token that merely contains the secret as substring is still
  // exact-matched for the secret part; a different value is untouched.
  assert.equal(r.redact('other-value'), 'other-value');
});

test('OpenAI-style key shape (scenario: OpenAI-style key shape)', () => {
  const r = createRedactor();
  assert.equal(
    r.redact('sk-projAbcdef1234567890 done'),
    '[REDACTED:openai-key] done',
  );
});

test('GitHub classic token shape (scenario: GitHub classic token shape)', () => {
  const r = createRedactor();
  assert.equal(
    r.redact('ghp_abcdefghij1234567890ABCDEF end'),
    '[REDACTED:github-token] end',
  );
});

test('GitHub fine-grained token shape (scenario: GitHub fine-grained token shape)', () => {
  const r = createRedactor();
  assert.equal(
    r.redact('github_pat_abcdefghij1234567890ABCDEF end'),
    '[REDACTED:github-token] end',
  );
});

test('Slack token shape (scenario: Slack token shape)', () => {
  const r = createRedactor();
  assert.equal(
    r.redact('xoxb-1234567890-abcdefghij end'),
    '[REDACTED:slack-token] end',
  );
});

test('AWS access key id shape (scenario: AWS access key id shape)', () => {
  const r = createRedactor();
  assert.equal(
    r.redact('key AKIAIOSFODNN7EXAMPLE here'),
    'key [REDACTED:aws-access-key] here',
  );
});

test('Authorization bearer value (scenario: Authorization bearer value)', () => {
  const r = createRedactor();
  const out = r.redact('Authorization: Bearer abcDEF1234567890');
  assert.equal(out, '[REDACTED:bearer]');
  assert.ok(!out.includes('abcDEF1234567890'));
});

test('private key block (scenario: Private key block)', () => {
  const r = createRedactor();
  const pem = [
    '-----BEGIN OPENSSH PRIVATE KEY-----',
    'b3BlbnNzaC1rZXktdjE=',
    '-----END OPENSSH PRIVATE KEY-----',
  ].join('\n');
  assert.equal(r.redact(`before ${pem} after`), 'before [REDACTED:private-key] after');
});

test('short lookalikes of token shapes pass through unchanged', () => {
  const r = createRedactor();
  const text = 'sk-short ghp_short github_pat_short xox AKIA123';
  assert.equal(r.redact(text), text);
});

test('empty and whitespace-only secrets are ignored at registration', () => {
  const r = createRedactor();
  r.registerSecret('');
  r.registerSecret('   ');
  assert.equal(r.redact('nothing to hide here'), 'nothing to hide here');
});

test('registering the same secret twice is harmless', () => {
  const r = createRedactor();
  r.registerSecret('dup-secret');
  r.registerSecret('dup-secret');
  assert.equal(r.redact('dup-secret!'), '[REDACTED:secret]!');
});
