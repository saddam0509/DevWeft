import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAllowlist, scanText, scanTree, suggestAllowEntries } from './secret-scan.ts';

// Fixture secrets are assembled at runtime so no literal secret ever lands in
// a committed file the scanner walks (this test file is also excluded).
const joinParts = (...parts: string[]): string => parts.join('');
const AWS_KEY = joinParts('AKIA', 'IOSFODNN7EXAMPLE');
const GH_TOKEN = joinParts('ghp_', 'a'.repeat(36));
const SLACK_TOKEN = joinParts('xoxb-', '123456789012-abcdefghijkl');
const JWT = joinParts('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9', '.', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0', '.', 'dozjgNryP4J3jVmNHl0w5N_XgL0n3AA');
const PRIVATE_KEY_HEADER = joinParts('-----BEGIN ', 'RSA PRIVATE KEY-----');
const BEARER = joinParts('Authorization: Bearer ', 'aBcDeFgHiJkLmNoPqRsTuVwXyZ0123456789');
const FAKE_PASSWORD = joinParts('hunter', '2'.repeat(10));
const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');

test('private key header is detected', () => {
  const findings = scanText('key.pem', `data\n${PRIVATE_KEY_HEADER}\nMIIB...`);
  assert.equal(findings.length, 1);
  assert.equal(findings[0]!.rule, 'private-key');
  assert.equal(findings[0]!.path, 'key.pem');
  assert.equal(findings[0]!.line, 2);
});

test('aws access key id is detected', () => {
  const findings = scanText('config.ts', `const key = "${AWS_KEY}";`);
  assert.ok(findings.some((f) => f.rule === 'aws-access-key-id'), JSON.stringify(findings));
});

test('github tokens are detected (classic and fine-grained)', () => {
  const classic = scanText('a.txt', GH_TOKEN);
  assert.ok(classic.some((f) => f.rule === 'github-token'));
  const fineGrained = scanText('a.txt', joinParts('github_pat_', '1'.repeat(30)));
  assert.ok(fineGrained.some((f) => f.rule === 'github-token'));
});

test('slack and jwt tokens are detected', () => {
  assert.ok(scanText('a.txt', SLACK_TOKEN).some((f) => f.rule === 'slack-token'));
  assert.ok(scanText('a.txt', JWT).some((f) => f.rule === 'jwt'));
});

test('authorization bearer header is detected', () => {
  const findings = scanText('a.txt', BEARER);
  assert.ok(findings.some((f) => f.rule === 'bearer-token'));
});

test('generic secret assignment is detected', () => {
  const findings = scanText('app.ts', `const password = "${FAKE_PASSWORD}";`);
  assert.ok(findings.some((f) => f.rule === 'generic-secret-assignment'));
});

test('placeholders and env references are not flagged', () => {
  const clean = [
    'const apiKey = "your-api-key-here";',
    'const secret = "placeholder";',
    'const token = process.env.MY_TOKEN;',
    'const password = "xxxxxxxxxxxx";',
    'export const VERSION = "0.0.0";',
    'plain prose with no secrets at all',
  ].join('\n');
  assert.deepEqual(scanText('clean.ts', clean), []);
});

test('findings never contain the secret value', () => {
  const text = [AWS_KEY, GH_TOKEN, SLACK_TOKEN, JWT, FAKE_PASSWORD].join('\n');
  const rendered = JSON.stringify(scanText('leaky.txt', text));
  for (const secret of [AWS_KEY, GH_TOKEN, SLACK_TOKEN, JWT, FAKE_PASSWORD]) {
    assert.ok(!rendered.includes(secret), `finding leaked ${secret.slice(0, 6)}…`);
  }
  assert.ok(rendered.includes('private-key') || rendered.includes('aws-access-key-id'));
});

test('empty and clean text yield no findings', () => {
  assert.deepEqual(scanText('empty.txt', ''), []);
  assert.deepEqual(scanText('notes.md', '# Notes\nNothing sensitive here.\n'), []);
});

test('scanTree flags a committed .env file but allows .env.example', () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-secret-scan-'));
  try {
    mkdirSync(join(root, 'sub'), { recursive: true });
    writeFileSync(join(root, '.env'), 'TOKEN=whatever\n');
    writeFileSync(join(root, '.env.example'), 'TOKEN=placeholder\n');
    writeFileSync(join(root, 'sub', 'app.ts'), `const k = "${AWS_KEY}";\n`);
    writeFileSync(join(root, 'sub', 'clean.ts'), 'export const x = 1;\n');
    const findings = scanTree(root, []);
    assert.ok(findings.some((f) => f.rule === 'env-file' && f.path === '.env'), JSON.stringify(findings));
    assert.ok(!findings.some((f) => f.path === '.env.example'), JSON.stringify(findings));
    assert.ok(findings.some((f) => f.rule === 'aws-access-key-id' && f.path.endsWith('app.ts')), JSON.stringify(findings));
    assert.ok(!findings.some((f) => f.path.endsWith('clean.ts')), JSON.stringify(findings));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('scanTree reports a canary secret in a test file and in evidence (F10)', () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-secret-scan-'));
  try {
    mkdirSync(join(root, 'packages', 'p', 'src'), { recursive: true });
    mkdirSync(join(root, 'docs', 'research', 'evidence'), { recursive: true });
    writeFileSync(join(root, 'packages', 'p', 'src', 'thing.test.ts'), `// ${AWS_KEY}\n`);
    writeFileSync(join(root, 'docs', 'research', 'evidence', 'gate.mjs'), `${PRIVATE_KEY_HEADER}\n`);
    const findings = scanTree(root, []);
    assert.ok(findings.some((f) => f.path.endsWith('thing.test.ts') && f.rule === 'aws-access-key-id'), JSON.stringify(findings));
    assert.ok(findings.some((f) => f.path.endsWith('gate.mjs') && f.rule === 'private-key'), JSON.stringify(findings));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('allowlist suppresses only the exact path, rule and matched value', () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-secret-scan-'));
  try {
    mkdirSync(join(root, 'scripts'), { recursive: true });
    mkdirSync(join(root, 'packages', 'p', 'src'), { recursive: true });
    writeFileSync(join(root, 'packages', 'p', 'src', 'fixture.test.ts'), `const key = "${AWS_KEY}";\n`);
    const allow = [{ path: 'packages/p/src/fixture.test.ts', rule: 'aws-access-key-id', valueSha256: sha256(AWS_KEY), note: 'fake' }];
    writeFileSync(join(root, 'scripts', 'secret-scan-allowlist.json'), JSON.stringify({ entries: allow }));
    assert.deepEqual(scanTree(root), []);
    // Same fake value in another file is still reported.
    writeFileSync(join(root, 'packages', 'p', 'src', 'other.test.ts'), `const key = "${AWS_KEY}";\n`);
    const findings = scanTree(root);
    assert.ok(findings.some((f) => f.path.endsWith('other.test.ts')), JSON.stringify(findings));
    // A different fake value in the allowed file is still reported.
    writeFileSync(join(root, 'packages', 'p', 'src', 'fixture.test.ts'), `const key = "${joinParts('AKIA', 'ZZZZZZZZZZZZZZZZ')}";\n`);
    const second = scanTree(root);
    assert.ok(second.some((f) => f.path.endsWith('fixture.test.ts')), JSON.stringify(second));
    assert.equal(loadAllowlist(root).length, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('suggestAllowEntries hashes matches and never returns plaintext values', () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-secret-scan-'));
  try {
    mkdirSync(join(root, 'x'), { recursive: true });
    writeFileSync(join(root, 'x', 'fixture.test.ts'), `const key = "${AWS_KEY}";\n`);
    const entries = suggestAllowEntries(root);
    assert.equal(entries.length, 1);
    assert.equal(entries[0]!.valueSha256, sha256(AWS_KEY));
    assert.ok(!JSON.stringify(entries).includes(AWS_KEY));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('scanTree skips node_modules, .git and the scanner fixtures', () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-secret-scan-'));
  try {
    mkdirSync(join(root, 'node_modules', 'pkg'), { recursive: true });
    mkdirSync(join(root, '.git'), { recursive: true });
    mkdirSync(join(root, 'scripts'), { recursive: true });
    writeFileSync(join(root, 'node_modules', 'pkg', 'index.js'), AWS_KEY);
    writeFileSync(join(root, '.git', 'config'), AWS_KEY);
    writeFileSync(join(root, 'scripts', 'secret-scan.test.ts'), AWS_KEY);
    writeFileSync(join(root, 'scripts', 'secret-scan.ts'), AWS_KEY);
    assert.deepEqual(scanTree(root, []), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('cli exits 1 naming file and rule when a secret is present, 0 when clean', () => {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'secret-scan.ts');
  const dirty = mkdtempSync(join(tmpdir(), 'devweft-secret-scan-'));
  const clean = mkdtempSync(join(tmpdir(), 'devweft-secret-scan-'));
  try {
    writeFileSync(join(dirty, 'leak.txt'), `key = ${AWS_KEY}\n`);
    writeFileSync(join(clean, 'ok.txt'), 'nothing here\n');
    const bad = spawnSync(process.execPath, [script, dirty], { encoding: 'utf8' });
    assert.equal(bad.status, 1, bad.stderr);
    assert.match(bad.stderr, /aws-access-key-id/);
    assert.match(bad.stderr, /leak\.txt/);
    assert.ok(!bad.stderr.includes(AWS_KEY), 'cli leaked the secret value');
    const good = spawnSync(process.execPath, [script, clean], { encoding: 'utf8' });
    assert.equal(good.status, 0, good.stderr);
    assert.match(good.stdout, /secret scan: ok/);
  } finally {
    rmSync(dirty, { recursive: true, force: true });
    rmSync(clean, { recursive: true, force: true });
  }
});
