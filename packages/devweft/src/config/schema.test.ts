import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG_SCHEMA_ID, configSchemaDocument, KEY_SPECS } from './schema.ts';

test('published schema identifier is the stable v1 constant', () => {
  assert.equal(CONFIG_SCHEMA_ID, 'urn:devweft:schema:config:v1');
});

test('published document is JSON Schema with additionalProperties false and required $schema', () => {
  const doc = configSchemaDocument();
  assert.equal(doc.$schema, 'http://json-schema.org/draft-07/schema#');
  const root = doc as Record<string, unknown>;
  assert.equal(root['additionalProperties'], false);
  assert.deepEqual(root['required'], ['$schema']);
  const props = root['properties'] as Record<string, Record<string, unknown>>;
  assert.deepEqual(Object.keys(props).sort(), [...KEY_SPECS.map((s) => s.key), '$schema'].sort());
  assert.equal((props['$schema'] as Record<string, unknown>)['const'], CONFIG_SCHEMA_ID);
});

test('every trust setting declares which direction is wider (set growth, higher number, or order)', () => {
  const trustOrder: Record<string, string[]> = {
    allowedRunners: ['set-subset'],
    egressAllowlist: ['set-subset'],
    budgetCeiling: ['max-number'],
    approvalMode: ['auto', 'manual'],
    spendPolicy: ['budget', 'free-only'],
    preset: ['standard', 'student'],
  };
  for (const [key, wider] of Object.entries(trustOrder)) {
    const spec = KEY_SPECS.find((s) => s.key === key);
    assert.ok(spec, key);
    assert.ok(spec.trust, `${key} must declare a wider direction`);
    assert.deepEqual(spec.trust.kind === 'order' ? spec.trust.order : [spec.trust.kind], wider);
  }
});

test('every key declares a built-in default; spend policy fails closed to free-only', () => {
  for (const spec of KEY_SPECS) {
    assert.ok('default' in spec, `${spec.key} needs a default`);
  }
  assert.equal(KEY_SPECS.find((s) => s.key === 'spendPolicy')?.default, 'free-only');
  assert.equal(KEY_SPECS.find((s) => s.key === 'learning')?.default, false);
  assert.deepEqual(KEY_SPECS.find((s) => s.key === 'allowedRunners')?.default, []);
});
