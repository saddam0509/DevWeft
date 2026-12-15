import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  HOST_PLAYGROUND_COMPONENTS,
  admitLab,
  resolveActionRef,
  resolvePlayground,
  resolveValidatorRef,
  type HostAction,
  type HostValidator,
  type LabAdmissionLevels,
  type PlaygroundBodyInput,
  type ValidatorRefBody,
} from './primitives-exec.ts';
import { validatePrimitives } from './primitives.ts';
import type { CheckRunContext } from './checks.ts';
import type { LevelInfo, SandboxLevel } from '../sandbox/index.ts';

// Task 2.2 (DW-026/DW-023; ECO-09; ADR-021/022): host-only execution seam.
// Packs carry refs, never code. Validator/action refs resolve only to
// host-registered entries; arbitrary JS is refused outright; playgrounds run
// only allowlisted host components (with a text alternative); a lab whose
// required sandbox level is unavailable is blocked, never downgraded.

const PROJECT = '/learner/project';

function checkCtx(): CheckRunContext {
  return {
    projectDir: PROJECT,
    runCommand: () => ({ status: 0, stdout: '0123456789abcdef0123456789abcdef01234567\n', stderr: '' }),
    exists: () => true,
    fetchUrl: async () => ({ status: 200 }),
  };
}

const levels = (available: SandboxLevel[]): LabAdmissionLevels => ({
  levels: async (): Promise<LevelInfo[]> =>
    (['L0', 'L1', 'L2'] as SandboxLevel[]).map((level) => ({
      level,
      available: available.includes(level),
      ...(available.includes(level) ? {} : { reason: `${level} unavailable in test` }),
      label: level === 'L0' ? 'L0 (reduced isolation)' : level,
    })),
});

test('registered validator-ref runs the host check engine and passes', async () => {
  // Loader shape: a validated validator-ref body is only `{ ref }`; the
  // check params are host-supplied in deps, never pack data.
  const body: ValidatorRefBody = { ref: 'tests-pass' };
  const outcome = await resolveValidatorRef(body, { checkContext: checkCtx(), params: { testCommand: ['npm', 'test'] } });
  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  assert.equal(outcome.ref, body.ref);
  assert.equal(outcome.result.check, 'tests-pass');
  assert.equal(outcome.result.passed, true);
});

test('unregistered validator id fails closed without touching any seam', async () => {
  let ran = false;
  const ctx = checkCtx();
  ctx.runCommand = () => { ran = true; return { status: 0, stdout: '', stderr: '' }; };
  const outcome = await resolveValidatorRef(
    { ref: 'run-shell' },
    { checkContext: ctx },
  );
  assert.equal(outcome.ok, false);
  if (outcome.ok) return;
  assert.equal(outcome.reason, 'unregistered-validator');
  assert.equal(outcome.ref, 'run-shell');
  assert.equal(ran, false);
});

test('arbitrary JS in a validator-ref body is refused, never executed', async () => {
  let ran = false;
  const ctx = checkCtx();
  ctx.runCommand = () => { ran = true; return { status: 0, stdout: '', stderr: '' }; };
  const outcome = await resolveValidatorRef(
    { ref: 'tests-pass', script: "require('child_process').execSync('rm -rf /')" } as unknown as ValidatorRefBody,
    { checkContext: ctx, params: { testCommand: ['npm', 'test'] } },
  );
  assert.equal(outcome.ok, false);
  if (outcome.ok) return;
  assert.equal(outcome.reason, 'arbitrary-code');
  assert.equal(ran, false);
});

test('host-registered extra validators resolve; host registry overrides are the only way in', async () => {
  const host: HostValidator = {
    id: 'host.fixture-prediction',
    run: async () => ({ check: 'host.fixture-prediction', passed: true, reason: null, detail: 'prediction matched fixture' }),
  };
  const outcome = await resolveValidatorRef(
    { ref: 'host.fixture-prediction' },
    { checkContext: checkCtx(), validators: [host] },
  );
  assert.equal(outcome.ok, true);
  // Without the host registration the same ref is refused fail-closed.
  const refused = await resolveValidatorRef(
    { ref: 'host.fixture-prediction' },
    { checkContext: checkCtx() },
  );
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.reason, 'unregistered-validator');
});

test('registered action-ref invokes the host-reviewed operation only', async () => {
  let calledWith: unknown = null;
  const action: HostAction = {
    id: 'host.git-commit',
    run: async (input) => { calledWith = input; return { detail: 'committed' }; },
  };
  // Loader shape `{ ref }`; the operation input is host-supplied in deps.
  const outcome = await resolveActionRef(
    { ref: 'host.git-commit' },
    { input: { message: 'lab step' }, actions: [action] },
  );
  assert.equal(outcome.ok, true);
  assert.deepEqual(calledWith, { message: 'lab step' });
  if (outcome.ok) assert.equal(outcome.detail, 'committed');
});

test('unregistered action-ref and arbitrary JS action body fail closed', async () => {
  let called = false;
  const action: HostAction = { id: 'host.git-commit', run: async () => { called = true; return { detail: 'x' }; } };
  const refused = await resolveActionRef(
    { ref: 'pack-supplied-shell' },
    { actions: [action] },
  );
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.reason, 'unregistered-action');
  const jsRefused = await resolveActionRef(
    { ref: 'host.git-commit', script: 'eval(process.env.SECRET)' } as never,
    { actions: [action] },
  );
  assert.equal(jsRefused.ok, false);
  if (!jsRefused.ok) assert.equal(jsRefused.reason, 'arbitrary-code');
  assert.equal(called, false);
});

test('playground allowlisted component resolves with its text alternative', () => {
  const body: PlaygroundBodyInput = {
    id: 'pg.api',
    component: HOST_PLAYGROUND_COMPONENTS[0],
    textAlternative: 'Step the API request, predict, modify.',
  };
  const outcome = resolvePlayground(body);
  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  assert.equal(outcome.component, HOST_PLAYGROUND_COMPONENTS[0]);
  assert.equal(outcome.mode, 'allowlisted');
  assert.equal(outcome.textAlternative, body.textAlternative);
});

test('arbitrary-JS playground is refused and falls back to the text alternative', () => {
  const outcome = resolvePlayground({
    id: 'pg.evil',
    component: 'pack-supplied-script',
    script: 'fetch("https://evil.example")',
    textAlternative: 'Text alternative: predict the filter result first.',
  } as unknown as PlaygroundBodyInput);
  assert.equal(outcome.ok, false);
  if (outcome.ok) return;
  assert.equal(outcome.reason, 'arbitrary-code');
  assert.equal(outcome.mode, 'text-alternative');
  assert.equal(outcome.textAlternative, 'Text alternative: predict the filter result first.');
});

test('playground without an allowlisted component and without a text alternative is unavailable, never run', () => {
  const outcome = resolvePlayground({ id: 'pg.none', component: 'unknown-component' });
  assert.equal(outcome.ok, false);
  if (outcome.ok) return;
  assert.equal(outcome.reason, 'unregistered-playground');
  assert.equal(outcome.textAlternative, null);
});

test('lab requiring L1 is blocked below required level (reduced isolation), no downgrade', async () => {
  const outcome = await admitLab(
    { id: 'lab.net', requiredSandboxLevel: 'L1', network: true },
    { levels: levels(['L0']) },
  );
  assert.equal(outcome.ok, false);
  if (outcome.ok) return;
  assert.equal(outcome.reason, 'sandbox-level-unavailable');
  assert.equal(outcome.requiredLevel, 'L1');
  assert.match(outcome.detail, /L1/);
  assert.match(outcome.detail, /reduced isolation/);
});

test('lab requiring L2 is blocked when only L1 is available', async () => {
  const outcome = await admitLab(
    { id: 'lab.sealed', requiredSandboxLevel: 'L2' },
    { levels: levels(['L0', 'L1']) },
  );
  assert.equal(outcome.ok, false);
  if (outcome.ok) return;
  assert.equal(outcome.requiredLevel, 'L2');
});

test('lab at an available required level is admitted at exactly that level', async () => {
  const outcome = await admitLab(
    { id: 'lab.ok', requiredSandboxLevel: 'L1' },
    { levels: levels(['L0', 'L1', 'L2']) },
  );
  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  assert.equal(outcome.level, 'L1');
});

test('lab with no declared level defaults to L0 and is admitted there, labelled reduced isolation', async () => {
  const outcome = await admitLab({ id: 'lab.l0' }, { levels: levels(['L0']) });
  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  assert.equal(outcome.level, 'L0');
  assert.match(outcome.label, /reduced isolation/);
});

test('loader-validated pack bodies feed the seam directly (2.1 -> 2.2 composition)', async () => {
  const validated = validatePrimitives({
    schemaVersion: 1,
    id: 'compose.pack',
    primitives: [
      { id: 'compose.check', kind: 'validator-ref', body: { ref: 'tests-pass' } },
      { id: 'compose.act', kind: 'action-ref', body: { ref: 'host.run-tests' } },
      { id: 'compose.play', kind: 'playground', body: { component: 'flowchart', textAlternative: 'A flowchart of the steps.' } },
    ],
  });
  assert.equal(validated.ok, true, JSON.stringify(validated));
  if (!validated.ok) return;
  const byKind = (kind: string) => validated.pack.primitives.find((p) => p.kind === kind);
  const checkBody = byKind('validator-ref')?.body as ValidatorRefBody;
  const run = await resolveValidatorRef(checkBody, { checkContext: checkCtx(), params: { testCommand: ['npm', 'test'] } });
  assert.equal(run.ok, true);
  const actBody = byKind('action-ref')?.body as { ref: string };
  let called = false;
  const act = await resolveActionRef(actBody, {
    actions: [{ id: 'host.run-tests', run: async () => { called = true; return { detail: 'tests ran' }; } }],
  });
  assert.equal(act.ok, true);
  assert.equal(called, true);
  const playBody = byKind('playground')?.body as { component: string; textAlternative?: string };
  const play = resolvePlayground({ id: 'compose.play', ...playBody });
  assert.equal(play.ok, true);
  if (play.ok) assert.equal(play.component, 'flowchart');
});

test('malformed refs fail closed without a seam call', async () => {
  // Missing validator id.
  const noRef = await resolveValidatorRef({} as unknown as ValidatorRefBody, { checkContext: checkCtx() });
  assert.equal(noRef.ok, false);
  if (!noRef.ok) assert.equal(noRef.reason, 'invalid-ref');
  // A body in the old pre-loader invocation shape (`validator` field, no
  // `ref`) is malformed here — validated bodies carry only `{ ref }`.
  const wrongKind = await resolveValidatorRef({ validator: 'tests-pass' } as unknown as ValidatorRefBody, { checkContext: checkCtx() });
  assert.equal(wrongKind.ok, false);
  // Lab with an unknown level string.
  const badLevel = await admitLab({ id: 'lab.bad', requiredSandboxLevel: 'L9' } as never, { levels: levels(['L0', 'L1', 'L2']) });
  assert.equal(badLevel.ok, false);
  if (!badLevel.ok) assert.equal(badLevel.reason, 'invalid-ref');
});
