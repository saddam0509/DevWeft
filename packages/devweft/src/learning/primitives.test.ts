import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  LEARNING_PRIMITIVE_KINDS,
  MAX_PRIMITIVE_GRAPH_DEPTH,
  MAX_PRIMITIVE_GRAPH_NODES,
  loadPrimitivePack,
  recordPrediction,
  validatePrimitives,
  type LoadPrimitiveOutcome,
  type Primitive,
  type StubValidator,
} from './index.ts';
// Task 2.1 (DW-026/DW-025; ADR-013/017/021/022/028/041; design D2, AC-22):
// primitive schemas/validator in the learning runtime module — closed kinds,
// stable ids, reference/cycle checks, bounds shared with R-Q01, pack-relative
// paths; unknown kind/reference, cycle refusal and the AC-22
// prediction-before-fixture recording with a stub validator.

function prim(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { id: 'git-basics.intro', kind: 'story', body: { title: 'Intro', text: 'Welcome' }, ...overrides };
}

function pack(primitives: unknown[], overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { schemaVersion: 1, id: 'test.git-basics', primitives, ...overrides };
}

function paths(result: { ok: boolean }): string[] {
  assert.equal(result.ok, false);
  return (result as { ok: false; issues: Array<{ path: string }> }).issues.map((i) => i.path);
}

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function writeFixturePack(primitivesFile: Record<string, unknown>, files: Record<string, string> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-primitive-pack-'));
  dirs.push(dir);
  const root = join(dir, 'pack');
  mkdirSync(join(root, 'body'), { recursive: true });
  writeFileSync(join(root, 'primitives.json'), JSON.stringify(primitivesFile, null, 2));
  writeFileSync(join(root, 'body', 'intro.md'), '# Intro\n');
  for (const [rel, content] of Object.entries(files)) {
    const target = join(root, ...rel.split('/'));
    mkdirSync(join(target, '..'), { recursive: true });
    writeFileSync(target, content);
  }
  return root;
}

function loaded(outcome: LoadPrimitiveOutcome): Extract<LoadPrimitiveOutcome, { status: 'loaded' }> {
  assert.equal(outcome.status, 'loaded', outcome.status === 'refused' ? outcome.detail : '');
  return outcome as Extract<LoadPrimitiveOutcome, { status: 'loaded' }>;
}

function refused(outcome: LoadPrimitiveOutcome): Extract<LoadPrimitiveOutcome, { status: 'refused' }> {
  assert.equal(outcome.status, 'refused', 'expected refusal');
  if (outcome.status !== 'refused') throw new Error('unreachable');
  return outcome;
}

test('closed kind set matches brief §7 exactly (17 kinds)', () => {
  assert.deepEqual([...LEARNING_PRIMITIVE_KINDS], [
    'story', 'content-block', 'question', 'challenge', 'lab', 'checkpoint',
    'artefact-ref', 'validator-ref', 'event', 'persona', 'hint-set',
    'rubric-ref', 'dependency', 'playground', 'action-ref', 'reflection', 'translation',
  ]);
});

test('valid pack validates: stable ids, references and bodies kept verbatim', () => {
  const result = validatePrimitives(pack([
    prim({ id: 'git-basics.intro' }),
    prim({ id: 'git-basics.q1', kind: 'question', requires: ['git-basics.intro'], body: { responseType: 'prediction', prompt: '?', validatorRef: 'git-basics.check1' } }),
    prim({ id: 'git-basics.check1', kind: 'validator-ref', body: { ref: 'tests-pass' } }),
    prim({ id: 'git-basics.next', kind: 'checkpoint', prereq: ['git-basics.q1'], body: { title: 'Done' } }),
  ]));
  assert.equal(result.ok, true, JSON.stringify(result));
  if (!result.ok) return;
  assert.equal(result.pack.id, 'test.git-basics');
  assert.deepEqual(result.pack.primitives.map((p) => p.id), ['git-basics.intro', 'git-basics.q1', 'git-basics.check1', 'git-basics.next']);
  assert.deepEqual(result.pack.primitives[1]?.requires, ['git-basics.intro']);
  assert.deepEqual(result.pack.primitives[1]?.prereq, []);
  assert.deepEqual(result.pack.primitives[3]?.prereq, ['git-basics.q1']);
  assert.equal(result.pack.primitives[1]?.kind, 'question');
});

test('every closed kind validates through the same loader (shared vocabulary)', () => {
  const primitives = LEARNING_PRIMITIVE_KINDS.map((kind, i) => {
    const body: Record<string, unknown> = { title: String(kind) };
    if (kind === 'question') { delete body.title; body.responseType = 'choice'; body.validatorRef = 'vocab.validator'; }
    if (kind === 'validator-ref') body.ref = 'tests-pass';
    if (kind === 'action-ref') body.ref = 'host.run-tests';
    if (kind === 'artefact-ref') body.path = 'body/intro.md';
    if (kind === 'rubric-ref') body.ref = 'rubric.levels';
    if (kind === 'dependency') body.dependsOn = 'vocab.intro';
    if (kind === 'playground') body.component = 'flowchart';
    return { id: `vocab.${i === 0 ? 'intro' : kind === 'validator-ref' ? 'validator' : kind}`, kind, body };
  });
  // Fix ids so refs resolve: intro/story is vocab.intro; validator-ref is vocab.validator.
  const result = validatePrimitives(pack(primitives, { id: 'vocab.pack' }));
  assert.equal(result.ok, true, JSON.stringify(result));
});

test('unknown kind is refused at its field path, nothing partially loads', () => {
  const result = validatePrimitives(pack([prim({ kind: 'hologram' })]));
  assert.ok(paths(result).includes('primitives[0].kind'), JSON.stringify(result));
});

test('unknown reference is refused at the referencing field path (spec scenario)', () => {
  const result = validatePrimitives(pack([
    prim({ id: 'git-basics.challenge', kind: 'challenge', requires: ['git-basics.extra'], body: { title: 'C' } }),
  ]));
  assert.equal(result.ok, false);
  const issues = (result as { ok: false; issues: Array<{ path: string; reason: string }> }).issues;
  assert.ok(issues.some((i) => i.path === 'primitives[0].requires[0]' && i.reason.includes('git-basics.extra')), JSON.stringify(issues));
  const prereq = validatePrimitives(pack([prim({ id: 'a.b', kind: 'challenge', prereq: ['a.missing'], body: { title: 'C' } })]));
  assert.ok(paths(prereq).includes('primitives[0].prereq[0]'), JSON.stringify(prereq));
});

test('cycle refusal: a requires b requires a is refused at the cycle edge', () => {
  const result = validatePrimitives(pack([
    prim({ id: 'cyc.a', kind: 'challenge', requires: ['cyc.b'], body: { title: 'A' } }),
    prim({ id: 'cyc.b', kind: 'challenge', requires: ['cyc.a'], body: { title: 'B' } }),
  ]));
  assert.equal(result.ok, false);
  const issues = (result as { ok: false; issues: Array<{ path: string; reason: string }> }).issues;
  assert.ok(issues.some((i) => i.reason.includes('cycle') && i.path.startsWith('primitives[')), JSON.stringify(issues));
});

test('self-reference is refused as a cycle at its own field path', () => {
  const result = validatePrimitives(pack([prim({ id: 'self.a', kind: 'challenge', requires: ['self.a'], body: { title: 'A' } })]));
  assert.equal(result.ok, false);
  const issues = (result as { ok: false; issues: Array<{ path: string; reason: string }> }).issues;
  assert.ok(issues.some((i) => i.path === 'primitives[0].requires[0]' && /cycle|itself/.test(i.reason)), JSON.stringify(issues));
});

test('graph depth bound shared with R-Q01 (16): a chain past the cap is refused at the edge that exceeds it', () => {
  assert.equal(MAX_PRIMITIVE_GRAPH_DEPTH, 16);
  const primitives: Array<Record<string, unknown>> = [];
  for (let i = 0; i <= MAX_PRIMITIVE_GRAPH_DEPTH + 1; i++) {
    primitives.push({
      id: `chain.n${i}`, kind: 'content-block', body: { title: `N${i}` },
      ...(i > 0 ? { requires: [`chain.n${i - 1}`] } : {}),
    });
  }
  const result = validatePrimitives(pack(primitives));
  assert.equal(result.ok, false);
  const issues = (result as { ok: false; issues: Array<{ path: string; reason: string }> }).issues;
  assert.ok(issues.some((i) => i.reason.includes('depth') || i.reason.includes('exceeds')), JSON.stringify(issues));
});

test('node bound shared with R-Q01 (1024): an oversized graph is refused', () => {
  assert.equal(MAX_PRIMITIVE_GRAPH_NODES, 1024);
  const primitives = Array.from({ length: MAX_PRIMITIVE_GRAPH_NODES + 1 }, (_, i) => ({
    id: `many.n${i}`, kind: 'content-block', body: { title: `N${i}` },
  }));
  const result = validatePrimitives(pack(primitives));
  assert.ok(paths(result).includes('primitives'), JSON.stringify(result).slice(0, 400));
});

test('caller may tighten but never loosen the R-Q01 bounds', () => {
  assert.throws(() => validatePrimitives(pack([prim()]), { limits: { maxDepth: MAX_PRIMITIVE_GRAPH_DEPTH + 1 } }), RangeError);
  assert.throws(() => validatePrimitives(pack([prim()]), { limits: { maxNodes: MAX_PRIMITIVE_GRAPH_NODES + 1 } }), RangeError);
});

test('unstable ids refused: filename-derived, unnamespaced and duplicate ids', () => {
  for (const id of ['intro', 'Intro', 'UPPER.case', 'a..b', '.hidden', 'a.', 'story/intro.md']) {
    const result = validatePrimitives(pack([prim({ id })]));
    assert.ok(paths(result).includes('primitives[0].id'), `${id}: ${JSON.stringify(result)}`);
  }
  const dup = validatePrimitives(pack([prim({ id: 'a.b' }), prim({ id: 'a.b', kind: 'reflection' })]));
  assert.ok(paths(dup).includes('primitives[1].id'), JSON.stringify(dup));
});

test('pack-relative paths: escaping artefact paths refused, in-pack paths kept', () => {
  for (const p of ['../outside.md', '/abs/path.md', 'a/../../b.md', 'a\\b.md', 'C:\\win.md', '']) {
    const result = validatePrimitives(pack([prim({ id: 'a.art', kind: 'artefact-ref', body: { path: p } })]));
    assert.ok(paths(result).includes('primitives[0].body.path'), `${p}: ${JSON.stringify(result)}`);
  }
  const ok = validatePrimitives(pack([prim({ id: 'a.art', kind: 'artefact-ref', body: { path: 'body/intro.md' } })]));
  assert.equal(ok.ok, true, JSON.stringify(ok));
});

test('executable bodies refused: script body fields and playground code', () => {
  const script = validatePrimitives(pack([prim({ id: 'a.play', kind: 'playground', body: { title: 'P', code: 'alert(1)' } })]));
  assert.ok(paths(script).some((p) => p.startsWith('primitives[0].body')), JSON.stringify(script));
  const js = validatePrimitives(pack([prim({ id: 'a.story', kind: 'story', body: { title: 'S', script: '#!/bin/sh\nrm -rf /' } })]));
  assert.ok(paths(js).some((p) => p.startsWith('primitives[0].body')), JSON.stringify(js));
});

test('kind-specific bodies: question response types and refs are closed', () => {
  const badType = validatePrimitives(pack([
    prim({ id: 'a.v', kind: 'validator-ref', body: { ref: 'tests-pass' } }),
    prim({ id: 'a.q', kind: 'question', body: { responseType: 'essay-long', validatorRef: 'a.v' } }),
  ]));
  assert.ok(paths(badType).includes('primitives[1].body.responseType'), JSON.stringify(badType));

  const dangling = validatePrimitives(pack([
    prim({ id: 'a.q', kind: 'question', body: { responseType: 'prediction', validatorRef: 'a.missing' } }),
  ]));
  assert.ok(paths(dangling).some((p) => p.startsWith('primitives[0].body.validatorRef')), JSON.stringify(dangling));

  const badValidator = validatePrimitives(pack([
    prim({ id: 'a.v', kind: 'validator-ref', body: { ref: 'run-anything' } }),
  ]));
  assert.ok(paths(badValidator).includes('primitives[0].body.ref'), JSON.stringify(badValidator));
});

test('unknown top-level and primitive fields are refused (closed schema)', () => {
  const top = validatePrimitives(pack([prim()], { surprise: true }));
  assert.ok(paths(top).includes('surprise'), JSON.stringify(top));
  const inner = validatePrimitives(pack([prim({ hologram: 1 })]));
  assert.ok(paths(inner).includes('primitives[0].hologram'), JSON.stringify(inner));
});

test('folder loader: valid pack on disk loads; escaping path in a body file is refused with field path', () => {
  const root = writeFixturePack(pack([
    prim({ id: 'git-basics.intro' }),
    prim({ id: 'git-basics.art', kind: 'artefact-ref', body: { path: 'body/intro.md' } }),
  ]));
  const outcome = loaded(loadPrimitivePack(root));
  assert.deepEqual(outcome.pack.primitives.map((p: Primitive) => p.id), ['git-basics.intro', 'git-basics.art']);

  const bad = writeFixturePack(pack([
    prim({ id: 'git-basics.art', kind: 'artefact-ref', body: { path: '../outside.md' } }),
  ]));
  const refusedOutcome = refused(loadPrimitivePack(bad));
  assert.equal(refusedOutcome.reason, 'invalid-pack');
  assert.ok(refusedOutcome.detail.includes('primitives[0].body.path'), refusedOutcome.detail);
});

test('folder loader refuses a pack missing its primitives file and writes nothing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-primitive-pack-'));
  dirs.push(dir);
  const root = join(dir, 'pack');
  mkdirSync(root, { recursive: true });
  const outcome = refused(loadPrimitivePack(root));
  assert.equal(outcome.status, 'refused');
});

test('AC-22: prediction recorded before the fixture runs, both in the attempt evidence', async () => {
  const calls: string[] = [];
  const stub: StubValidator = {
    run(input) {
      calls.push(`validate:${input.validatorRef}:${input.prediction}`);
      return { passed: true, detail: 'fixture ok' };
    },
  };
  const validated = validatePrimitives(pack([
    prim({ id: 'a.check', kind: 'validator-ref', body: { ref: 'tests-pass' } }),
    prim({ id: 'a.pred', kind: 'question', body: { responseType: 'prediction', prompt: 'What happens?', validatorRef: 'a.check' } }),
  ]));
  assert.equal(validated.ok, true, JSON.stringify(validated));
  if (!validated.ok) return;
  const recorded = recordPrediction(validated.pack, { primitiveId: 'a.pred', prediction: 'the test fails', validator: stub });
  assert.deepEqual(calls, ['validate:a.check:the test fails']);
  assert.equal(recorded.prediction, 'the test fails');
  assert.equal(recorded.validatorRef, 'a.check');
  assert.equal(recorded.result.passed, true);
  assert.equal(recorded.result.detail, 'fixture ok');
  assert.ok(recorded.evidence.includes('prediction:a.pred=the test fails'));
  assert.ok(recorded.evidence.includes('validator:a.check=passed'));
});

test('AC-22: a non-prediction question cannot record a prediction; unknown primitive refused', () => {
  const anything: StubValidator = { run: () => ({ passed: true, detail: 'x' }) };
  const validated = validatePrimitives(pack([
    prim({ id: 'a.check', kind: 'validator-ref', body: { ref: 'tests-pass' } }),
    prim({ id: 'a.choice', kind: 'question', body: { responseType: 'choice', validatorRef: 'a.check' } }),
  ]));
  assert.equal(validated.ok, true);
  if (!validated.ok) return;
  assert.throws(() => recordPrediction(validated.pack, { primitiveId: 'a.choice', prediction: 'x', validator: anything }), /prediction/);
  assert.throws(() => recordPrediction(validated.pack, { primitiveId: 'a.missing', prediction: 'x', validator: anything }), /a\.missing/);
});
