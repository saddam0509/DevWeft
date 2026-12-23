// tui-lazygit-redesign follow-up: Ink 8 hands useInput one stdin chunk, so fast typing or a
// script can deliver several keys at once. splitKeys turns a chunk into single keys in order.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bindingById, keyToken, splitKeys } from './keymap.ts';

const tokens = (input: string, key = {}, textMode = false): string[] =>
  splitKeys(input, key, textMode).map(([i, k]) => keyToken(i, k));

test('a batched run of command keys is split in order', () => {
  assert.deepEqual(tokens('jjk'), ['j', 'j', 'k']);
});

test('batched Tab and Enter become tab and enter tokens', () => {
  assert.deepEqual(tokens('\t\t'), ['tab', 'tab']);
  assert.deepEqual(tokens('n\r'), ['n', 'enter']);
});

test('a single key and a key with flags pass through unchanged', () => {
  assert.deepEqual(splitKeys('j', {}, false), [['j', {}]]);
  assert.deepEqual(splitKeys('c', { ctrl: true }, false), [['c', { ctrl: true }]]);
  assert.deepEqual(splitKeys('', { upArrow: true }, false), [['', { upArrow: true }]]);
});

test('text typed into a form stays one edit unless it holds Tab or Enter', () => {
  assert.deepEqual(splitKeys('hello world', {}, true), [['hello world', {}]]);
  assert.deepEqual(tokens('ab\tc', {}, true), ['ab', 'tab', 'c']);
  // typed text followed by ^S in one chunk still submits
  assert.deepEqual(tokens('qwen3\x13', {}, true), ['qwen3', 'ctrl-s']);
});

test('L opens Learn (a global binding)', () => {
  const b = bindingById('learn');
  assert.deepEqual(b.keys, ['L']);
  assert.equal(b.scope, 'global');
});
