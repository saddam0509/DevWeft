import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildQualityStack, QUALITY_STACK_MAX_CHARS } from './quality-stack.ts';
import { buildTaskPrompt } from './index.ts';

test('quality stack injects OpenSpec and Graphify rules when both capabilities exist', () => {
  const text = buildQualityStack({ hasOpenSpec: true, hasGraphify: true, approvedSkills: ['graphify', 'ponytail'] });
  assert.match(text, /OpenSpec/);
  assert.match(text, /graphify query/);
  assert.match(text, /Ponytail full/);
  assert.match(text, /Approved skills only: graphify, ponytail/);
  assert.match(text, /Skills applied:/);
  assert.ok(text.length <= QUALITY_STACK_MAX_CHARS);
});

test('missing Graphify capability is omitted honestly', () => {
  const text = buildQualityStack({ hasOpenSpec: true, hasGraphify: false });
  assert.match(text, /OpenSpec/);
  assert.doesNotMatch(text, /graphify query/);
  const none = buildQualityStack({ hasOpenSpec: false, hasGraphify: false });
  assert.doesNotMatch(none, /OpenSpec:/);
  assert.match(none, /Ponytail/);
});

test('buildTaskPrompt appends the quality stack and stays within the prompt cap', () => {
  const prompt = buildTaskPrompt({ id: 't1', objective: 'Do X' }, [], { hasOpenSpec: true, hasGraphify: true });
  assert.match(prompt, /Default quality stack:/);
  assert.match(prompt, /graphify query/);
  const long = buildTaskPrompt({ id: 't1', objective: 'y'.repeat(100_000) }, [], { hasOpenSpec: true, hasGraphify: true });
  assert.ok(long.length <= 64 * 1024 + 64);
});

test('the Ponytail rule follows the project level', () => {
  const base = { hasOpenSpec: false, hasGraphify: false };
  assert.match(buildQualityStack(base), /Ponytail full/);
  assert.match(buildQualityStack({ ...base, ponytail: 'lite' }), /Ponytail lite/);
  assert.match(buildQualityStack({ ...base, ponytail: 'ultra' }), /Ponytail ultra/);
  assert.doesNotMatch(buildQualityStack({ ...base, ponytail: 'off' }), /Ponytail/);
});
