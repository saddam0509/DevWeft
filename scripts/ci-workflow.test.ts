import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WORKFLOW = join(ROOT, '.github', 'workflows', 'ci.yml');

function workflowText(): string {
  assert.ok(existsSync(WORKFLOW), 'expected .github/workflows/ci.yml to exist');
  return readFileSync(WORKFLOW, 'utf8');
}

test('ci workflow triggers on pull_request and push to docs/foundation', () => {
  const text = workflowText();
  assert.match(text, /pull_request:/);
  assert.match(text, /push:\s*\n\s*branches:\s*\n\s*-\s*docs\/foundation/);
});

test('ci workflow uses Node 24, npm ci, and only SHA-pinned official actions', () => {
  const text = workflowText();
  assert.match(text, /node-version:\s*['"]?24\b/);
  assert.match(text, /npm ci\b/);
  // Every actions/ reference must be pinned by a full 40-hex commit SHA.
  const uses = [...text.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1] as string);
  assert.ok(uses.length >= 2, 'expected checkout and setup-node steps');
  for (const u of uses) {
    assert.match(u, /^actions\/(checkout|setup-node)@[0-9a-f]{40}$/, `unpinned or unofficial action: ${u}`);
  }
  assert.ok(!/pull_request_target/.test(text), 'workflow must not use pull_request_target');
  assert.ok(!/\bsecrets\./.test(text), 'workflow must not read any secrets');
});

test('required gates run: npm run check, licence check, secret scan, pinned OpenSpec', () => {
  const text = workflowText();
  assert.match(text, /npm run check\b/);
  assert.match(text, /scripts\/release\.ts check/);
  assert.match(text, /scripts\/secret-scan\.ts/);
  assert.match(text, /@fission-ai\/openspec@1\.16\.1/);
  assert.match(text, /validate --all --strict/);
});

test('lint step runs in the check job after npm run check (M1-16)', () => {
  const text = workflowText();
  const checkIdx = text.indexOf('npm run check');
  const lintIdx = text.indexOf('npm run lint');
  assert.ok(checkIdx >= 0, 'expected npm run check in the workflow');
  assert.ok(lintIdx > checkIdx, 'expected npm run lint after npm run check in the check job');
});

test('typecheck job is blocking since the baseline reached zero (M1-15)', () => {
  const text = workflowText();
  assert.doesNotMatch(text, /continue-on-error:\s*true/);
  assert.match(text, /npm run typecheck\b/);
  assert.match(text, /npm run web:test\b/);
});

test('workflow requests read-only contents permission', () => {
  const text = workflowText();
  assert.match(text, /permissions:\s*\n\s*contents:\s*read/);
});
