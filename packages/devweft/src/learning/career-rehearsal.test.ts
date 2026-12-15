// Career rehearsal (learning-career-and-specialist tasks 5.1+5.2, DW-026/
// DW-022/DW-021/DW-023; EDU-26, EDU-04; ADR-026/021; design D5): question
// banks, take-home exercises, code-review/debugging drills, viva prompts
// and role-based feedback seeded ONLY from the learner's recorded
// artefacts, with eligible-only model steps and a labelled scripted
// fallback. No-evidence drills record no performance claim; completion and
// export derive ONLY from recorded evidence, and an unbacked employer,
// credential or outcome claim refuses naming the missing evidence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import type { Candidate, EligibilityContext, ModelEntry } from '../models/index.ts';
import { createCountingProviderFake } from './model-choice.ts';
import { createLearningInstances } from './instances.ts';
import { createCareerRehearsal } from './career-rehearsal.ts';
import type { CareerRehearsalOutcome } from './career-rehearsal.ts';
import { SIMULATED_EXPERIENCE_LABEL } from './virtual-company.ts';

const NOW = Date.parse('2026-12-08T12:00:00Z');

function tmpDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

function okValue<T>(outcome: CareerRehearsalOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

function refusedReason<T>(outcome: CareerRehearsalOutcome<T>): string {
  if (outcome.status !== 'refused') assert.fail('expected refused');
  return (outcome as { reason: string }).reason;
}

const freeToolEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const paidToolEntry: ModelEntry = { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } };

function candidate(over: Partial<Candidate> & { provider: string; model: string; entry: ModelEntry }): Candidate {
  return {
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { signedIn: true },
    ...over,
  };
}

function freeOnlyCtx(over: Partial<EligibilityContext> = {}): EligibilityContext {
  return {
    role: 'worker',
    minContext: 32000,
    now: NOW,
    policy: { spend: 'free-only', approvedUnknown: new Set() },
    project: { trainingConsent: false },
    ...over,
  };
}

const freeCand = () => candidate({ provider: 'acme', model: 'tool-1', entry: freeToolEntry });
const paidCand = () => candidate({ provider: 'acme', model: 'paid-1', entry: paidToolEntry });

/** One instance with verified + unverified recorded evidence. */
function setup() {
  const dir = tmpDir('devweft-career-rehearsal-');
  const store: Store = openStore(join(dir, 'devweft.db'));
  const instances = createLearningInstances(store);
  const created = instances.createInstance({
    instanceId: 'inst-1',
    packId: 'project-pack',
    packVersion: '1.2.0',
    packDigest: 'sha256:pack1',
    lockRef: 'lock-1',
    locale: 'en',
    goals: ['portfolio-project'],
    assistanceMode: 'practice-with-hints',
    projectRef: 'proj-1',
    branchRef: 'learner/project',
    rubricVersion: 'rubric-3',
    requiredPrimitives: [
      { id: 'build', kind: 'challenge', required: true },
      { id: 'tests', kind: 'checkpoint', required: true, checkpoint: true },
      { id: 'notes', kind: 'artefact-ref', required: true },
    ],
  });
  if (created.status !== 'ok') assert.fail(`setup failed: ${created.detail}`);
  // 'build' verified with recorded evidence; 'tests' + 'notes' unverified.
  const verified = instances.recordPrimitiveVerification({
    instanceId: 'inst-1', primitiveId: 'build', verified: true,
    evidenceRefs: ['artefact:build-log'], detail: 'build recorded',
  });
  if (verified.status !== 'ok') assert.fail(`setup failed: ${verified.detail}`);
  const provider = createCountingProviderFake({ reply: 'feedback from the eligible model' });
  const rehearsal = createCareerRehearsal({ instances, generate: provider.generate, now: () => NOW });
  const cleanup = () => {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  };
  return { rehearsal, provider, instances, cleanup };
}

const QUESTION_BANK = [
  { promptId: 'q-build', kind: 'viva' as const, text: 'Walk me through the build you recorded.', citesPrimitiveId: 'build' },
  { promptId: 'q-tests', kind: 'debug-drill' as const, text: 'Your tests are unverified — what would you check first?', citesPrimitiveId: 'tests' },
  { promptId: 'q-generic', kind: 'question-bank' as const, text: 'What is a foreign key?', citesPrimitiveId: null as string | null },
];

test('scenario: drill is built from recorded evidence — prompts cite recorded artefacts only', () => {
  const { rehearsal, cleanup } = setup();
  try {
    const pack = okValue(rehearsal.buildRehearsalPack({
      instanceId: 'inst-1',
      questionBank: QUESTION_BANK,
      candidates: [freeCand()],
      eligibility: freeOnlyCtx(),
    }));
    // Only the prompt citing verified evidence seeds a drill.
    assert.equal(pack.prompts.length, 1);
    assert.equal(pack.prompts[0]!.promptId, 'q-build');
    assert.deepEqual(pack.prompts[0]!.evidenceRefs, ['artefact:build-log']);
    assert.equal(pack.prompts[0]!.grounded, true);
    // Ungrounded prompts are listed as excluded, naming why — never seeded.
    assert.deepEqual(
      pack.excluded.map((e) => [e.promptId, e.reason]),
      [['q-tests', 'no-verified-evidence'], ['q-generic', 'no-recorded-evidence']],
    );
  } finally {
    cleanup();
  }
});

test('scenario: no evidence, no rehearsal claim — empty drill states it and records nothing', () => {
  const { rehearsal, provider, cleanup } = setup();
  try {
    const pack = okValue(rehearsal.buildRehearsalPack({
      instanceId: 'inst-1',
      questionBank: [
        { promptId: 'q-tests', kind: 'viva', text: 'Describe your tests.', citesPrimitiveId: 'tests' },
      ],
      candidates: [freeCand()],
      eligibility: freeOnlyCtx(),
    }));
    assert.equal(pack.prompts.length, 0);
    assert.equal(pack.hasEvidence, false);
    assert.equal(pack.performanceClaim, null);
    assert.match(pack.note, /[Nn]o project evidence/);
    assert.equal(provider.calls.length, 0, 'no model step ran for an unevidenced drill');

    // A request for a project viva whose prompts cite nothing verified
    // (`requireEvidence`) refuses without any performance record.
    const refused = rehearsal.buildRehearsalPack({
      instanceId: 'inst-1',
      questionBank: [
        { promptId: 'q-tests', kind: 'viva', text: 'Describe your tests.', citesPrimitiveId: 'tests' },
        { promptId: 'q-generic', kind: 'question-bank', text: 'What is a foreign key?', citesPrimitiveId: null },
      ],
      candidates: [freeCand()],
      eligibility: freeOnlyCtx(),
      requireEvidence: true,
    });
    assert.equal(refusedReason(refused), 'no-evidence');
  } finally {
    cleanup();
  }
});

test('scenario: no eligible model — scripted fallback labelled, zero provider calls, learner text unchanged', async () => {
  const { rehearsal, provider, cleanup } = setup();
  try {
    const answer = 'I built the export flow in `export.ts` and logged the decision.';
    const outcome = await rehearsal.requestFeedback({
      instanceId: 'inst-1',
      promptId: 'q-build',
      learnerText: answer,
      candidates: [paidCand()],
      eligibility: freeOnlyCtx(),
      assistance: 'practice-with-hints',
    });
    assert.equal(outcome.status, 'scripted');
    assert.equal(provider.calls.length, 0, 'no provider call is made when nothing is eligible');
    if (outcome.status !== 'scripted') return;
    assert.match(outcome.label, /scripted/);
    assert.equal(outcome.learnerText, answer, 'the learner text is kept unchanged');
  } finally {
    cleanup();
  }
});

test('eligible model feedback is labelled generated with provider/model; ineligible never calls', async () => {
  const { rehearsal, provider, cleanup } = setup();
  try {
    const outcome = await rehearsal.requestFeedback({
      instanceId: 'inst-1',
      promptId: 'q-build',
      learnerText: 'My answer.',
      candidates: [freeCand()],
      eligibility: freeOnlyCtx(),
      assistance: 'practice-with-hints',
    });
    assert.equal(outcome.status, 'generated');
    assert.equal(provider.calls.length, 1);
    assert.equal(provider.calls[0]!.model, 'tool-1');
    if (outcome.status !== 'generated') return;
    assert.equal(outcome.label, 'generated');
    assert.equal(outcome.model, 'acme/tool-1');
    assert.match(outcome.text, /feedback from the eligible model/);
  } finally {
    cleanup();
  }
});

test('independent assistance makes zero provider calls even with an eligible model', async () => {
  const { rehearsal, provider, cleanup } = setup();
  try {
    const outcome = await rehearsal.requestFeedback({
      instanceId: 'inst-1',
      promptId: 'q-build',
      learnerText: 'Independent answer.',
      candidates: [freeCand()],
      eligibility: freeOnlyCtx(),
      assistance: 'independent',
    });
    assert.equal(outcome.status, 'scripted');
    assert.equal(provider.calls.length, 0, 'independent attempts make zero provider calls');
  } finally {
    cleanup();
  }
});

test('scenario: fabricated credential request is refused naming the missing evidence', () => {
  const { rehearsal, cleanup } = setup();
  try {
    const outcome = rehearsal.exportCareerSummary({
      instanceId: 'inst-1',
      statements: [
        { text: 'Built and tested the export flow locally', evidencePrimitiveId: 'build' },
        { text: 'Senior engineer at Acme Corp', employer: 'Acme Corp' },
        { text: 'Certified Professional Engineer', credential: 'CPE' },
        { text: 'Guaranteed interview within a month', outcomeGuarantee: true },
      ],
    });
    assert.equal(refusedReason(outcome), 'fabricated-claim');
    if (outcome.status !== 'refused') return;
    assert.match(outcome.detail, /Acme Corp/);
    assert.match(outcome.detail, /missing evidence/);
  } finally {
    cleanup();
  }
});

test('unbacked employer/credential statements refuse even without an explicit tag', () => {
  const { rehearsal, cleanup } = setup();
  try {
    const outcome = rehearsal.exportCareerSummary({
      instanceId: 'inst-1',
      statements: [{ text: 'Employed as a senior developer', employerKind: 'employment' }],
    });
    assert.equal(refusedReason(outcome), 'fabricated-claim');
  } finally {
    cleanup();
  }
});

test('evidence-backed export cites recorded evidence and labels simulated experience', () => {
  const { rehearsal, cleanup } = setup();
  try {
    const summary = okValue(rehearsal.exportCareerSummary({
      instanceId: 'inst-1',
      statements: [
        { text: 'Built the export flow and recorded the build', evidencePrimitiveId: 'build' },
      ],
      assistance: 'practice-with-hints',
    }));
    assert.equal(summary.statements.length, 1);
    assert.deepEqual(summary.statements[0]!.evidenceRefs, ['artefact:build-log']);
    assert.equal(summary.statements[0]!.assistance, 'practice-with-hints');
    assert.equal(summary.label, SIMULATED_EXPERIENCE_LABEL);
    assert.equal(summary.guarantees, false);
  } finally {
    cleanup();
  }
});

test('a statement citing unverified or unknown evidence refuses naming it', () => {
  const { rehearsal, cleanup } = setup();
  try {
    const unverified = rehearsal.exportCareerSummary({
      instanceId: 'inst-1',
      statements: [{ text: 'Wrote the test suite', evidencePrimitiveId: 'tests' }],
    });
    assert.equal(refusedReason(unverified), 'unbacked-claim');
    if (unverified.status !== 'refused') return;
    assert.match(unverified.detail, /"tests"/);
    assert.match(unverified.detail, /no verified recorded evidence/);

    const unknown = rehearsal.exportCareerSummary({
      instanceId: 'inst-1',
      statements: [{ text: 'Shipped a product', evidencePrimitiveId: 'ghost' }],
    });
    assert.equal(refusedReason(unknown), 'unbacked-claim');
  } finally {
    cleanup();
  }
});

test('completion derives only from recorded evidence: progress mirrors the instance derivation', () => {
  const { rehearsal, cleanup } = setup();
  try {
    const completion = okValue(rehearsal.deriveCompletion({ instanceId: 'inst-1' }));
    assert.equal(completion.verifiedRequired, 1);
    assert.equal(completion.totalRequired, 3);
    assert.deepEqual(completion.verifiedPrimitiveIds, ['build']);
    assert.equal(completion.complete, false);
  } finally {
    cleanup();
  }
});

test('unknown instance refuses everywhere, recording nothing', () => {
  const { rehearsal, cleanup } = setup();
  try {
    assert.equal(refusedReason(rehearsal.deriveCompletion({ instanceId: 'nope' })), 'no-instance');
    assert.equal(
      refusedReason(rehearsal.buildRehearsalPack({
        instanceId: 'nope', questionBank: QUESTION_BANK,
        candidates: [freeCand()], eligibility: freeOnlyCtx(),
      })),
      'no-instance',
    );
  } finally {
    cleanup();
  }
});
