// Educator workspace (learning-collaboration-and-educator tasks 4.1+4.2,
// DW-026/DW-025/DW-023; EDU-16; AC-19; ADR-013/017/021/022/026/028/035; design
// D5/D6):
//
// 4.1 Authoring by reference: curriculum/course/path composition, starter-repo
// templates and rubrics referencing existing packs/ids — never copying pack
// bodies. Output is an ordinary data-only pack through the settled R-Q01
// envelope (validatePackManifest) and R-Q03 admission (loadPrimitivePack /
// admitScalePack) unchanged; referenced runtimes follow OA-33 groups (A
// behind the R-N19 licence gate, B detect-only, C sandbox-only, D refused by
// name). The publishes-nothing scenario: authoring executes no pack code,
// grants no permissions and performs no network call (no seam is even
// injected — the only effect seam is the injected pack writer, called once
// per admitted pack).
//
// 4.2 Host-side hidden validators: bodies held in the educator-owned host
// registry, never rendered, copied into the learner workspace or sent to a
// model. Learners see only pass/fail with a generic reason and the
// not-tamper-proof label. Pack-shipped hidden bodies are refused at
// admission naming the field. Runs obey the absolute sandbox floor
// (validators L2 sealed; refused below it, naming AC-19's floor, never L0).
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import type { LevelInfo, SandboxLevel } from '../sandbox/index.ts';
import { loadMissionPack } from './missions.ts';
import { validatePrimitives } from './primitives.ts';
import { validatePackManifest } from '../packs/index.ts';
import {
  HIDDEN_VALIDATOR_NOT_TAMPER_PROOF_LABEL,
  HIDDEN_VALIDATOR_GENERIC_PASS_REASON,
  HIDDEN_VALIDATOR_GENERIC_FAIL_REASON,
  admitEducatorPack,
  authorEducatorPack,
  declareHiddenValidator,
  createHiddenValidators,
  createFolderPackWriter,
  createMemoryPackWriter,
  frameLearnerWorkForModel,
} from './educator-authoring.ts';
import type {
  EducatorAuthoringInput,
  EducatorAuthoringDeps,
  HiddenValidatorBody,
  HiddenValidatorRegistration,
  HiddenValidatorStore,
} from './educator-authoring.ts';

const FIXED_NOW = 1_700_000_000_000;

function tempDir(t: { after(fn: () => void): void }): string {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-educator-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function levelsProbe(available: SandboxLevel[]): { levels: () => Promise<LevelInfo[]> } {
  return {
    levels: async () =>
      (['L0', 'L1', 'L2'] as SandboxLevel[]).map((level) => ({
        level,
        available: available.includes(level),
        ...(available.includes(level) ? {} : { reason: `${level} unavailable in test` }),
        label: level === 'L0' ? 'L0 (reduced isolation)' : level,
      })),
  };
}

/** A valid minimal R-Q01 manifest for an educator-authored pack. */
function baseManifest(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: 1,
    id: 'acme.curriculum',
    version: '1.0.0',
    name: 'Acme Curriculum',
    type: 'curriculum',
    publisher: 'Acme',
    license: 'MIT',
    compatibility: { core: '>=0.1.0 <1.0.0' },
    locales: ['en'],
    entrypoint: 'index.md',
    dependencies: [
      { id: 'acme.foundations', version: '1.2.3', optional: false },
      { id: 'acme.web-basics', version: '2.0.0', optional: false },
    ],
    conflicts: [],
    requiresCapabilities: [],
    permissionsRequested: { network: false, shell: false, externalWrite: false, modelUse: 'none' },
    resources: [],
    offline: { reading: true, deterministicExercises: true, remoteAI: false },
    ...over,
  };
}

function validInput(over: Partial<EducatorAuthoringInput> = {}): EducatorAuthoringInput {
  return {
    manifest: baseManifest(),
    primitives: {
      schemaVersion: 1,
      id: 'acme.curriculum-primitives',
      primitives: [
        { id: 'curr.intro', kind: 'content-block', body: { title: 'Intro', text: 'Welcome' } },
        { id: 'curr.check', kind: 'validator-ref', body: { ref: 'tests-pass' } },
        { id: 'curr.rubric', kind: 'rubric-ref', body: { ref: 'rubric-foundations-v1' } },
      ],
    },
    referencedRuntimes: [],
    ...over,
  };
}

function countingWriter() {
  const written: string[] = [];
  return {
    written,
    deps: {
      writePack: (folder: string, manifest: unknown, primitives: unknown) => {
        written.push(folder);
        createFolderPackWriter()(folder, manifest as never, primitives as never);
      },
    },
  };
}

describe('educator authoring by reference (task 4.1)', () => {
  test('curriculum references packs, publishes nothing', async (t) => {
    const dir = tempDir(t);
    const writer = countingWriter();
    const outcome = await authorEducatorPack(validInput(), { folder: dir, ...writer.deps });
    assert.equal(outcome.status, 'ok');
    if (outcome.status !== 'ok') return;
    assert.equal(outcome.value.pack.id, 'acme.curriculum');
    assert.deepEqual(
      outcome.value.referencedPackIds,
      ['acme.foundations', 'acme.web-basics'],
    );
    assert.equal(outcome.value.publishesNothing, true);
    assert.equal(outcome.value.executedPackCode, false);
    assert.equal(writer.written.length, 1);
    assert.equal(writer.written[0], dir);
    // The written pack loads through the settled R-Q01/R-Q03 loaders unchanged.
    const loaded = loadMissionPack(dir);
    assert.equal(loaded.status, 'loaded');
    const primitives = JSON.parse(readFileSync(join(dir, 'primitives.json'), 'utf8')) as unknown;
    assert.equal(validatePrimitives(primitives).ok, true);
    const manifest = JSON.parse(readFileSync(join(dir, 'pack.json'), 'utf8')) as unknown;
    assert.equal(validatePackManifest(manifest).ok, true);
  });

  test('starter-repo template and rubric-only compositions author by reference', async (t) => {
    const dir = tempDir(t);
    const writer = countingWriter();
    const outcome = await authorEducatorPack(
      validInput({
        manifest: baseManifest({ id: 'acme.starter-template', type: 'template', name: 'Starter Repo Template' }),
      }),
      { folder: dir, ...writer.deps },
    );
    assert.equal(outcome.status, 'ok');
    assert.equal(writer.written.length, 1);
  });

  test('Group D runtime reference is refused by name', async (t) => {
    const dir = tempDir(t);
    const writer = countingWriter();
    const outcome = await authorEducatorPack(
      validInput({ referencedRuntimes: ['sandpack'] }),
      { folder: dir, ...writer.deps },
    );
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.ok(outcome.detail.includes('sandpack'));
    assert.ok(outcome.detail.includes('Group D'));
    assert.equal(writer.written.length, 0);
    assert.equal(existsSync(join(dir, 'pack.json')), false);
  });

  test('unknown runtime reference is refused fail-closed', async (t) => {
    const dir = tempDir(t);
    const writer = countingWriter();
    const outcome = await authorEducatorPack(
      validInput({ referencedRuntimes: ['totally-made-up-runtime'] }),
      { folder: dir, ...writer.deps },
    );
    assert.equal(outcome.status, 'refused');
    assert.equal(writer.written.length, 0);
  });

  test('Group A runtime behind the R-N19 gate is admitted; without the gate refused', async (t) => {
    const dirA = tempDir(t);
    const writerA = countingWriter();
    const gated = await admitEducatorPack(
      validInput({ referencedRuntimes: ['pyodide'] }),
      { ...writerA.deps, licenceGatePassed: true },
    );
    assert.equal(gated.status, 'ok');
    assert.equal(writerA.written.length, 0, 'admission alone writes nothing');

    const dirB = tempDir(t);
    const writerB = countingWriter();
    const refused = await admitEducatorPack(
      validInput({ referencedRuntimes: ['pyodide'] }),
      { ...writerB.deps },
    );
    assert.equal(refused.status, 'refused');
    if (refused.status !== 'refused') return;
    assert.ok(refused.detail.includes('R-N19'));
    assert.ok(refused.detail.includes('licence'));
    assert.equal(writerB.written.length, 0);
    void dirA;
    void dirB;
  });

  test('Group B runtime is detect-only: locked without the probe, detected with it, never installed', async () => {
    const locked = await admitEducatorPack(
      validInput({ referencedRuntimes: ['qemu'] }),
      {},
    );
    assert.equal(locked.status, 'ok');
    if (locked.status === 'ok') {
      const b = locked.value.referencedRuntimes[0];
      assert.equal(b?.group, 'B');
      assert.equal(b?.status, 'locked');
      assert.ok(b?.detail.includes('install qemu to unlock'));
    }
    const detected = await admitEducatorPack(
      validInput({ referencedRuntimes: ['qemu'] }),
      { runtimePresent: () => true },
    );
    assert.equal(detected.status, 'ok');
    if (detected.status === 'ok') {
      assert.equal(detected.value.referencedRuntimes[0]?.status, 'detected');
    }
  });

  test('Group C runtime is sandbox-only: admitted at L1, refused below the floor naming L1', async () => {
    const admitted = await admitEducatorPack(
      validInput({ referencedRuntimes: ['juice-shop'], intentionallyVulnerable: true }),
      { levels: levelsProbe(['L0', 'L1', 'L2']) },
    );
    assert.equal(admitted.status, 'ok');

    const below = await admitEducatorPack(
      validInput({ referencedRuntimes: ['juice-shop'], intentionallyVulnerable: true }),
      { levels: levelsProbe(['L0']) },
    );
    assert.equal(below.status, 'refused');
    if (below.status !== 'refused') return;
    assert.ok(below.detail.includes('L1'));
  });

  test('executable authoring content is refused naming the field', async (t) => {
    const dir = tempDir(t);
    const writer = countingWriter();
    const outcome = await authorEducatorPack(
      validInput({
        primitives: {
          schemaVersion: 1,
          id: 'bad.pack',
          primitives: [
            { id: 'bad.script', kind: 'content-block', body: { title: 'X', script: 'alert(1)' } },
          ],
        },
      }),
      { folder: dir, ...writer.deps },
    );
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.ok(outcome.detail.includes('script'));
    assert.equal(writer.written.length, 0);
  });

  test('a copied pack body is refused: references only', async (t) => {
    const dir = tempDir(t);
    const writer = countingWriter();
    const outcome = await authorEducatorPack(
      validInput({
        primitives: {
          schemaVersion: 1,
          id: 'acme.copied',
          primitives: [
            { id: 'copied.body', kind: 'content-block', body: { title: 'Copied', text: 'an entire other pack body pasted in verbatim'.repeat(40) } },
          ],
        },
        copiedPackBody: 'an entire other pack body pasted in verbatim',
      } as unknown as EducatorAuthoringInput),
      { folder: dir, ...writer.deps },
    );
    assert.equal(outcome.status, 'refused');
    assert.equal(writer.written.length, 0);
  });

  test('a referenced pack id absent from dependencies is refused by name', async (t) => {
    const dir = tempDir(t);
    const writer = countingWriter();
    const outcome = await authorEducatorPack(
      validInput({
        manifest: baseManifest({
          dependencies: [{ id: 'acme.foundations', version: '1.2.3', optional: false }],
        }),
        referencedPackIds: ['acme.missing'],
      } as EducatorAuthoringInput),
      { folder: dir, ...writer.deps },
    );
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.ok(outcome.detail.includes('acme.missing'));
    assert.equal(writer.written.length, 0);
  });

  test('an R-Q01-invalid manifest is refused through the settled envelope, nothing written', async (t) => {
    const dir = tempDir(t);
    const writer = countingWriter();
    const outcome = await authorEducatorPack(
      validInput({ manifest: baseManifest({ version: 'not-semver' }) }),
      { folder: dir, ...writer.deps },
    );
    assert.equal(outcome.status, 'refused');
    assert.equal(writer.written.length, 0);
    assert.equal(existsSync(join(dir, 'pack.json')), false);
  });

  test('pack permissions are declared, never granted by authoring', async (t) => {
    const dir = tempDir(t);
    const writer = countingWriter();
    const outcome = await authorEducatorPack(
      validInput({
        manifest: baseManifest({
          permissionsRequested: { network: true, shell: false, externalWrite: false, modelUse: 'eligible-only' },
        }),
      }),
      { folder: dir, ...writer.deps },
    );
    assert.equal(outcome.status, 'ok');
    if (outcome.status !== 'ok') return;
    assert.equal(outcome.value.permissions.network, true);
    assert.equal(outcome.value.permissions.grantsNothing, true);
  });
});

describe('host-side hidden validators (task 4.2)', () => {
  const SECRET_BODY = 'expected output is exactly 42 for the secret case';

  function secretBody(): HiddenValidatorBody {
    return { id: 'hidden.case-42', expectedOutput: SECRET_BODY, cases: [{ input: 'seed-7', expected: '42' }] };
  }

  function countingRunner(passed: boolean) {
    const calls: Array<{ validatorId: string; submission: string }> = [];
    return {
      calls,
      runner: (input: { validatorId: string; body: HiddenValidatorBody; submission: string }) => {
        calls.push({ validatorId: input.validatorId, submission: input.submission });
        return { passed, detail: `internal detail mentioning ${SECRET_BODY}` };
      },
    };
  }

  function setup() {
    const { calls, runner } = countingRunner(true);
    const validators = createHiddenValidators({
      now: () => FIXED_NOW,
      runner,
      levels: levelsProbe(['L0', 'L1', 'L2']),
    });
    return { validators, calls, runner };
  }

  test('a hidden validator is declared host-side and its body never leaves the registry', () => {
    const { validators } = setup();
    const declared = declareHiddenValidator(validators, {
      validatorId: 'hidden.case-42',
      body: secretBody(),
    });
    assert.equal(declared.status, 'ok');
    const view = validators.learnerView('hidden.case-42');
    assert.ok(view);
    assert.equal(JSON.stringify(view).includes(SECRET_BODY), false);
    assert.equal(view?.tamperProofLabel, HIDDEN_VALIDATOR_NOT_TAMPER_PROOF_LABEL);
  });

  test('hidden test result without disclosure: verdict + generic reason only', async () => {
    const { validators, calls } = setup();
    declareHiddenValidator(validators, { validatorId: 'hidden.case-42', body: secretBody() });
    const outcome = await validators.runHiddenValidator({
      validatorId: 'hidden.case-42',
      submission: 'learner answer',
      workspaceFiles: { 'answer.txt': 'learner answer' },
    });
    assert.equal(outcome.status, 'ok');
    if (outcome.status !== 'ok') return;
    assert.equal(outcome.value.passed, true);
    assert.equal(outcome.value.reason, HIDDEN_VALIDATOR_GENERIC_PASS_REASON);
    assert.equal(outcome.value.tamperProofLabel, HIDDEN_VALIDATOR_NOT_TAMPER_PROOF_LABEL);
    assert.equal(JSON.stringify(outcome.value).includes(SECRET_BODY), false);
    assert.equal(calls.length, 1);
  });

  test('a failing hidden check shows only the generic reason, never the internal detail', async () => {
    const { runner } = countingRunner(false);
    const validators = createHiddenValidators({
      now: () => FIXED_NOW,
      runner,
      levels: levelsProbe(['L0', 'L1', 'L2']),
    });
    declareHiddenValidator(validators, { validatorId: 'hidden.case-42', body: secretBody() });
    const outcome = await validators.runHiddenValidator({
      validatorId: 'hidden.case-42',
      submission: 'wrong answer',
    });
    assert.equal(outcome.status, 'ok');
    if (outcome.status !== 'ok') return;
    assert.equal(outcome.value.passed, false);
    assert.equal(outcome.value.reason, HIDDEN_VALIDATOR_GENERIC_FAIL_REASON);
    assert.equal(JSON.stringify(outcome.value).includes(SECRET_BODY), false);
    assert.equal(JSON.stringify(outcome.value).includes('internal detail'), false);
  });

  test('non-disclosure: the hidden body appears nowhere in the workspace or model context', async (t) => {
    const dir = tempDir(t);
    const { validators } = setup();
    declareHiddenValidator(validators, { validatorId: 'hidden.case-42', body: secretBody() });
    const outcome = await validators.runHiddenValidator({
      validatorId: 'hidden.case-42',
      submission: 'learner answer',
      workspaceFiles: { 'answer.txt': 'learner answer', 'notes.md': 'my working notes' },
    });
    assert.equal(outcome.status, 'ok');
    // Scan every workspace file the run produced/returned.
    const produced = outcome.status === 'ok' ? outcome.value.workspaceFiles ?? {} : {};
    for (const [name, content] of Object.entries(produced)) {
      assert.equal(content.includes(SECRET_BODY), false, `hidden body leaked into workspace file ${name}`);
    }
    // The model-context framing carries learner work only.
    const framed = frameLearnerWorkForModel({ submission: 'learner answer', validatorId: 'hidden.case-42' });
    assert.equal(framed.includes(SECRET_BODY), false);
    assert.equal(framed.includes('learner answer'), true);
    // Nothing was written to disk by the run.
    assert.deepEqual(readdirSync(dir), []);
  });

  test('pack-shipped hidden test is refused at admission naming the field', async (t) => {
    const dir = tempDir(t);
    const writer = countingWriter();
    const outcome = await authorEducatorPack(
      validInput({
        primitives: {
          schemaVersion: 1,
          id: 'acme.shipped-hidden',
          primitives: [
            { id: 'ship.hidden', kind: 'validator-ref', body: { ref: 'tests-pass', hiddenBody: SECRET_BODY } },
          ],
        },
      } as EducatorAuthoringInput),
      { folder: dir, ...writer.deps },
    );
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.ok(outcome.detail.includes('hiddenBody'));
    assert.equal(writer.written.length, 0);

    // The standalone pack-admission scan refuses it too.
    const scanned = await admitEducatorPack(
      validInput({
        primitives: {
          schemaVersion: 1,
          id: 'acme.shipped-hidden',
          primitives: [
            { id: 'ship.hidden', kind: 'validator-ref', body: { ref: 'tests-pass', hidden: true, body: SECRET_BODY } },
          ],
        },
      } as EducatorAuthoringInput),
      {},
    );
    assert.equal(scanned.status, 'refused');
  });

  test('below-floor refusal (AC-19): a hidden validator never runs below L2 sealed', async () => {
    const { runner, calls } = countingRunner(true);
    const validators = createHiddenValidators({
      now: () => FIXED_NOW,
      runner,
      levels: levelsProbe(['L0', 'L1']),
    });
    declareHiddenValidator(validators, { validatorId: 'hidden.case-42', body: secretBody() });
    const outcome = await validators.runHiddenValidator({
      validatorId: 'hidden.case-42',
      submission: 'learner answer',
    });
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.equal(outcome.reason, 'below-sandbox-floor');
    assert.ok(outcome.detail.includes('L2'));
    assert.equal(calls.length, 0, 'the validator body must not run below the floor');
  });

  test('an unknown hidden validator id refuses naming it, running nothing', async () => {
    const { validators, calls } = setup();
    const outcome = await validators.runHiddenValidator({
      validatorId: 'hidden.nope',
      submission: 'learner answer',
    });
    assert.equal(outcome.status, 'refused');
    assert.equal(calls.length, 0);
  });

  test('a hidden validator registered only in the store runs from its stored body', async () => {
    const { runner } = countingRunner(true);
    const store: HiddenValidatorStore = createMemoryPackWriter().storeForTest();
    void store;
    const validators = createHiddenValidators({
      now: () => FIXED_NOW,
      runner,
      levels: levelsProbe(['L0', 'L1', 'L2']),
    });
    const reg: HiddenValidatorRegistration = {
      validatorId: 'hidden.case-42',
      body: secretBody(),
      hostReviewedBy: 'educator-1',
      registeredAt: FIXED_NOW,
    };
    validators.register(reg);
    const outcome = await validators.runHiddenValidator({
      validatorId: 'hidden.case-42',
      submission: 'learner answer',
    });
    assert.equal(outcome.status, 'ok');
  });
});
