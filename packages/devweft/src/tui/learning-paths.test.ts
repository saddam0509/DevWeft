import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLearningPathCatalogue } from '../learning/index.ts';
import { learningPathLines } from './learning-paths.ts';

test('TUI learning-path lines list all five paths with honest availability and shared packs', () => {
  const cat = buildLearningPathCatalogue();
  const lines = learningPathLines(cat, { width: 100, selectedPathId: 'data-and-sql' });
  const text = lines.join('\n');
  for (const id of ['web-foundations', 'data-and-sql', 'testing-and-release', 'security-foundations', 'ai-engineering']) {
    assert.ok(text.includes(id), `lists ${id}`);
  }
  assert.ok(text.includes('* data-and-sql'));
  assert.ok(text.includes('pack.local-projects@1.0.0 — missing locally (shared with'));
  assert.ok(text.includes('planned'));
  assert.ok(text.includes('No pack is downloaded'));
  assert.ok(!text.includes('— installed'));
});

test('TUI learning-path lines show installed state and narrow layout', () => {
  const cat = buildLearningPathCatalogue([{ id: 'pack.local-projects', version: '1.0.0' }]);
  const wide = learningPathLines(cat, { width: 100 }).join('\n');
  assert.ok(wide.includes('pack.local-projects@1.0.0 — installed'));
  assert.ok(wide.includes('[partly installed]'));
  const narrow = learningPathLines(cat, { width: 50 }).join('\n');
  assert.ok(narrow.includes('pack.local-projects@1.0.0 installed'));
  assert.ok(narrow.includes('skills: html-css'));
  assert.equal(narrow.split('\n').length < wide.split('\n').length, true);
});
