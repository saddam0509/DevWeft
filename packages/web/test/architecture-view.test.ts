import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildArchitectureView } from '../src/architecture-view.ts';

const HAND_BACK = 1700000000000;

const PAYLOAD = {
  source: '/home/tester/.config/devweft/architecture.json',
  issues: [],
  weight: 'standard',
  plan: {
    step: 'standard',
    onBackup: true,
    handbackAt: HAND_BACK,
    activeArchitect: { tierId: 'codex', label: 'Codex', model: 'openai/gpt-5.5' },
    reviewer: { label: 'Claude Code', model: 'anthropic/claude-sonnet-4-5' },
    workers: [{ tierId: 'opencode-free', model: 'opencode/coding-free-fallback' }],
    note: 'Architect moved to backup codex.',
  },
};

test('buildArchitectureView names the backup, the step and the hand-back time', () => {
  const view = buildArchitectureView(PAYLOAD);
  assert.match(view.headline, /backup/);
  assert.equal(view.activeLabel, 'Codex (codex)');
  assert.equal(view.modelLabel, 'openai/gpt-5.5');
  assert.equal(view.stepLabel, 'standard step');
  assert.equal(view.stateLabel, 'backup');
  assert.match(view.handbackLabel ?? '', /hands back at .*UTC/);
  assert.equal(view.reviewerLabel, 'Claude Code on anthropic/claude-sonnet-4-5');
  assert.match(view.note ?? '', /moved to backup/);
  assert.deepEqual(view.problems, []);
});

test('a non-standard per-task weight is shown', () => {
  const view = buildArchitectureView({ ...PAYLOAD, weight: 'heavy', plan: { ...PAYLOAD.plan, step: 'deep' } });
  assert.equal(view.weightLabel, 'heavy task');
  assert.equal(view.stepLabel, 'deep step');
});

test('a primary plan and a missing architect stay honest', () => {
  const primary = buildArchitectureView({ ...PAYLOAD, plan: { ...PAYLOAD.plan, onBackup: false, handbackAt: null } });
  assert.equal(primary.stateLabel, 'primary');
  assert.equal(primary.handbackLabel, null);
  assert.match(primary.headline, /primary/);

  const none = buildArchitectureView({ source: 'built-in', weight: 'standard', plan: { step: 'standard', activeArchitect: null } });
  assert.equal(none.activeLabel, 'none');
  assert.equal(none.modelLabel, 'no model chosen');
  assert.match(none.headline, /No architect model/);

  assert.throws(() => buildArchitectureView(null), /not an object/);
});
