import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  REGISTERED_CHECKS,
  chapterContentPath,
  loadMissionPack,
  type LoadMissionOutcome,
} from './index.ts';
// Task 1.1 (DW-026; ADR-028; QA-05): mission pack schema and loader. A pack
// is data only (design D1): unknown checks/schema, path escapes, oversized
// and executable files are refused with the reason, never partly loaded,
// and a refusal writes nothing.

// --- fixtures ---------------------------------------------------------------

const dirs: string[] = [];

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

interface ChapterSpec {
  id: string;
  title?: string;
  content?: string;
  evidence?: string[];
  prerequisites?: string[];
  checks?: string[];
}

function validManifest(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: 1,
    id: 'test-mission-001',
    version: '1.0.0',
    title: 'Test Mission',
    level: 'beginner',
    objectives: ['Learn the ropes'],
    completionPaths: ['local'],
    constraints: {
      synthetic_data_default: true,
      incremental_budget: 0,
      external_actions_require_approval: true,
    },
    chapters: [
      { id: 'intro', title: 'Intro', content: 'chapters/intro.md', evidence: ['ev-intro'], prerequisites: [], checks: ['learner-confirms'] },
      { id: 'build', title: 'Build', content: 'chapters/build.md', prerequisites: ['intro'], checks: ['tests-pass'] },
    ],
    ...overrides,
  };
}

/** Write a pack directory: mission.json + chapter files (unless `files` overrides a path). */
function makePack(
  manifest: Record<string, unknown>,
  files: Record<string, string | Buffer> = {},
  opts: { rawManifest?: string } = {},
): string {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-mission-pack-'));
  dirs.push(dir);
  const pack = join(dir, 'pack');
  mkdirSync(join(pack, 'chapters'), { recursive: true });
  writeFileSync(join(pack, 'mission.json'), opts.rawManifest ?? JSON.stringify(manifest, null, 2));
  const chapters = (manifest.chapters as Array<Record<string, unknown>> | undefined) ?? [];
  for (const ch of chapters) {
    const rel = typeof ch.content === 'string' ? ch.content : '';
    if (!rel || rel.includes('..') || rel.startsWith('/') || rel.startsWith('\\') || /^[A-Za-z]:/.test(rel)) continue;
    if (rel === 'chapters') continue; // a directory the loader must refuse; no file to write
    const target = join(pack, ...rel.split(/[\\/]+/).filter((s) => s && s !== '.'));
    mkdirSync(join(pack, ...rel.split(/[\\/]+/).filter((s) => s && s !== '.').slice(0, -1)), { recursive: true });
    if (!(rel in files)) writeFileSync(target, `# ${String(ch.title ?? ch.id)}\n`);
  }
  for (const [rel, content] of Object.entries(files)) {
    const target = join(pack, ...rel.split(/[\\/]+/));
    mkdirSync(join(target, '..'), { recursive: true });
    writeFileSync(target, content);
  }
  return pack;
}

function loaded(outcome: LoadMissionOutcome): Extract<LoadMissionOutcome, { status: 'loaded' }> {
  assert.equal(outcome.status, 'loaded', outcome.status === 'refused' ? outcome.detail : '');
  return outcome as Extract<LoadMissionOutcome, { status: 'loaded' }>;
}

function refused(outcome: LoadMissionOutcome, reason?: string): Extract<LoadMissionOutcome, { status: 'refused' }> {
  assert.equal(outcome.status, 'refused', 'expected refusal');
  if (outcome.status !== 'refused') throw new Error('unreachable');
  if (reason !== undefined) assert.equal(outcome.reason, reason, outcome.detail);
  assert.ok(outcome.detail.length > 0, 'refusal carries a reason detail');
  return outcome;
}

function snapshot(dir: string, base = dir, acc = new Map<string, string>()): Map<string, string> {
  for (const name of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const p = join(dir, name.name);
    const rel = p.slice(base.length + 1);
    if (name.isDirectory()) snapshot(p, base, acc);
    else if (name.isFile()) acc.set(rel, readFileSync(p, 'utf8'));
    else acc.set(rel, '<other>');
  }
  return acc;
}

// --- valid packs ------------------------------------------------------------

test('valid pack loads with chapters in order, check names and pinned version', () => {
  const pack = makePack(validManifest());
  const m = loaded(loadMissionPack(pack)).mission;
  assert.equal(m.schemaVersion, 1);
  assert.equal(m.id, 'test-mission-001');
  assert.equal(m.version, '1.0.0');
  assert.equal(m.title, 'Test Mission');
  assert.deepEqual(m.completionPaths, ['local']);
  assert.deepEqual(m.chapters.map((c) => c.id), ['intro', 'build']);
  assert.deepEqual(m.chapters[0]?.checks, ['learner-confirms']);
  assert.deepEqual(m.chapters[1]?.checks, ['tests-pass']);
  assert.deepEqual(m.chapters[1]?.prerequisites, ['intro']);
  assert.deepEqual(m.chapters[1]?.evidence, [], 'evidence defaults to an empty list');
});

test('ten-chapter pack lists chapters in order with their check names (scenario: Valid pack loads)', () => {
  const chapters: ChapterSpec[] = REGISTERED_CHECKS.map((check, i) => ({
    id: `chapter-${String(i + 1).padStart(2, '0')}`,
    checks: [check],
  }));
  // Pad to ten chapters by repeating the first checks on later chapters.
  while (chapters.length < 10) chapters.push({ id: `chapter-${chapters.length + 1}`, checks: [REGISTERED_CHECKS[chapters.length % REGISTERED_CHECKS.length] as string] });
  const manifest = validManifest({
    id: 'apartment-maintenance-001',
    completionPaths: ['local', 'hosted-optional'],
    chapters: chapters.map((c, i) => ({
      id: c.id,
      title: `Chapter ${i + 1}`,
      content: `chapters/${c.id}.md`,
      prerequisites: i === 0 ? [] : [chapters[i - 1]?.id],
      checks: c.checks,
    })),
  });
  const m = loaded(loadMissionPack(makePack(manifest))).mission;
  assert.equal(m.chapters.length, 10);
  assert.deepEqual(m.chapters.map((c) => c.id), chapters.map((c) => c.id));
  assert.deepEqual(m.chapters[0]?.checks, [REGISTERED_CHECKS[0]]);
  assert.equal(m.version, '1.0.0');
});

test('registered checks are exactly the design D1 set', () => {
  assert.deepEqual([...REGISTERED_CHECKS], [
    'openspec-valid',
    'git-has-commit',
    'git-remote-has-commit',
    'tests-pass',
    'file-exists',
    'url-responds',
    'learner-confirms',
  ]);
});

test('defaults: level null, local completion path, zero-cost constraints', () => {
  const manifest = validManifest();
  delete manifest.level;
  delete manifest.objectives;
  delete manifest.completionPaths;
  delete manifest.constraints;
  const m = loaded(loadMissionPack(makePack(manifest))).mission;
  assert.equal(m.level, null);
  assert.deepEqual(m.objectives, []);
  assert.deepEqual(m.completionPaths, ['local']);
  assert.deepEqual(m.constraints, {
    synthetic_data_default: true,
    incremental_budget: 0,
    external_actions_require_approval: true,
  });
});

test('chapter content path with ./ segments is normalised inside the pack', () => {
  const manifest = validManifest({
    chapters: [{ id: 'intro', title: 'Intro', content: './chapters/intro.md', checks: ['learner-confirms'] }],
  });
  const pack = makePack(manifest, { 'chapters/intro.md': '# Intro\n' });
  const m = loaded(loadMissionPack(pack)).mission;
  assert.equal(m.chapters[0]?.content, 'chapters/intro.md');
  assert.equal(chapterContentPath(m, pack, 'intro'), join(pack, 'chapters', 'intro.md'));
  assert.equal(chapterContentPath(m, pack, 'no-such-chapter'), null);
});

// --- schema and check refusals ----------------------------------------------

test('unknown check is refused and no chapter is shown (scenario: Unsafe pack is refused)', () => {
  const manifest = validManifest({
    chapters: [{ id: 'intro', title: 'Intro', content: 'chapters/intro.md', checks: ['run-shell'] }],
  });
  const outcome = loadMissionPack(makePack(manifest));
  refused(outcome, 'unknown-check');
  assert.ok(!('mission' in outcome), 'a refused pack is never partly loaded');
});

test('unsupported or missing schema version is refused', () => {
  refused(loadMissionPack(makePack(validManifest({ schemaVersion: 2 }))), 'unsupported-schema');
  const missing = validManifest();
  delete missing.schemaVersion;
  refused(loadMissionPack(makePack(missing)), 'unsupported-schema');
  refused(loadMissionPack(makePack(validManifest({ schemaVersion: '1' }))), 'unsupported-schema');
});

test('manifest structural problems are refused as invalid-pack', () => {
  const cases: Array<[string, Record<string, unknown>]> = [
    ['unknown top-level field', validManifest({ surprise: true })],
    ['bad mission id', validManifest({ id: 'Bad Id!' })],
    ['missing version', validManifest({ version: '' })],
    ['missing title', validManifest({ title: '' })],
    ['objectives not strings', validManifest({ objectives: [42] })],
    ['no chapters', validManifest({ chapters: [] })],
    ['chapters not an array', validManifest({ chapters: 'intro' })],
    ['duplicate chapter ids', validManifest({
      chapters: [
        { id: 'intro', title: 'Intro', content: 'chapters/intro.md', checks: ['learner-confirms'] },
        { id: 'intro', title: 'Again', content: 'chapters/build.md', checks: ['tests-pass'] },
      ],
    })],
    ['unknown chapter field', validManifest({
      chapters: [{ id: 'intro', title: 'Intro', content: 'chapters/intro.md', checks: ['learner-confirms'], shell: 'rm -rf /' }],
    })],
    ['duplicate checks in a chapter', validManifest({
      chapters: [{ id: 'intro', title: 'Intro', content: 'chapters/intro.md', checks: ['tests-pass', 'tests-pass'] }],
    })],
    ['empty checks in a chapter', validManifest({
      chapters: [{ id: 'intro', title: 'Intro', content: 'chapters/intro.md', checks: [] }],
    })],
    ['unknown prerequisite', validManifest({
      chapters: [{ id: 'intro', title: 'Intro', content: 'chapters/intro.md', prerequisites: ['ghost'], checks: ['learner-confirms'] }],
    })],
    ['self prerequisite', validManifest({
      chapters: [{ id: 'intro', title: 'Intro', content: 'chapters/intro.md', prerequisites: ['intro'], checks: ['learner-confirms'] }],
    })],
    ['prerequisite cycle', validManifest({
      chapters: [
        { id: 'a', title: 'A', content: 'chapters/intro.md', prerequisites: ['b'], checks: ['learner-confirms'] },
        { id: 'b', title: 'B', content: 'chapters/build.md', prerequisites: ['a'], checks: ['learner-confirms'] },
      ],
    })],
    ['completion path without local', validManifest({ completionPaths: ['hosted-optional'] })],
    ['unknown completion path', validManifest({ completionPaths: ['local', 'cloud'] })],
    ['unknown constraint key', validManifest({ constraints: { paid_models_allowed: true } })],
    ['constraint wrong type', validManifest({ constraints: { synthetic_data_default: 'yes' } })],
    ['negative budget constraint', validManifest({ constraints: { incremental_budget: -5 } })],
  ];
  for (const [name, manifest] of cases) {
    const outcome = loadMissionPack(makePack(manifest));
    assert.equal(outcome.status, 'refused', `${name}: expected refusal`);
    if (outcome.status === 'refused') assert.equal(outcome.reason, 'invalid-pack', `${name}: ${outcome.detail}`);
  }
});

test('non-JSON and non-object manifests are refused', () => {
  refused(loadMissionPack(makePack(validManifest(), {}, { rawManifest: '{not json' })), 'invalid-json');
  refused(loadMissionPack(makePack(validManifest(), {}, { rawManifest: '["array"]' })), 'invalid-pack');
  refused(loadMissionPack(makePack(validManifest(), {}, { rawManifest: 'null' })), 'invalid-pack');
});

test('missing pack directory is refused', () => {
  const outcome = loadMissionPack(join(tmpdir(), 'devweft-mission-pack-does-not-exist-xyz'));
  refused(outcome, 'invalid-pack');
});

// --- path safety (QA-05) ------------------------------------------------------

test('chapter paths escaping the pack are refused (scenario: Unsafe pack is refused)', () => {
  for (const content of ['../outside.md', 'chapters/../../outside.md', 'chapters\\..\\..\\outside.md', '/etc/passwd', 'C:\\windows\\evil.md']) {
    const manifest = validManifest({
      chapters: [{ id: 'intro', title: 'Intro', content, checks: ['learner-confirms'] }],
    });
    refused(loadMissionPack(makePack(manifest)), 'path-escape');
  }
});

test('missing chapter content file is refused', () => {
  const manifest = validManifest({
    chapters: [{ id: 'intro', title: 'Intro', content: 'chapters/ghost.md', checks: ['learner-confirms'] }],
  });
  const pack = makePack(manifest);
  rmSync(join(pack, 'chapters', 'ghost.md'), { force: true });
  refused(loadMissionPack(pack), 'missing-file');
});

test('symlinked chapter content is refused, even when the target stays inside', () => {
  const pack = makePack(validManifest());
  const outside = join(pack, '..', 'outside-secret.md');
  writeFileSync(outside, 'secret\n');
  rmSync(join(pack, 'chapters'), { recursive: true, force: true });
  mkdirSync(join(pack, 'chapters'), { recursive: true });
  symlinkSync(outside, join(pack, 'chapters', 'intro.md'));
  symlinkSync(join(pack, 'mission.json'), join(pack, 'chapters', 'build.md'));
  refused(loadMissionPack(pack), 'symlink-refused');
});

test('symlinked manifest is refused', () => {
  const pack = makePack(validManifest());
  const real = join(pack, '..', 'real-mission.json');
  writeFileSync(real, readFileSync(join(pack, 'mission.json'), 'utf8'));
  rmSync(join(pack, 'mission.json'), { force: true });
  symlinkSync(real, join(pack, 'mission.json'));
  refused(loadMissionPack(pack), 'symlink-refused');
});

test('unreferenced symlink anywhere in the pack is refused', () => {
  const pack = makePack(validManifest());
  symlinkSync(join(pack, 'mission.json'), join(pack, 'chapters', 'link.md'));
  refused(loadMissionPack(pack), 'symlink-refused');
});

// --- size and executable refusals (QA-05) -------------------------------------

test('oversized chapter file and oversized manifest are refused', () => {
  const pack = makePack(validManifest(), { 'chapters/intro.md': 'x'.repeat(256) });
  refused(loadMissionPack(pack, { limits: { maxFileBytes: 64 } }), 'oversized-file');
  const pack2 = makePack(validManifest());
  refused(loadMissionPack(pack2, { limits: { maxFileBytes: 32 } }), 'oversized-file');
});

test('pack exceeding the total size limit is refused', () => {
  const pack = makePack(validManifest());
  refused(loadMissionPack(pack, { limits: { maxTotalBytes: 64 } }), 'oversized-file');
});

test('executable content is refused: script extension, exec bit, and shebang', () => {
  const scriptPack = makePack(validManifest({
    chapters: [{ id: 'intro', title: 'Intro', content: 'chapters/run.sh', checks: ['learner-confirms'] }],
  }), { 'chapters/run.sh': 'echo hi\n' });
  refused(loadMissionPack(scriptPack), 'executable-content');

  const execBitPack = makePack(validManifest());
  chmodSync(join(execBitPack, 'chapters', 'intro.md'), 0o755);
  refused(loadMissionPack(execBitPack), 'executable-content');

  const shebangPack = makePack(validManifest(), { 'chapters/intro.md': '#!/bin/sh\necho hi\n' });
  refused(loadMissionPack(shebangPack), 'executable-content');
});

test('unreferenced executable file in the pack tree is refused', () => {
  const pack = makePack(validManifest(), { 'notes/helper.sh': 'echo hi\n' });
  refused(loadMissionPack(pack), 'executable-content');
});

test('binary chapter content is refused', () => {
  const pack = makePack(validManifest(), { 'chapters/intro.md': Buffer.from([0x25, 0x00, 0x01, 0x02]) });
  refused(loadMissionPack(pack), 'binary-content');
});

test('a refused load writes nothing outside or inside the pack', () => {
  const manifest = validManifest({
    chapters: [{ id: 'intro', title: 'Intro', content: '../outside.md', checks: ['learner-confirms'] }],
  });
  const pack = makePack(manifest);
  const before = snapshot(pack);
  refused(loadMissionPack(pack), 'path-escape');
  assert.deepEqual(snapshot(pack), before);
});

test('chapter content naming a directory is refused as invalid-pack', () => {
  const manifest = validManifest({
    chapters: [{ id: 'intro', title: 'Intro', content: 'chapters', checks: ['learner-confirms'] }],
  });
  const pack = makePack(manifest);
  refused(loadMissionPack(pack), 'invalid-pack');
});

test('excessively deep pack nesting is refused', () => {
  const pack = makePack(validManifest());
  let deep = pack;
  for (let i = 0; i < 40; i++) deep = join(deep, `d${i}`);
  mkdirSync(deep, { recursive: true });
  writeFileSync(join(deep, 'bottom.md'), '# deep\n');
  refused(loadMissionPack(pack), 'invalid-pack');
});

test('invalid limits are a programming error, not a refusal', () => {
  const pack = makePack(validManifest());
  assert.throws(() => loadMissionPack(pack, { limits: { maxFileBytes: 0 } }), RangeError);
});
