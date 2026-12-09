import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitize, parseConfigValue, jsonLine } from './render.ts';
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

test('jsonLine emits exactly one JSON object per line', () => {
  const line = jsonLine({ id: 't1', status: 'draft' });
  assert.ok(!line.includes('\n'));
  assert.deepEqual(JSON.parse(line), { id: 't1', status: 'draft' });
});
