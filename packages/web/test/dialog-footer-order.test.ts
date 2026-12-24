// WUX-19: every dialog footer puts Cancel/Close before the primary action (primary last, on the right).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = join(import.meta.dirname, '../src');

test('modal-actions footers: Cancel comes before the primary button', () => {
  const offenders: string[] = [];
  for (const file of readdirSync(src).filter((f) => /\.tsx?$/.test(f))) {
    const lines = readFileSync(join(src, file), 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (!line.includes("modal-actions")) return;
      const block = lines.slice(i, i + 10).join('\n');
      const primary = block.search(/btnClass\('primary'|btn btn-primary/);
      const cancel = block.search(/'Cancel'|>Cancel<|'Close'|>Close</);
      if (primary >= 0 && cancel >= 0 && primary < cancel) offenders.push(`${file}:${i + 1}`);
    });
  }
  assert.deepEqual(offenders, []);
});
