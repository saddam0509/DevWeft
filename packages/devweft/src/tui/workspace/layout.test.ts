// Canvas dimension test (tui-lazygit-redesign): asserts the painted frame
// is exactly rows×cols with no trailing newline at 80×24, 130×32, 200×60.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWsState } from './store.ts';
import { paintWorkspace } from './render.ts';

const SIZES: [number, number][] = [
  [80, 24],
  [130, 32],
  [200, 60],
];

test('canvas renders exactly rows x cols with no extra line', () => {
  for (const [cols, rows] of SIZES) {
    const s = createWsState({ cols, rows, projects: [], tasks: [], sessions: [], clis: [] });
    const canvas = paintWorkspace(s, Date.now());
    const lines = canvas.lines();
    // Canvas must produce exactly `rows` lines (no trailing newline)
    assert.equal(lines.length, rows, `${cols}x${rows}: expected ${rows} lines, got ${lines.length}`);
    // Each line must be at most `cols` display cells wide
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!;
      assert.ok(line.length <= cols, `${cols}x${rows}: line ${i} width ${line.length} > ${cols}: ${JSON.stringify(line)}`);
    }
    // No completely empty line at the end (no trailing newline artifact)
    if (lines.length > 0) {
      // Last line should have content (footer or border), not be entirely blank
      const lastLine = lines[lines.length - 1]!;
      assert.ok(lastLine.trim().length > 0 || lastLine.includes('╰') || lastLine.includes('└') || lastLine.includes('┘') || lastLine.includes('┴'), 
        `${cols}x${rows}: last line should not be blank: "${lastLine}"`);
    }
  }
});
test('confirm dialog wraps a long explanation instead of cutting it mid-word', async () => {
  const { confirmBody } = await import('./layout.ts');
  const long = 'Conflicts with ai/integration at tip_split/cli.py. The work is kept on a backup branch, the task branch restarts from ai/integration, and the task runs again.';
  const body = confirmBody(['a-task — Title', long]);
  assert.equal(body[0], 'a-task — Title');
  assert.ok(body.length >= 3, 'the long line wrapped');
  assert.equal(body.slice(1).join(' '), long, 'no text lost');
  assert.ok(body.every((l) => l.length <= 84));
});

test('SCR-01..06 the footer always ends with ? help, even at 80 columns', async () => {
  const { footerChips } = await import('./layout.ts');
  const { busyState } = await import('./fixture.test-helper.ts');
  for (const screen of ['agents', 'center', 'chat', 'conn', 'settings'] as const) {
    for (const cols of [80, 120]) {
      const chips = footerChips(busyState({ screen, cols, rows: 30 })).chips;
      assert.equal(chips.at(-1)?.binding.id, 'help', `${screen} at ${cols}`);
    }
  }
});
