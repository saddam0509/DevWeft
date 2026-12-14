// TokenEconomizer (web-ui-consistency 3.14): the standalone
// panel module was removed — the only surface it fed
// (the overview rail line in workstream-view.ts) now carries the
// signal. This file pins the removal so the dead module (and its
// dead #tokeneconomizer-setup hash) cannot quietly return.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

test('tokeneconomizer-view module no longer exists (3.14)', () => {
  assert.equal(
    existsSync(new URL('../src/tokeneconomizer-view.ts', import.meta.url)),
    false,
    'the panel module must stay deleted',
  );
});
