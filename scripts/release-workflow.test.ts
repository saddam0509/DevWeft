import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WORKFLOW = join(ROOT, '.github', 'workflows', 'release.yml');

function workflowText(): string {
  assert.ok(existsSync(WORKFLOW), 'expected .github/workflows/release.yml to exist');
  return readFileSync(WORKFLOW, 'utf8');
}

test('release workflow runs on v* tags and manual dispatch only', () => {
  const text = workflowText();
  assert.match(text, /push:\s*\n\s*tags:\s*\n\s*-\s*['"]v\*['"]/);
  assert.match(text, /workflow_dispatch:/);
});

test('release workflow uses only SHA-pinned official actions and no repository secrets', () => {
  const text = workflowText();
  const uses = [...text.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1] as string);
  assert.ok(uses.length >= 2, 'expected checkout and setup-node steps');
  for (const u of uses) {
    assert.match(u, /^actions\/(checkout|setup-node)@[0-9a-f]{40}$/, `unpinned or unofficial action: ${u}`);
  }
  assert.ok(!/\bsecrets\./.test(text), 'release workflow must not read repository secrets');
  assert.ok(!/npm publish\b/.test(text), 'npm publication is owner-held and must not be automated');
});

test('release workflow gates, builds SEA, checksums artefacts and attaches an unsigned release', () => {
  const text = workflowText();
  assert.match(text, /npm run lint\b/);
  assert.match(text, /npm run typecheck\b/);
  assert.match(text, /node scripts\/release\.ts check\b/);
  assert.match(text, /node scripts\/secret-scan\.ts\b/);
  assert.match(text, /node scripts\/release\.ts build\b/);
  assert.match(text, /node-version:\s*['"]?26\b/);
  assert.match(text, /npm run sea\b/);
  assert.match(text, /scripts\/sea-smoke\.mjs/);
  assert.match(text, /sha256sum -c SHA256SUMS/);
  assert.match(text, /gh release create/);
  assert.match(text, /unsigned/i);
});
