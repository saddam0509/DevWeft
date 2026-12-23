import { test } from 'node:test';
import assert from 'node:assert/strict';
import { architectureLines } from './architecture.ts';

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
    workers: [{ tierId: 'opencode-free', model: 'omniroute/coding-free-fallback' }],
    note: 'Architect moved to backup codex on openai/gpt-5.5 because claude-code is limit-paused.',
  },
};

test('architectureLines shows the active backup, the step and the hand-back time', () => {
  const text = architectureLines(PAYLOAD, 300).join('\n');
  assert.match(text, /architect plan — .*architecture\.json \(standard task, standard step\)/);
  assert.match(text, /active architect: Codex \(codex\) on openai\/gpt-5\.5/);
  assert.match(text, /state: backup — hands back to the primary at .*UTC/);
  assert.match(text, /reviewer: Claude Code on anthropic\/claude-sonnet-4-5/);
  assert.match(text, /workers: opencode-free on omniroute\/coding-free-fallback/);
  assert.match(text, /note: Architect moved to backup/);
});

test('architectureLines shows a non-standard per-task weight', () => {
  const heavy = architectureLines({ ...PAYLOAD, weight: 'heavy', plan: { ...PAYLOAD.plan, step: 'deep' } }, 300).join('\n');
  assert.match(heavy, /\(heavy task, deep step\)/);
});

test('architectureLines shows the primary and names missing plan data honestly', () => {
  const primary = architectureLines({ ...PAYLOAD, plan: { ...PAYLOAD.plan, onBackup: false, handbackAt: null } });
  assert.match(primary.join('\n'), /state: primary/);
  const none = architectureLines({ source: 'built-in', weight: 'standard', plan: { step: 'standard', activeArchitect: null } }).join('\n');
  assert.match(none, /active architect: none/);
  assert.deepEqual(architectureLines(null), ['architect plan unavailable']);
});

test('architectureLines names an invalid config and clips long lines', () => {
  const text = architectureLines({ ...PAYLOAD, issues: ['architect.primary must name a tier'] }, 60).join('\n');
  assert.match(text, /! architect\.primary must name a tier/);
  for (const line of architectureLines({ ...PAYLOAD, plan: { ...PAYLOAD.plan, note: 'x'.repeat(200) } }, 40)) {
    assert.ok(line.length <= 40, line);
  }
});
