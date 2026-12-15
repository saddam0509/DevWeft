// Story-home contract (website-v2-story tasks 2.1–2.2; DW-001/DW-021/DW-023;
// ADR-028/035): centred hero (eyebrow, H1, accent line, subhead, two CTAs,
// woven-thread SVG drawn once, recording slot), then the eight home chapters
// in spec order (problem, why, idea, see it work, students, professionals,
// trust, start). Copy comes from openspec/changes/website-v2-story/design.md.
// Node built-in runner, source-level assertions only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

const CHAPTER_FILES: Record<string, string> = {
  Hero: 'src/components/Hero.tsx',
  Problem: 'src/components/chapters/Problem.tsx',
  Why: 'src/components/chapters/Why.tsx',
  Idea: 'src/components/chapters/Idea.tsx',
  SeeItWork: 'src/components/chapters/SeeItWork.tsx',
  Students: 'src/components/chapters/Students.tsx',
  Professionals: 'src/components/chapters/Professionals.tsx',
  Trust: 'src/components/chapters/Trust.tsx',
  Start: 'src/components/chapters/Start.tsx',
};

/** Home sources concatenated in the composition order Home.tsx declares. */
function homeComposed(): string {
  const home = read('src/pages/Home.tsx');
  const names = [...home.matchAll(/<([A-Z][A-Za-z]+)\s*\/>/g)].map((m) => m[1]!);
  const parts: string[] = [];
  for (const name of names) {
    const file = CHAPTER_FILES[name];
    if (file) parts.push(read(file));
  }
  return parts.join('\n');
}

function stripComments(text: string): string {
  return text.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

const hero = () => read('src/components/Hero.tsx');

test('hero order: eyebrow, H1 headline, accent line, subhead, CTAs precede the visual (spec: Hero and flow order)', () => {
  const src = hero();
  const markers = [
    'Open source · free to start',
    'One workflow. Many agents.',
    'You stay in control.',
    'turns free models, local models and the AI subscriptions you already pay for into one development team',
    'Install DevWeft',
    'Watch it build',
    'hero-threads',
  ];
  let last = -1;
  for (const marker of markers) {
    const at = src.indexOf(marker);
    assert.ok(at > last, `hero marker in order: ${marker}`);
    last = at;
  }
  // Exactly one h1 in the composed home, and it is the router focus target.
  const composed = homeComposed();
  assert.equal((composed.match(/<h1\b/g) ?? []).length, 1);
  assert.match(src, /<h1 id="page-title" tabIndex=\{-1\}>/);
  // H1 is the LCP candidate: no image or video precedes it in the hero.
  const beforeH1 = src.slice(0, src.indexOf('<h1'));
  assert.doesNotMatch(beforeH1, /<img\b|<video\b/);
});

test('hero CTAs: Install DevWeft to the README, Watch it build scrolls to the see-it chapter', () => {
  const src = hero();
  assert.match(src, /href="https:\/\/github\.com\/saddam0509\/DevWeft\/blob\/docs\/foundation\/README\.md"[^>]*>\s*Install DevWeft/);
  assert.match(src, /href="#see-it"/);
  assert.match(src, /scrollIntoView\(/);
  // Reduced-motion aware: smooth scroll only when motion is allowed.
  assert.match(src, /matchMedia\(['"]\(prefers-reduced-motion: reduce\)['"]\)/);
});

test('woven-thread hero SVG: three brand threads converge once, labelled, honest caption', () => {
  const src = hero();
  const threads = [...src.matchAll(/className="hero-thread[^"]*"/g)];
  // Three thread paths; the fourth match is the parent figure's class.
  assert.equal(threads.filter((m) => m[0].includes('-plan') || m[0].includes('-build') || m[0].includes('-review')).length, 3);
  // Brand primitive colours only: Electric blue, Teal, and the plum accent.
  assert.match(src, /#2563EB/);
  assert.match(src, /#14B8A6/);
  assert.match(src, /#8B5CF6/);
  // Convergence knot and the plan/build/review thread labels.
  assert.match(src, /className="hero-knot"/);
  for (const label of ['plan', 'build', 'review']) {
    assert.match(src, new RegExp(`<text[^>]*className="[^"]*weave-label[^"]*"[^>]*>${label}</text>`), label);
  }
  assert.match(src, /aria-label="Diagram: three threads[^"]*converge[^"]*"/);
  assert.match(src, /<figcaption>[^<]*one team[^<]*<\/figcaption>/);
  // Decorative thread colours never carry meaning alone: labels + caption state it.
  assert.match(src, /free models, local models and your subscriptions/i);
});

test('hero entrance runs once at the 650ms hero token, static under reduced motion', () => {
  const css = read('src/styles.css');
  assert.match(css, /--motion-hero:\s*650ms/);
  assert.match(css, /@keyframes story-thread-draw/);
  assert.match(css, /\.hero-thread\s*\{[^}]*animation:\s*story-thread-draw\s+var\(--motion-hero\)/);
  // One-shot: the hero thread animation never loops.
  const rule = /\.hero-thread\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.doesNotMatch(rule, /infinite/);
  // Gated on no-preference so reduced motion (and the global kill-switch)
  // shows the fully drawn threads with no dash hiding.
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\) \{[\s\S]{0,600}\.hero-thread/);
  // Story token exists for scroll-linked reveals (foundation motion task).
  assert.match(css, /--motion-story:\s*900ms/);
});

test('recording slot sits in a glass app frame with the verified Overview capture', () => {
  const src = hero();
  assert.match(src, /data-recording-slot="overview"/);
  assert.match(src, /className="app-frame hero-recording-slot"/);
  assert.match(src, /src=\{PRODUCT_ASSETS\.dashboardDark\}/);
  assert.match(src, /alt="DevWeft Overview with the orchestration flow[^"]+"/);
  // No fake video: task 4.x records the real tour into this slot later.
  assert.doesNotMatch(src, /<video\b[^>]*src=/);
  assert.match(src, /captured from the current build/i);
});

test('chapter order: problem, why, idea, see it work, students, professionals, trust, start', () => {
  const composed = homeComposed();
  const chapters = [...composed.matchAll(/data-story-chapter="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, [
    'problem',
    'why',
    'idea',
    'see-it-work',
    'students',
    'professionals',
    'trust',
    'start',
  ]);
  // The h2 headings themselves follow the same order.
  const headings = [...composed.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map((m) => m[1]!.trim());
  assert.equal(headings.length, 8, `eight chapter h2s: ${headings.join(' | ')}`);
  const expectedWords = ['problem', 'why', 'idea', 'see it work', 'students', 'professionals', 'trust', 'start'];
  headings.forEach((heading, index) => {
    assert.match(heading.toLowerCase(), new RegExp(expectedWords[index]!), heading);
  });
  // Watch-it-build target exists in the see-it-work chapter.
  assert.match(read('src/components/chapters/SeeItWork.tsx'), /id="see-it"/);
});

test('why strip: founder-voice paragraph verbatim, signed without a personal name', () => {
  const why = read('src/components/chapters/Why.tsx');
  assert.match(
    why,
    /I pay for five AI subscriptions because real software needs them\. Students can/,
  );
  assert.match(why, /the next generation can start with nothing but free models and a laptop/);
  assert.match(why, /the DevWeft maintainer/);
  assert.doesNotMatch(why, /saddam/i);
});

test('problem chapter carries the three design cards', () => {
  const src = read('src/components/chapters/Problem.tsx');
  for (const card of ['Your AI tools work alone', 'Limits stop the work', 'Students']) {
    assert.match(src, new RegExp(card), card);
  }
  assert.match(src, /five terminals, five (separate )?contexts/i);
});

test('professional chapter names real tools as text only; no third-party logos ship', () => {
  const src = read('src/components/chapters/Professionals.tsx');
  for (const tool of ['Claude Code', 'Codex', 'OpenCode', 'Gemini CLI', 'Grok', 'OmniRoute']) {
    assert.match(src, new RegExp(tool.replace(' ', '\\s+')), tool);
  }
  assert.doesNotMatch(src, /<img\b/);
  // Honesty line from design ch.6: no pooling or sharing of accounts.
  assert.match(src, /does not pool or share accounts/i);
  assert.match(src, /respects each provider/);
  // No third-party brand logo files anywhere in the public assets.
  const publicFiles: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else publicFiles.push(entry.name);
    }
  };
  walk(join(pkgDir, 'public'));
  for (const file of publicFiles) {
    assert.doesNotMatch(file, /claude|codex|gemini|grok|ollama|anthropic|openai|omniroute/i, file);
  }
});

test('student chapter: free/local start callouts from design ch.5', () => {
  const src = read('src/components/chapters/Students.tsx');
  assert.match(src, /No card needed/);
  assert.match(src, /Ollama or LM Studio/);
  assert.match(src, /Explains every step/);
  assert.match(src, /discover free models, learn by building/);
});

test('trust chapter states the verified honesty lines', () => {
  const src = stripComments(read('src/components/chapters/Trust.tsx'));
  assert.match(src, /[Nn]o telemetry/);
  assert.match(src, /OS keychain|key vault/);
  assert.match(src, /sandbox/i);
  assert.match(src, /unknown price[^.]*treated as paid|unknown prices count as paid/i);
  assert.match(src, /fails closed/i);
  assert.match(src, /protected branch/i);
  assert.match(src, /Known limits/);
  assert.match(src, /href="https:\/\/github\.com\/saddam0509\/DevWeft\/blob\/docs\/foundation\/README\.md#known-limits"/);
});

test('start chapter: prerequisites and verified doc links, no invented commands', () => {
  const src = read('src/components/chapters/Start.tsx');
  assert.match(src, /Node\.js 24/);
  assert.match(src, /href="https:\/\/github\.com\/saddam0509\/DevWeft\/blob\/docs\/foundation\/README\.md"/);
  assert.match(src, /FIRST-10-MINUTES\.md/);
  assert.match(src, /href="https:\/\/github\.com\/saddam0509\/DevWeft"/);
  assert.doesNotMatch(src, /\bnpm install\b|\bnpx\b|\bdw (serve|doctor|status)\b/);
});

test('forbidden-claims scan over the composed story home', () => {
  const composed = stripComments(homeComposed());
  // No permanent-free third-party model promises.
  assert.doesNotMatch(composed, /free forever|forever free|guaranteed free|always free|100%\s*free/i);
  // No automatic protected-branch merge promise.
  assert.doesNotMatch(composed, /automatically\s+merge|automatic merge|merges?\s+automatically/i);
  // No mandatory cloud account claim (the honest negation is required instead).
  assert.match(composed, /no mandatory cloud account/i);
  assert.doesNotMatch(composed, /mandatory cloud account (is )?(required|needed)/i);
  // No invented social proof.
  assert.doesNotMatch(composed, /testimonial|star rating|★★|⭐/i);
});

test('story chapters never hide content pending animation', () => {
  const css = read('src/styles.css');
  const start = css.indexOf('/* R-J05c story home */');
  assert.ok(start >= 0, 'story-home CSS block present');
  const block = css.slice(start);
  assert.doesNotMatch(block, /\.story-chapter[^{]*\{[^}]*opacity:\s*0[;}\s]/);
  assert.doesNotMatch(block, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
  assert.ok(existsSync(join(pkgDir, 'src/components/Hero.tsx')), 'hero component exists');
});
