// Phone layout: attention first, tasks as two-line rows (web-premium-shell 4.4: WUX-22, WUX-23).
// Parses packages/web/src/styles.css text and asserts the rail order rule,
// the .ov-task ellipsis rule, and the .tasks-table two-line row rule exist
// inside the @media (max-width: 767px) phone query. Pure — reads files only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const srcDir = join(fileURLToPath(new URL('..', import.meta.url)), 'src');
const css = readFileSync(join(srcDir, 'styles.css'), 'utf8');

function mediaBlock(css: string, query: string): string {
  const at = css.indexOf(`@media ${query}`);
  assert.ok(at >= 0, `${query} media query present`);
  // Grab from the opening brace to the matching close of this query block.
  const open = css.indexOf('{', at);
  assert.ok(open > at);
  let depth = 0;
  let i = open;
  for (; i < css.length; i++) {
    const ch = css[i];
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) return css.slice(open, i + 1); }
  }
  assert.ok(false, `unterminated ${query} block`);
}

const phone = mediaBlock(css, '(max-width: 767px)');

test('WUX-22: rail (.ov-rail) comes first on narrow widths via CSS order', () => {
  assert.match(phone, /\.ov-rail\s*\{[^}]*order:\s*-?\d[^}]*\}/,
    'expect .ov-rail order inside the phone query');
  assert.match(phone, /\.ov-rail\s*\{[^}]*order:\s*-[0-9]+/,
    'expect .ov-rail order to be negative (first)');
});

test('WUX-22: .ov-task titles ellipsize on one line (desktop and phone)', () => {
  // Base rule (desktop + phone): nowrap + hidden + ellipsis.
  assert.match(css, /\.ov-task\s*\{[^}]*overflow:\s*hidden[^}]*text-overflow:\s*ellipsis[^}]*white-space:\s*nowrap/,
    'expect base .ov-task ellipsis rule');
});

test('WUX-23: .tasks-table renders compact two-line rows inside the phone query', () => {
  // table, tbody and tr become block containers so the grid row is reliable.
  assert.match(phone, /\.tasks-table\s*,\s*\n?\s*\.tasks-table\s+tbody\s*,\s*\n?\s*\.tasks-table\s+tr\.task-row\s*\{[^}]*display:\s*block/,
    'expect .tasks-table table/tbody/tr to be block, width 100%');
  assert.match(phone, /\.tasks-table\s*,\s*\n?\s*\.tasks-table\s+tbody\s*,\s*\n?\s*\.tasks-table\s+tr\.task-row\s*\{[^}]*width:\s*100%/,
    'expect width: 100% on table/tbody/tr');
  // thead hidden like the card rule
  assert.match(phone, /\.tasks-table\s+thead\s*\{[^}]*position:\s*absolute/,
    'expect .tasks-table thead visually hidden');
  // explicit grid placement: three columns, two rows
  assert.match(phone, /\.tasks-table\s+tr\.task-row\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*9rem\)\s+minmax\(0,\s*1fr\)\s+auto/,
    'expect explicit three-column grid-template-columns');
  assert.match(phone, /\.tasks-table\s+tr\.task-row\s*\{[^}]*grid-template-rows:\s*auto\s+auto/,
    'expect explicit two-row grid-template-rows');
  // ID row 1 col 1; Title row 1 col 2 with ellipsis + min-width 0
  assert.match(phone, /\.tasks-table\s+tr\.task-row\s+td\[data-label="ID"\]\s*\{[^}]*grid-row:\s*1[^}]*grid-column:\s*1/s,
    'expect ID at row 1 col 1');
  assert.match(phone, /\.tasks-table\s+tr\.task-row\s+td\[data-label="Title"\]\s*\{[^}]*grid-row:\s*1;\s*grid-column:\s*2[^}]*overflow:\s*hidden[^}]*text-overflow:\s*ellipsis[^}]*white-space:\s*nowrap[^}]*min-width:\s*0/s,
    'expect Title at row 1 col 2 with ellipsis and min-width 0');
  // Actions (.lc-menu-cell) row 1 spanning 2 rows, col 3
  assert.match(phone, /\.tasks-table\s+tr\.task-row\s+td\.lc-menu-cell\s*\{[^}]*grid-row:\s*1\s*\/\s*span\s*2[^}]*grid-column:\s*3/s,
    'expect Actions menu cell row 1 span 2, col 3');
  // State row 2 col 1; Updated row 2 col 2
  assert.match(phone, /\.tasks-table\s+tr\.task-row\s+td\[data-label="State"\]\s*\{[^}]*grid-row:\s*2;\s*grid-column:\s*1/s,
    'expect State at row 2 col 1');
  assert.match(phone, /\.tasks-table\s+tr\.task-row\s+td\[data-label="Updated"\]\s*\{[^}]*grid-row:\s*2;\s*grid-column:\s*2/s,
    'expect Updated at row 2 col 2');
  // Change/Owner/Attempt hidden; per-cell labels hidden
  assert.match(phone, /\[data-label="Change"\].*\[data-label="Attempt"\]\s*\{[^}]*display:\s*none/s,
    'expect Change/Owner/Attempt cells hidden in one rule');
  assert.match(phone, /\.tasks-table\s+tr\.task-row\s+td\[data-label\]\s*::\s*before\s*\{[^}]*content:\s*none/,
    'expect per-cell data-label ::before hidden');
});
