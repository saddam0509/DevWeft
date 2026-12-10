import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyPath, isExcludedDirName, isSecretPath } from './classify.ts';

test('spec files classify as spec', () => {
  assert.equal(classifyPath('openspec/specs/knowledge-index/spec.md'), 'spec');
  assert.equal(classifyPath('specs/auth/spec.md'), 'spec');
  assert.equal(classifyPath('docs/specs/guide.md'), 'spec');
  assert.equal(classifyPath('openspec/changes/x/specs/foo/spec.md'), 'spec');
});

test('ADR files classify as adr', () => {
  assert.equal(classifyPath('docs/decisions/ADR-025-KNOWLEDGE-BACKEND.md'), 'adr');
  assert.equal(classifyPath('ADR-017-DURABLE-STORE.md'), 'adr');
  assert.equal(classifyPath('docs/decisions/guide.md'), 'adr');
});

test('documentation classifies as doc', () => {
  assert.equal(classifyPath('README.md'), 'doc');
  assert.equal(classifyPath('docs/guide.markdown'), 'doc');
  assert.equal(classifyPath('notes.txt'), 'doc');
  assert.equal(classifyPath('manual.rst'), 'doc');
});

test('code classifies as code', () => {
  assert.equal(classifyPath('src/main.ts'), 'code');
  assert.equal(classifyPath('src/app.tsx'), 'code');
  assert.equal(classifyPath('lib/util.py'), 'code');
  assert.equal(classifyPath('cmd/main.go'), 'code');
  assert.equal(classifyPath('src/lib.rs'), 'code');
  assert.equal(classifyPath('config/app.json'), 'code');
});

test('unknown content is not indexed', () => {
  assert.equal(classifyPath('image.png'), null);
  assert.equal(classifyPath('archive.zip'), null);
  assert.equal(classifyPath('data.bin'), null);
  assert.equal(classifyPath('no-extension'), null);
});

test('spec precedence beats adr and doc', () => {
  assert.equal(classifyPath('openspec/specs/decisions/ADR-001-x.md'), 'spec');
});

test('code extension matching is case-insensitive', () => {
  assert.equal(classifyPath('SRC/MAIN.TS'), 'code');
  assert.equal(classifyPath('README.MD'), 'doc');
});

test('secret patterns are recognised', () => {
  assert.equal(isSecretPath('.env'), true);
  assert.equal(isSecretPath('.env.local'), true);
  assert.equal(isSecretPath('config/.env.production'), true);
  assert.equal(isSecretPath('certs/server.pem'), true);
  assert.equal(isSecretPath('keys/id_rsa'), true);
  assert.equal(isSecretPath('keys/id_ed25519.pub'), true);
  assert.equal(isSecretPath('tls/server.key'), true);
  assert.equal(isSecretPath('tls/server.crt'), true);
  assert.equal(isSecretPath('tls/ca-bundle.pem'), true);
  assert.equal(isSecretPath('src/main.ts'), false);
  assert.equal(isSecretPath('docs/env-guide.md'), false);
  assert.equal(isSecretPath('notes.txt'), false);
});

test('noise directory names are recognised', () => {
  for (const name of ['.git', 'node_modules', 'vendor', 'dist', 'build', 'target', '__pycache__', '.venv', 'venv', '.next', '.cache']) {
    assert.equal(isExcludedDirName(name), true, name);
  }
  assert.equal(isExcludedDirName('src'), false);
  assert.equal(isExcludedDirName('docs'), false);
  assert.equal(isExcludedDirName('.github'), false);
});
