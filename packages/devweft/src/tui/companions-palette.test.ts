// Design-companions TUI palette (design-companions task 4.2, R-P01k;
// DW-025; ADR-020, ADR-021): the command palette lists the companions
// with their licence (catalogue) and probe status, keyboard accessible
// (arrows/k/j move, Esc closes, Enter shows the selected companion).
// Pure model + palette constants — no Ink render needed; the overlay
// assertions read the segmented frame the renderer paints verbatim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cancelCompanionsPicker,
  companionsSelection,
  createTuiModel,
  frameRows,
  moveCompanionsPicker,
  paletteActionToIntent,
  paletteCandidates,
  rowText,
  setCompanionRows,
  setCompanionsOpen,
  setPaletteOpen,
  setPaletteText,
  tuiActionForKey,
  type TuiCompanionRow,
} from './model.ts';

const ROWS: readonly TuiCompanionRow[] = [
  { id: 'opendesign', name: 'OpenDesign', licence: 'Apache-2.0', label: 'Apache-2.0', isDefault: true, builtIn: false, status: 'found', detail: undefined },
  { id: 'excalidraw', name: 'Excalidraw', licence: 'MIT', label: 'MIT', isDefault: false, builtIn: false, status: 'not-found', detail: undefined },
  { id: 'penpot', name: 'Penpot', licence: 'MPL-2.0', label: 'MPL-2.0', isDefault: false, builtIn: false, status: 'unknown', detail: 'probe timed out' },
  { id: 'pencil', name: 'Pencil.dev', licence: 'Proprietary', label: 'proprietary · may be paid', isDefault: false, builtIn: false, status: 'not-found', detail: undefined },
  { id: 'mermaid', name: 'Mermaid', licence: 'MIT', label: 'MIT', isDefault: false, builtIn: true, status: 'found', detail: undefined },
];

test('palette lists the companions action (task 4.2)', () => {
  const state = createTuiModel();
  assert.ok(paletteCandidates(state).includes('companions'), 'companions action listed');
  assert.deepEqual(paletteActionToIntent('companions'), { kind: 'local', label: 'Design companions' });
});

test('palette query finds companions by name and label', () => {
  let state = setPaletteText(createTuiModel(), 'companion');
  assert.deepEqual(paletteCandidates(state), ['companions']);
  state = setPaletteText(createTuiModel(), 'design');
  assert.deepEqual(paletteCandidates(state), ['companions']);
  state = setPaletteText(createTuiModel(), 'zzzz-no-match');
  assert.deepEqual(paletteCandidates(state), []);
});

test('companions picker opens only with rows and walks them by keyboard', () => {
  // No rows seeded: opening is a no-op, never an empty dead overlay.
  const empty = setCompanionsOpen(createTuiModel(), true);
  assert.equal(empty.companionsOpen, false);

  let state = setCompanionsOpen(setCompanionRows(createTuiModel(), ROWS), true);
  assert.equal(state.companionsOpen, true);
  assert.equal(companionsSelection(state)?.id, 'opendesign', 'first row (the default) highlighted');

  state = moveCompanionsPicker(state, 1);
  assert.equal(companionsSelection(state)?.id, 'excalidraw');
  state = moveCompanionsPicker(state, 99);
  assert.equal(companionsSelection(state)?.id, 'mermaid', 'clamped at the last row');
  state = moveCompanionsPicker(state, -99);
  assert.equal(companionsSelection(state)?.id, 'opendesign', 'clamped at the first row');

  state = cancelCompanionsPicker(state);
  assert.equal(state.companionsOpen, false);
  assert.equal(companionsSelection(state), null, 'closed picker selects nothing');
});

test('Esc closes the companions picker before the palette or anything else', () => {
  const state = setCompanionsOpen(setCompanionRows(createTuiModel(), ROWS), true);
  const mc = { companionsOpen: true, paletteOpen: true };
  assert.deepEqual(tuiActionForKey('', { escape: true }, 'tasks', false, mc), { type: 'companion-pick-cancel' });
  assert.deepEqual(tuiActionForKey('', { downArrow: true }, 'tasks', false, mc), { type: 'companion-pick-move', delta: 1 });
  assert.deepEqual(tuiActionForKey('', { upArrow: true }, 'tasks', false, mc), { type: 'companion-pick-move', delta: -1 });
  assert.deepEqual(tuiActionForKey('', { return: true }, 'tasks', false, mc), { type: 'companion-pick-choose' });
});

test('palette frame lists companions with status and licence (task 4.2)', () => {
  let state = setCompanionRows(createTuiModel(), ROWS);
  state = setCompanionsOpen(state, true);
  const text = frameRows(state, 160, 44, 0).map(rowText).join('\n');
  assert.match(text, /design companions:/);
  assert.match(text, /OpenDesign — found · Apache-2.0 \(default\)/);
  assert.match(text, /Excalidraw — not found · MIT/);
  assert.match(text, /Penpot — unknown · MPL-2.0/);
  assert.match(text, /Pencil\.dev — not found · proprietary · may be paid/);
  assert.match(text, /Mermaid — built-in · MIT/);
});

test('rows are sanitised and bounded before they reach the frame', () => {
  const dirty: TuiCompanionRow[] = [
    { id: 'x\x1b[31my', name: 'Bad\x1b[31mName', licence: 'MIT', label: 'MIT', isDefault: false, builtIn: false, status: 'bogus' as never, detail: undefined },
    { id: ' ', name: ' ', licence: '', label: '', isDefault: false, builtIn: false, status: 'found', detail: undefined },
  ];
  let state = setCompanionRows(createTuiModel(), dirty);
  assert.equal(state.companionRows.length, 1, 'blank rows dropped');
  assert.equal(state.companionRows[0]?.status, 'unknown', 'bogus status coerced to unknown');
  state = setCompanionsOpen(state, true);
  const text = frameRows(state, 160, 44, 0).map(rowText).join('\n');
  assert.doesNotMatch(text, /\x1b\[31m/, 'no raw ANSI from row data');
  assert.match(text, /BadName — unknown · MIT/);
});

test('reseeding rows clamps the highlight into the new list', () => {
  let state = setCompanionsOpen(setCompanionRows(createTuiModel(), ROWS), true);
  state = moveCompanionsPicker(state, 4);
  assert.equal(companionsSelection(state)?.id, 'mermaid');
  state = setCompanionRows(state, ROWS.slice(0, 2));
  assert.equal(companionsSelection(state)?.id, 'excalidraw', 'highlight clamped to the shrunk list');
});
