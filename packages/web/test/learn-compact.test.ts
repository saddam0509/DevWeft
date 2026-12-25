import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('learn-compact test assertions', () => {
  // Read learning-paths-panel.tsx
  const learningPanelContent = readFileSync(
    new URL('../src/learning-paths-panel.tsx', import.meta.url),
    'utf8'
  );

  // Check that "Goal only. Progress and evidence stay unchanged." string is gone
  assert.doesNotThrow(() => {
    // This should not throw if the string is gone
    const index = learningPanelContent.indexOf('Goal only. Progress and evidence stay unchanged.');
    if (index !== -1) {
      throw new Error('Goal only. Progress and evidence stay unchanged. string still exists');
    }
  });

  // Check that packs-panel.tsx contains a <details> with class pk-collapse
  const packsPanelContent = readFileSync(
    new URL('../src/packs-panel.tsx', import.meta.url),
    'utf8'
  );

  assert.match(packsPanelContent, /<details className="pk-collapse"/);

  // Check that lp-more details with "Skills and packs" summary exists in learning-paths-panel.tsx
  assert.match(learningPanelContent, /className="lp-more"/);
  assert.match(learningPanelContent, /<summary>Skills and packs/);
});