import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitize, parseConfigValue, jsonLine, humanTaskStatus } from './render.ts';
import { KEY_SPECS } from '../config/index.ts';

test('sanitize strips CSI/OSC and C0/C1 controls, keeps tab and newline', () => {
  const evil = 'a\u001b[31mred\u001b[0m b\u0007 c\u0085 d\tkeep\nnext';
  const out = sanitize(evil);
  assert.ok(!out.includes('\u001b['), out);
  assert.ok(!out.includes('\u0007'), out);
  assert.ok(!out.includes('\u0085'), out);
  assert.match(out, /red/);
  assert.match(out, /keep\nnext/);
  assert.ok(out.includes('\t'), out);

  const osc = 'x\u001b]8;;http://evil\u0007link\u001b]8;;\u0007y';
  const oscOut = sanitize(osc);
  assert.ok(!oscOut.includes('\u001b'), oscOut);
});

test('parseConfigValue parses per schema kind and refuses bad values', () => {
  const byKey = new Map(KEY_SPECS.map((s) => [s.key, s]));
  assert.equal(parseConfigValue(byKey.get('spendPolicy')!, 'budget'), 'budget');
  assert.equal(parseConfigValue(byKey.get('learning')!, 'true'), true);
  assert.equal(parseConfigValue(byKey.get('learning')!, 'false'), false);
  assert.equal(parseConfigValue(byKey.get('budgetCeiling')!, '42.5'), 42.5);
  assert.deepEqual(parseConfigValue(byKey.get('allowedRunners')!, 'a/b,c/d'), ['a/b', 'c/d']);
  assert.throws(() => parseConfigValue(byKey.get('spendPolicy')!, 'nope'));
  assert.throws(() => parseConfigValue(byKey.get('budgetCeiling')!, 'not-a-number'));
  assert.throws(() => parseConfigValue(byKey.get('budgetCeiling')!, '-1'));
  assert.throws(() => parseConfigValue(byKey.get('learning')!, 'yes'));
});

// M8-05 (item 1a, #79): the runbook spells `config set allowedRunners
// '["local/fake-runner"]'`; the JSON-array spelling must store the array it
// names (comma form keeps working; malformed JSON is refused, never stored
// as a bracketed string element).
test('parseConfigValue accepts a JSON-array spelling for string-array keys', () => {
  const byKey = new Map(KEY_SPECS.map((s) => [s.key, s]));
  const spec = byKey.get('allowedRunners')!;
  assert.deepEqual(parseConfigValue(spec, '["local/fake-runner"]'), ['local/fake-runner']);
  assert.deepEqual(parseConfigValue(spec, '["a/b", "c/d"]'), ['a/b', 'c/d']);
  assert.deepEqual(parseConfigValue(spec, '[]'), []);
  // The comma form is unchanged for hand-typed values.
  assert.deepEqual(parseConfigValue(spec, 'a/b,c/d'), ['a/b', 'c/d']);
  assert.deepEqual(parseConfigValue(spec, 'local/fake-runner'), ['local/fake-runner']);
  // Malformed or mistyped JSON is refused, never stored as text.
  assert.throws(() => parseConfigValue(spec, '["a/b"'));
  assert.throws(() => parseConfigValue(spec, '[1,2]'));
  assert.throws(() => parseConfigValue(spec, '["a/b", 3]'));
});

test('jsonLine emits exactly one JSON object per line', () => {
  const line = jsonLine({ id: 't1', status: 'draft' });
  assert.ok(!line.includes('\n'));
  assert.deepEqual(JSON.parse(line), { id: 't1', status: 'draft' });
});

test('humanTaskStatus labels draft honestly and leaves other states (R-K12 F1)', () => {
  assert.match(humanTaskStatus('draft'), /^draft \(starts on the next scheduler tick .*hold-draft/);
  assert.equal(humanTaskStatus('ready'), 'ready');
  assert.equal(humanTaskStatus('draft', ['t1']), 'draft (waits for t1; starts on its own once it is done)');
  assert.match(humanTaskStatus('draft', ['a', 'b']), /waits for a, b; .*they are done/);
});
