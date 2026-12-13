// HowItWorks + Audiences contract (M14 tasks 3.1-3.2; DW-001/DW-003/
// DW-024; ADR-028/035): four pinned-chapter steps (serve -> plan ->
// worker checkout -> human review) and three audience bands from
// VISION.md only. Static source assertions, no new deps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

const HOW_STEPS = ['install-serve', 'plan-task', 'worker-checkout', 'human-review'] as const;
const AUDIENCE_IDS = ['students', 'independent-developers', 'professional-teams'] as const;

test('how-it-works route declares the four pinned-chapter step ids in order', () => {
  const src = read('src/pages/HowItWorks.tsx');
  assert.match(src, /<h1 id="page-title"/);
  assert.match(src, /How it works/);
  let last = -1;
  for (const id of HOW_STEPS) {
    const needle = `id: '${id}'`;
    const at = src.indexOf(needle);
    assert.ok(at > last, `${id} present and after previous step (at ${at}, last ${last})`);
    last = at;
    // Each step is rendered with a data marker carrying the same id.
    assert.match(src, new RegExp(`data-how-step=\\{step\\.id\\}`));
    assert.match(src, new RegExp(`id=\\{step\\.id\\}|data-how-step`), id);
  }
  assert.equal((src.match(/data-how-step/g) ?? []).length >= 1, true);
  // Pinned-chapter steps render as an ordered list in document flow.
  assert.match(src, /<ol className="how-steps">/);
});

test('how-it-works copy stays inside README/VISION claims', () => {
  const src = read('src/pages/HowItWorks.tsx');
  assert.match(src, /devweft serve/);
  // Slice 3 voice: one local process owns the store; the old
  // "single writer" spec phrase must not return.
  assert.match(src, /owns the store/);
  assert.doesNotMatch(src, /single writer/i);
  assert.match(src, /plan/i);
  assert.match(src, /checkout/i);
  assert.match(src, /own branch/i);
  assert.match(src, /awaiting-review/);
  assert.match(src, /protected branch/i);
  // Slice 3 voice: human holds the merge — said plainly, not as a noun phrase.
  assert.match(src, /you approve the work/i);
  // Banned inventions: automatic protected-branch merge, free-forever.
  assert.doesNotMatch(src, /automatically? merges? (to|into) (the )?protected/i);
  assert.doesNotMatch(src, /guaranteed free forever|free forever/i);
});

test('audiences route declares the three VISION audience ids and headings', () => {
  const src = read('src/pages/Audiences.tsx');
  assert.match(src, /<h1 id="page-title"/);
  assert.match(src, /Who it is for/);
  for (const id of AUDIENCE_IDS) {
    assert.match(src, new RegExp(`id:\\s*['"]${id}['"]`), id);
  }
  // R-J01 slice 3 review: ONE presentation — the rail + its detail
  // panel. The former second set of band cards (data-audience per
  // band) duplicated every title and line and must not return.
  assert.doesNotMatch(src, /data-audience=\{audience\.id\}/);
  assert.match(src, /data-audience=\{active\.id\}/);
  assert.match(src, /className="audience-line"/);
  assert.match(src, /className="audience-line-lead"/);
  // VISION.md audience lines, verbatim fragments.
  assert.match(src, /discover free models, learn by building, understand code and architecture, control costs/);
  assert.match(src, /use existing tools and accounts, execute several projects, recover failures/);
  assert.match(src, /reproducible requirements, independently assigned tasks, review and evidence, safe Git integration/);
  assert.match(src, /Students/);
  assert.match(src, /Independent developers/);
  assert.match(src, /Professional teams/);
});

test('audiences page invents no testimonials, ratings, or quotes', () => {
  // Strip comments first: the header notes the ban in prose, which
  // must not trip the assertion it describes.
  const strip = (rel: string) =>
    read(rel).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const src = strip('src/pages/Audiences.tsx') + strip('src/pages/HowItWorks.tsx');
  assert.doesNotMatch(src, /testimonial/i);
  assert.doesNotMatch(src, /star rating|★★|⭐/i);
  assert.doesNotMatch(src, /customer logo/i);
  assert.doesNotMatch(src, /“[^”]{10,}”/);
});

test('hash routes for how-it-works and audiences resolve in App.tsx', () => {
  const app = read('src/App.tsx');
  assert.match(app, /path:\s*'\/how-it-works'/);
  assert.match(app, /path:\s*'\/audiences'/);
  assert.match(app, /component:\s*HowItWorks/);
  assert.match(app, /component:\s*Audiences/);
});

test('M14-03 styles use DESIGN tokens and keep reduced-motion static', () => {
  const css = read('src/styles.css');
  const start = css.indexOf('/* M14-03 */');
  assert.ok(start >= 0, 'M14-03 section marker exists');
  const section = css.slice(start);
  assert.match(section, /\.how-step/);
  assert.match(section, /\.audience-band/);
  assert.match(section, /var\(--p-accent\)/);
  assert.match(section, /var\(--p-surface\)/);
  assert.match(section, /var\(--p-line\)/);
  assert.doesNotMatch(section, /border-radius:\s*(999|50%|1rem|2rem)/);
  assert.doesNotMatch(section, /position:\s*sticky|position:\s*fixed/);
  assert.doesNotMatch(section, /violet|purple|lavender/i);
  // Reduced motion: all steps remain in flow (no hiding) and the
  // global kill-switch still disables transitions/animations.
  assert.match(section, /@media \(prefers-reduced-motion: reduce\) \{[^}]*\.how-step[^}]*transform: none/s);
  assert.match(css, /transition:\s*none\s*!important/);
  assert.match(css, /animation:\s*none\s*!important/);
});
