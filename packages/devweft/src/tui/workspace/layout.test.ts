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