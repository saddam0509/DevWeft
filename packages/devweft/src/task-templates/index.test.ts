import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BUNDLED_TEMPLATE_IDS,
  fillTemplate,
  getTemplate,
  listTemplates,
  validateTemplate,
  type TaskTemplate,
} from './index.ts';

const BUGFIX_ID = 'bugfix';
const FEATURE_ID = 'feature';
const DOCS_ID = 'docs';
const INVESTIGATE_ID = 'investigate';

test('catalogue: listTemplates returns the four bundled templates', () => {
  const templates = listTemplates();
  assert.equal(templates.length, 4);
  const ids = templates.map((t) => t.id);
  assert.ok(ids.includes(BUGFIX_ID));
  assert.ok(ids.includes(FEATURE_ID));
  assert.ok(ids.includes(DOCS_ID));
  assert.ok(ids.includes(INVESTIGATE_ID));
});

test('catalogue: getTemplate returns correct scaffold for known id', () => {
  const template = getTemplate(BUGFIX_ID);
  assert.ok(template !== null);
  assert.equal(template.id, BUGFIX_ID);
  assert.ok(template.objective.length > 0);
  assert.ok(template.acceptanceCriteria.length > 0);
});

test('catalogue: getTemplate returns null for unknown id', () => {
  const template = getTemplate('non-existent');
  assert.equal(template, null);
});

test('fill: fillTemplate merges template scaffolds with overrides', () => {
  const input = {
    title: 'My New Task',
    objective: 'Custom objective',
    acceptanceCriteria: 'Custom acceptance',
  };
  const filled = fillTemplate(BUGFIX_ID, input);
  
  assert.equal(filled.title, 'My New Task');
  assert.equal(filled.objective, 'Custom objective');
  assert.equal(filled.acceptanceCriteria, 'Custom acceptance');
});

test('fill: fillTemplate uses scaffolds when overrides are missing', () => {
  const template = getTemplate(FEATURE_ID);
  assert.ok(template, 'feature template is bundled');
  const filled = fillTemplate(FEATURE_ID, {});
  
  assert.ok(filled.objective === template.objective);
  assert.ok(filled.acceptanceCriteria === template.acceptanceCriteria);
});

test('fill: fillTemplate does not mutate the template or input', () => {
  const input = { title: 'Mutable' };
  const before = listTemplates().find((t) => t.id === FEATURE_ID);
  const filled = fillTemplate(FEATURE_ID, input);

  // The explicit override wins (same rule as the other fill tests);
  // the input object and the catalogue copy are left untouched.
  assert.equal(filled.title, 'Mutable');
  assert.deepEqual(input, { title: 'Mutable' });

  // Mutating the filled result must not leak into the catalogue.
  filled.objective = 'tampered';
  const templates = listTemplates();
  const feature = templates.find((t) => t.id === FEATURE_ID);
  assert.ok(feature !== undefined);
  assert.ok(feature!.objective.length > 0);
  assert.equal(feature!.objective, before!.objective);
});

test('catalogue: every bundled JSON on disk validates and matches the embedded copy', () => {
  const dir = fileURLToPath(new URL('./bundled/', import.meta.url));
  for (const id of BUNDLED_TEMPLATE_IDS) {
    const onDisk = JSON.parse(readFileSync(join(dir, `${id}.json`), 'utf8')) as TaskTemplate;
    assert.deepEqual(validateTemplate(onDisk), [], `${id} must validate`);
    assert.deepEqual(getTemplate(id), onDisk, `${id} JSON must match the embedded copy`);
  }
});
