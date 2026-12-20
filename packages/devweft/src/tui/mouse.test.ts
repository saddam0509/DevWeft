import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitSgrMouseSequences } from './mouse.ts';
import { enableMouseMode, MOUSE_DISABLE_SEQ, MOUSE_ENABLE_SEQ, shouldEnableMouse } from './mouse-mode.ts';

test('splitSgrMouseSequences decodes left press, release, and wheel events', () => {
  const input = 'a\x1b[<0;12;5M\x1b[<0;12;5m\x1b[<64;30;10M\x1b[<65;30;10Mb';
  const out = splitSgrMouseSequences(input);
  assert.equal(out.text, 'ab');
  assert.equal(out.events.length, 4);
  assert.deepEqual(
    { kind: out.events[0]!.kind, button: out.events[0]!.button, col: out.events[0]!.col, row: out.events[0]!.row },
    { kind: 'press', button: 'left', col: 12, row: 5 },
  );
  assert.equal(out.events[1]!.kind, 'release');
  assert.equal(out.events[2]!.kind, 'wheel-up');
  assert.equal(out.events[3]!.kind, 'wheel-down');
});

test('splitSgrMouseSequences leaves plain text and truncated escape sequences intact', () => {
  const plain = splitSgrMouseSequences('hello world');
  assert.equal(plain.text, 'hello world');
  assert.equal(plain.events.length, 0);

  const partial = splitSgrMouseSequences('x\x1b[<0;12');
  assert.equal(partial.text, 'x\x1b[<0;12');
  assert.equal(partial.events.length, 0);
});

test('mouse-mode respects opt-out and disables idempotently', () => {
  const writes: string[] = [];
  const fakeOut = { isTTY: true, write: (c: string) => { writes.push(c); } };

  assert.equal(shouldEnableMouse({ stdout: fakeOut, env: { DEVWEFT_TUI_MOUSE: '0' } }), false);
  assert.equal(shouldEnableMouse({ stdout: { isTTY: false, write: () => {} }, env: {} }), false);

  const m = enableMouseMode({ stdout: fakeOut, env: {} });
  assert.equal(m.active, true);
  m.disable();
  m.disable();
  assert.deepEqual(writes, [MOUSE_ENABLE_SEQ, MOUSE_DISABLE_SEQ]);
});
