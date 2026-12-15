// R-J06 modules mounting (website-v2-story design.md narrative chapters
// 2/3/5/6/8 + module table; DW-001/DW-021/DW-024; ADR-028/035).
// The six explainer modules are verified components; this contract
// proves each one is REACHED from a rendered page with its real
// controls present, in the chapter the design assigns it to:
//
//   M1 QuotaRelay            -> Home Problem chapter (ch.2) + Providers
//   M2 OrchestrationGraph    -> Home Idea chapter (ch.3) + HowItWorks
//   M3 SteeringChat          -> Home Professionals chapter (ch.6) +
//                               HowItWorks (already mounted there)
//   M6 SubscriptionsComposer -> Home Professionals chapter (ch.6) +
//                               Providers (already mounted there)
//   M7 StudentStoryboard     -> Home Students chapter (ch.5) +
//                               ForStudents page
//   M8 InstallPicker         -> Home Start chapter (ch.8) + GetStarted
//
// House style: source-level assertions over the composed page sources
// (the package has no DOM harness; `website:build` proves the bundle).
// A mount counts only when the page imports the module AND renders
// its JSX tag inside the assigned chapter/section — an unused import
// cannot satisfy this contract. TDD: written before the mounts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

const MODULES = [
  { id: 'M1', name: 'QuotaRelay', hook: 'data-quota-relay', tag: '<QuotaRelay />' },
  { id: 'M2', name: 'OrchestrationGraph', hook: 'data-orchestration-graph', tag: '<OrchestrationGraph />' },
  { id: 'M3', name: 'SteeringChat', hook: 'data-steering-chat', tag: '<SteeringChat />' },
  { id: 'M6', name: 'SubscriptionsComposer', hook: 'data-subscriptions-composer', tag: '<SubscriptionsComposer />' },
  { id: 'M7', name: 'StudentStoryboard', hook: 'data-student-storyboard', tag: '<StudentStoryboard />' },
  { id: 'M8', name: 'InstallPicker', hook: 'data-install-picker', tag: '<InstallPicker />' },
] as const;

test('R-J06: all six module files exist with their data hooks', () => {
  for (const mod of MODULES) {
    const rel = `src/components/modules/${mod.name}.tsx`;
    assert.ok(existsSync(join(pkgDir, rel)), `${rel} exists`);
    assert.match(read(rel), new RegExp(mod.hook), `${mod.name} carries ${mod.hook}`);
    assert.match(read(rel), new RegExp(`export function ${mod.name}`), `${mod.name} exported`);
  }
});

test('R-J06: each module is imported and rendered (not just imported) by an assigned page', () => {
  const pageFor: Record<string, string> = {
    M1: 'src/components/chapters/Problem.tsx',
    M2: 'src/components/chapters/Idea.tsx',
    M3: 'src/components/chapters/Professionals.tsx',
    M6: 'src/components/chapters/Professionals.tsx',
    M7: 'src/components/chapters/Students.tsx',
    M8: 'src/components/chapters/Start.tsx',
  };
  for (const mod of MODULES) {
    const page = read(pageFor[mod.id]!);
    const importRe = new RegExp(
      `import \\{ ${mod.name} \\} from '\\.\\./modules/${mod.name}\\.tsx';`,
    );
    assert.match(page, importRe, `${mod.id} imported by ${pageFor[mod.id]}`);
    assert.ok(page.includes(mod.tag), `${mod.id} rendered as ${mod.tag} in ${pageFor[mod.id]}`);
  }
});

test('R-J06: Home chapter order is unchanged with modules mounted inside their chapters', () => {
  const problem = read('src/components/chapters/Problem.tsx');
  const idea = read('src/components/chapters/Idea.tsx');
  const students = read('src/components/chapters/Students.tsx');
  const pros = read('src/components/chapters/Professionals.tsx');
  const start = read('src/components/chapters/Start.tsx');
  // Each mount sits inside the chapter <section> (after its opening tag,
  // before the closing </section>) so assistive tech and sighted users
  // meet it as part of that narrative step.
  for (const [label, src, tag] of [
    ['Problem/M1', problem, '<QuotaRelay />'],
    ['Idea/M2', idea, '<OrchestrationGraph />'],
    ['Professionals/M3', pros, '<SteeringChat />'],
    ['Professionals/M6', pros, '<SubscriptionsComposer />'],
    ['Students/M7', students, '<StudentStoryboard />'],
    ['Start/M8', start, '<InstallPicker />'],
  ] as const) {
    const open = src.indexOf('<section');
    const close = src.indexOf('</section>');
    const at = src.indexOf(tag);
    assert.ok(open >= 0 && close > open, `${label}: chapter section found`);
    assert.ok(at > open && at < close, `${label}: ${tag} inside the chapter section`);
  }
  // Home composition order untouched.
  const home = read('src/pages/Home.tsx');
  const order = ['<Hero />', '<Problem />', '<Why />', '<Idea />', '<SeeItWork />', '<Students />', '<Professionals />', '<Trust />', '<Start />'];
  let last = -1;
  for (const tag of order) {
    const at = home.indexOf(tag);
    assert.ok(at > last, `Home order: ${tag}`);
    last = at;
  }
});

test('R-J06: deep pages mount their design-assigned modules', () => {
  const cases: ReadonlyArray<readonly [string, string, string]> = [
    ['src/pages/HowItWorks.tsx', 'OrchestrationGraph', '<OrchestrationGraph />'],
    ['src/pages/HowItWorks.tsx', 'SteeringChat', '<SteeringChat />'],
    ['src/pages/Providers.tsx', 'QuotaRelay', '<QuotaRelay />'],
    ['src/pages/Providers.tsx', 'SubscriptionsComposer', '<SubscriptionsComposer />'],
    ['src/pages/ForStudents.tsx', 'StudentStoryboard', '<StudentStoryboard />'],
    ['src/pages/ForProfessionals.tsx', 'SubscriptionsComposer', '<SubscriptionsComposer />'],
    ['src/pages/ForProfessionals.tsx', 'SteeringChat', '<SteeringChat />'],
    ['src/pages/GetStarted.tsx', 'InstallPicker', '<InstallPicker />'],
  ];
  for (const [rel, name, tag] of cases) {
    const src = read(rel);
    assert.match(
      src,
      new RegExp(`import \\{ ${name} \\} from '\\.\\./components/modules/${name}\\.tsx';`),
      `${rel} imports ${name}`,
    );
    assert.ok(src.includes(tag), `${rel} renders ${tag}`);
  }
});

test('R-J06: mounted modules keep real controls (buttons, tabs, checkboxes)', () => {
  const quota = read('src/components/modules/QuotaRelay.tsx');
  assert.match(quota, /data-quota-play=/, 'M1 Play control');
  assert.match(quota, /data-quota-next=/, 'M1 Next-step control');
  const graph = read('src/components/modules/OrchestrationGraph.tsx');
  assert.match(graph, /data-graph-node=/, 'M2 node buttons');
  assert.match(graph, /type="button"/, 'M2 real buttons');
  const chat = read('src/components/modules/SteeringChat.tsx');
  assert.match(chat, /data-steering-skip/, 'M3 Skip control');
  assert.match(chat, /data-steering-replay/, 'M3 Replay control');
  const composer = read('src/components/modules/SubscriptionsComposer.tsx');
  assert.match(composer, /type="checkbox"/, 'M6 native checkboxes');
  const story = read('src/components/modules/StudentStoryboard.tsx');
  assert.match(story, /data-story-prev/, 'M7 Prev control');
  assert.match(story, /data-story-next/, 'M7 Next control');
  const picker = read('src/components/modules/InstallPicker.tsx');
  assert.match(picker, /data-install-tab=/, 'M8 OS tabs');
  assert.match(picker, /data-install-copy/, 'M8 Copy control');
});

test('R-J06: mounted modules keep visible illustration labels', () => {
  assert.match(read('src/components/modules/QuotaRelay.tsx'), /Illustration of DevWeft's handover/, 'M1 label');
  assert.match(read('src/components/modules/QuotaRelay.tsx'), /fictional/i, 'M1 fiction note');
  assert.match(read('src/components/modules/OrchestrationGraph.tsx'), />Illustration</, 'M2 label');
  assert.match(read('src/components/modules/SteeringChat.tsx'), /Recreated from a real run/, 'M3 label');
  assert.match(read('src/components/modules/SubscriptionsComposer.tsx'), /module-illustration-label/, 'M6 label');
  assert.match(read('src/components/modules/StudentStoryboard.tsx'), /data-illustration-label/, 'M7 label');
  assert.match(read('src/components/modules/StudentStoryboard.tsx'), /Illustration of the student journey/, 'M7 figcaption');
  assert.match(read('src/components/modules/InstallPicker.tsx'), /Commands copied verbatim/, 'M8 figcaption');
});

test('R-J06: modules.css wiring — M7/M8 self-import, M1/M2/M3/M6 ride styles.css blocks', () => {
  assert.match(read('src/components/modules/StudentStoryboard.tsx'), /import '\.\/modules\.css'/, 'M7 imports modules.css');
  assert.match(read('src/components/modules/InstallPicker.tsx'), /import '\.\/modules\.css'/, 'M8 imports modules.css');
  const css = read('src/styles.css');
  assert.match(css, /\/\* Website v2 modules M1\+M2 \(task 3\.1\) \*\//, 'M1/M2 block present');
  assert.match(css, /\.module-frame/, 'M1/M2 frame styles present');
  assert.match(css, /website-v2 modules M3\+M6/, 'M3/M6 block present');
  assert.match(css, /\.steering-chat/, 'M3 styles present');
  assert.match(css, /\.subscriptions-composer/, 'M6 styles present');
  assert.ok(existsSync(join(pkgDir, 'src/components/modules/modules.css')), 'modules.css exists');
});

test('R-J06: no mounted module reaches the network', () => {
  for (const mod of MODULES) {
    const src = read(`src/components/modules/${mod.name}.tsx`);
    assert.doesNotMatch(src, /\bfetch\s*\(|XMLHttpRequest|new WebSocket|sendBeacon/, `${mod.name}: no network`);
    assert.doesNotMatch(src, /free forever|guaranteed free|always free|100%\s*free/i, `${mod.name}: no forbidden free claims`);
  }
});

test('R-J06: reduced-motion static end states stay encoded in the mounted modules', () => {
  const quota = read('src/components/modules/QuotaRelay.tsx');
  assert.match(quota, /prefers-reduced-motion/, 'M1 reduced-motion branch');
  assert.match(quota, /BEATS\.length - 1/, 'M1 end beat under reduced motion');
  const chat = read('src/components/modules/SteeringChat.tsx');
  assert.match(chat, /prefersReducedMotion\(\)/, 'M3 reduced-motion check');
  assert.match(chat, /FULL_LENGTH/, 'M3 full transcript instantly');
  const css = read('src/components/modules/modules.css');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/, 'M7/M8 reduced-motion block');
  assert.match(css, /animation:\s*none\s*!important/, 'M7 drift off under reduced motion');
  const shared = read('src/styles.css');
  const m1m2 = shared.slice(shared.indexOf('/* Website v2 modules M1+M2'));
  assert.match(m1m2, /@media \(prefers-reduced-motion: reduce\)/, 'M1/M2 reduced-motion block');
  assert.match(m1m2, /animation:\s*none/, 'M1/M2 animations off under reduced motion');
});
