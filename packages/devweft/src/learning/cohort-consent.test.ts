// Cohort evidence consent + educator assistance/viva (learning-collaboration-
// and-educator tasks 5.1+5.2, DW-026/DW-023/DW-021; EDU-16; AC-37; AC-29 base;
// ADR-013/017/021/026/035; design D7): per-learner consent records
// (scope/granted-denied/timestamp) gate the settled R-P06 local selected
// redacted export; educator assistance defaults are recorded activity
// policies over settled levels; viva reuses explain-back with scripted
// fallback and zero provider calls when nothing is eligible.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import type { Candidate, ModelEntry } from '../models/index.ts';
import {
  createCohortConsent,
  createJsonFileCohortStore,
  createMemoryCohortStore,
} from './cohort-consent.ts';
import { createCountingGenerateFake } from './mentor-wiring.ts';
import { createPortfolioExporter } from './portfolio-export.ts';

const FIXED_NOW = 1_700_000_000_000;
let tick = 0;
function clock(): number {
  tick += 1;
  return FIXED_NOW + tick;
}

function tempDir(t: { after(fn: () => void): void }): string {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-cohort-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const freeEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const paidEntry: ModelEntry = { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } };

function candidate(entry: ModelEntry, over: Partial<Candidate> = {}): Candidate {
  return {
    provider: 'acme',
    model: 'free-1',
    entry,
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { signedIn: true },
    ...over,
  };
}
const FREE = candidate(freeEntry);
const PAID = candidate(paidEntry, { model: 'paid-1' });

const eligibility = {
  role: 'worker' as const,
  minContext: 32000,
  now: FIXED_NOW,
  policy: { spend: 'free-only' as const, approvedUnknown: new Set<string>() },
  project: { trainingConsent: false },
};

function setup(store = createMemoryCohortStore()) {
  return { store, cohort: createCohortConsent({ store, now: clock }) };
}

describe('per-learner consent records gate export (task 5.1)', () => {
  test('records scope, granted/denied and timestamp; survives restart', (t) => {
    const dir = tempDir(t);
    const path = join(dir, 'consent-store.json');
    const first = createCohortConsent({ store: createJsonFileCohortStore(path), now: clock });
    const recorded = first.recordConsent({
      learnerId: 'learner-ada',
      scope: ['artefact-1', 'artefact-2'],
      decision: 'granted',
    });
    assert.equal(recorded.status, 'ok');
    if (recorded.status !== 'ok') return;
    assert.equal(recorded.value.decision, 'granted');
    assert.equal(typeof recorded.value.timestamp, 'number');
    assert.deepEqual([...recorded.value.scope], ['artefact-1', 'artefact-2']);

    const second = createCohortConsent({ store: createJsonFileCohortStore(path), now: clock });
    assert.deepEqual(second.currentConsent('learner-ada'), recorded.value, 'consent record survives restart with scope intact');
  });

  test('denied consent exports nothing for that learner (AC-37) — no file written', (t) => {
    const dir = tempDir(t);
    const { cohort } = setup();
    assert.equal(cohort.recordConsent({ learnerId: 'learner-ada', scope: ['artefact-1'], decision: 'denied' }).status, 'ok');
    const exporter = createPortfolioExporter();
    const outcome = cohort.exportCohortEvidence({
      folder: dir,
      learnerId: 'learner-ada',
      items: [{ id: 'artefact-1', content: 'my work' }],
      exporter,
    });
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.equal(outcome.reason, 'consent-denied');
    assert.match(outcome.detail, /denied/);
    assert.deepEqual(readdirSync(dir), [], 'denial writes no file for that learner');
  });

  test('absent consent blocks sharing, naming the missing consent', (t) => {
    const dir = tempDir(t);
    const { cohort } = setup();
    const exporter = createPortfolioExporter();
    const outcome = cohort.exportCohortEvidence({
      folder: dir,
      learnerId: 'learner-ada',
      items: [{ id: 'artefact-1', content: 'my work' }],
      exporter,
    });
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.equal(outcome.reason, 'consent-absent');
    assert.match(outcome.detail, /consent/);
    assert.deepEqual(readdirSync(dir), []);
  });

  test('consented export stays local and redacted: only the two selected artefacts, no network shape', (t) => {
    const dir = tempDir(t);
    const { cohort } = setup();
    assert.equal(cohort.recordConsent({ learnerId: 'learner-ada', scope: ['notes/a.md', 'notes/b.md'], decision: 'granted' }).status, 'ok');
    const exporter = createPortfolioExporter();
    const outcome = cohort.exportCohortEvidence({
      folder: dir,
      learnerId: 'learner-ada',
      items: [
        { id: 'notes/a.md', content: 'alpha work' },
        { id: 'notes/b.md', content: 'beta work' },
      ],
      exporter,
    });
    assert.equal(outcome.status, 'ok');
    assert.ok(existsSync(join(dir, 'manifest.json')));
    assert.ok(existsSync(join(dir, 'portfolio.md')));
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as { included: { id: string }[] };
    assert.deepEqual(manifest.included.map((i) => i.id), ['notes/a.md', 'notes/b.md']);
  });

  test('export of an artefact outside the granted scope is refused naming scope', (t) => {
    const dir = tempDir(t);
    const { cohort } = setup();
    assert.equal(cohort.recordConsent({ learnerId: 'learner-ada', scope: ['artefact-1'], decision: 'granted' }).status, 'ok');
    const exporter = createPortfolioExporter();
    const outcome = cohort.exportCohortEvidence({
      folder: dir,
      learnerId: 'learner-ada',
      items: [{ id: 'artefact-2', content: 'not consented' }],
      exporter,
    });
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.equal(outcome.reason, 'outside-consent-scope');
    assert.match(outcome.detail, /artefact-2/);
    assert.deepEqual(readdirSync(dir), []);
  });

  test('revocation stops future exports; a later grant re-enables within its scope', (t) => {
    const dir = tempDir(t);
    const { cohort } = setup();
    const exporter = createPortfolioExporter();
    const items = [{ id: 'artefact-1', content: 'work' }];
    assert.equal(cohort.recordConsent({ learnerId: 'learner-ada', scope: ['artefact-1'], decision: 'granted' }).status, 'ok');
    assert.equal(cohort.exportCohortEvidence({ folder: join(dir, 'both/1'), learnerId: 'learner-ada', items, exporter }).status, 'ok');
    assert.equal(cohort.recordConsent({ learnerId: 'learner-ada', scope: ['artefact-1'], decision: 'denied' }).status, 'ok');
    const blocked = cohort.exportCohortEvidence({ folder: join(dir, 'both/2'), learnerId: 'learner-ada', items, exporter });
    assert.equal(blocked.status, 'refused');
    assert.equal(cohort.recordConsent({ learnerId: 'learner-ada', scope: ['artefact-1', 'artefact-3'], decision: 'granted' }).status, 'ok');
    assert.equal(cohort.exportCohortEvidence({ folder: join(dir, 'both/3'), learnerId: 'learner-ada', items, exporter }).status, 'ok');
    // Narrowed scope excludes artefact-1 now.
    assert.equal(cohort.recordConsent({ learnerId: 'learner-ada', scope: ['artefact-3'], decision: 'granted' }).status, 'ok');
    const narrowed = cohort.exportCohortEvidence({ folder: join(dir, 'both/4'), learnerId: 'learner-ada', items, exporter });
    assert.equal(narrowed.status, 'refused');
  });

  test('a later denial records its scope (denial is visible, scope intact)', () => {
    const { cohort } = setup();
    assert.equal(cohort.recordConsent({ learnerId: 'learner-ada', scope: ['artefact-1'], decision: 'granted' }).status, 'ok');
    const denied = cohort.recordConsent({ learnerId: 'learner-ada', scope: ['artefact-1', 'artefact-2'], decision: 'denied' });
    assert.equal(denied.status, 'ok');
    if (denied.status !== 'ok') return;
    assert.equal(denied.value.decision, 'denied');
    assert.deepEqual([...denied.value.scope], ['artefact-1', 'artefact-2']);
    assert.equal(cohort.currentConsent('learner-ada')?.decision, 'denied');
  });

  test('cohort summary derives only from consented grants (local counts, no per-learner leak)', () => {
    const { cohort } = setup();
    cohort.recordConsent({ learnerId: 'learner-ada', scope: ['artefact-1'], decision: 'granted' });
    cohort.recordConsent({ learnerId: 'learner-bob', scope: ['artefact-9'], decision: 'denied' });
    cohort.recordConsent({ learnerId: 'learner-cid', scope: [], decision: 'granted' });
    const summary = cohort.cohortSummary(['learner-ada', 'learner-bob', 'learner-cid', 'learner-dee']);
    assert.equal(summary.granted, 2);
    assert.equal(summary.denied, 1);
    assert.equal(summary.absent, 1);
    assert.deepEqual(summary.consentedLearners, ['learner-ada', 'learner-cid']);
  });

  test('consent record validation: empty learner or malformed scope refused', () => {
    const { cohort } = setup();
    assert.equal(cohort.recordConsent({ learnerId: '  ', scope: ['x'], decision: 'granted' }).status, 'refused');
    assert.equal(cohort.recordConsent({ learnerId: 'learner-ada', scope: ['../x'], decision: 'granted' }).status, 'refused');
  });
});

describe('educator assistance defaults + viva (task 5.2)', () => {
  test('assignment default practice-with-hints is recorded as an activity policy; fences unchanged', () => {
    const { cohort } = setup();
    const outcome = cohort.setEducatorAssistanceDefault({
      activityId: 'assignment-1',
      level: 'practice-with-hints',
      setBy: 'educator-1',
    });
    assert.equal(outcome.status, 'ok');
    if (outcome.status !== 'ok') return;
    assert.equal(outcome.value.level, 'practice-with-hints');
    assert.equal(outcome.value.activityId, 'assignment-1');
    // The recorded policy carries no sandbox/spend/permission field to widen by.
    const keys = Object.keys(outcome.value);
    for (const banned of ['sandbox', 'sandboxLevel', 'spend', 'spendPolicy', 'permission', 'permissions', 'eligible', 'eligibility']) {
      assert.ok(!keys.includes(banned), `activity policy must not carry ${banned}`);
    }
    // And the settled policy for the level governs guidance only.
    assert.equal(cohort.currentAssistanceDefault('assignment-1')?.level, 'practice-with-hints');
    assert.equal(cohort.currentAssistanceDefault('assignment-1')?.setBy, 'educator-1');
  });

  test('educator default changes are recorded data over settled levels; unknown level refused', () => {
    const { cohort } = setup();
    const bad = cohort.setEducatorAssistanceDefault({
      activityId: 'assignment-1',
      level: 'ultra-helpful' as never,
      setBy: 'educator-1',
    });
    assert.equal(bad.status, 'refused');
    if (bad.status === 'refused') assert.equal(bad.reason, 'invalid-input');
  });

  test('viva without an eligible model: scripted fallback, learner text unchanged, zero provider calls', async () => {
    const fake = createCountingGenerateFake();
    const { cohort } = setup();
    const outcome = await cohort.prepareViva({
      vivaId: 'viva-1',
      learnerId: 'learner-ada',
      learnerText: '  I structured the essay around the delayed cause.\n',
      candidates: [PAID],
      eligibility,
      generate: fake.generate,
    });
    assert.equal(outcome.status, 'ok');
    if (outcome.status !== 'ok') return;
    assert.equal(outcome.value.mode, 'scripted-fallback');
    assert.equal(outcome.value.learnerText, '  I structured the essay around the delayed cause.\n');
    assert.equal(outcome.value.comment.status, 'skipped');
    assert.equal(outcome.value.comment.reason, 'no-eligible-model');
    assert.equal(fake.calls.length, 0, 'no provider call when nothing is eligible');
    assert.ok(outcome.value.scriptedPrompts.length > 0, 'scripted prompts are shown');
    assert.match(outcome.value.scriptedPrompts.join('\n'), /scripted/i);
  });

  test('viva with an eligible model: comment is eligible-only and labelled generated; learner text untouched', async () => {
    const fake = createCountingGenerateFake({ reply: 'Clear thesis; add evidence for the second claim.' });
    const { cohort } = setup();
    const outcome = await cohort.prepareViva({
      vivaId: 'viva-2',
      learnerId: 'learner-ada',
      learnerText: 'My thesis is X.',
      candidates: [PAID, FREE],
      eligibility,
      generate: fake.generate,
    });
    assert.equal(outcome.status, 'ok');
    if (outcome.status !== 'ok') return;
    assert.equal(outcome.value.mode, 'model-commented');
    assert.equal(outcome.value.comment.status, 'commented');
    if (outcome.value.comment.status === 'commented') {
      assert.equal(outcome.value.comment.label, 'generated');
      assert.equal(outcome.value.comment.proposalOnly, true);
    }
    assert.equal(outcome.value.learnerText, 'My thesis is X.');
    assert.equal(fake.calls.length, 1, 'exactly one eligible call, never a paid retry');
    assert.equal(fake.calls[0]?.model, 'free-1');
  });

  test('viva empty text refused before any model call', async () => {
    const fake = createCountingGenerateFake();
    const { cohort } = setup();
    const outcome = await cohort.prepareViva({
      vivaId: 'viva-3',
      learnerId: 'learner-ada',
      learnerText: '   ',
      candidates: [FREE],
      eligibility,
      generate: fake.generate,
    });
    assert.equal(outcome.status, 'refused');
    assert.equal(fake.calls.length, 0);
  });

  test('viva record survives restart with learner text and mode intact', async (t) => {
    const dir = tempDir(t);
    const path = join(dir, 'cohort-store.json');
    const fake = createCountingGenerateFake();
    const first = createCohortConsent({ store: createJsonFileCohortStore(path), now: clock });
    const outcome = await first.prepareViva({
      vivaId: 'viva-9',
      learnerId: 'learner-ada',
      learnerText: 'Because the bridge failed, traffic diverted.',
      candidates: [PAID],
      eligibility,
      generate: fake.generate,
    });
    assert.equal(outcome.status, 'ok');
    const second = createCohortConsent({ store: createJsonFileCohortStore(path), now: clock });
    assert.equal(second.getViva('viva-9')?.mode, 'scripted-fallback');
    assert.equal(second.getViva('viva-9')?.learnerText, 'Because the bridge failed, traffic diverted.');
  });
});
