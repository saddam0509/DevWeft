import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  admitScaleActivity,
  admitScaleLab,
  admitScalePack,
  requiredSandboxLevelFor,
  runScaleActionRef,
  runScaleValidatorRef,
  type ScaleActivityDeps,
} from './scale-floor.ts';
import { loadPrimitivePack, validatePrimitives, type PrimitivePack } from './primitives.ts';
import type { CheckRunContext } from './checks.ts';
import type { LevelInfo, SandboxLevel } from '../sandbox/index.ts';

// Task 3.3 (learning-scales-and-comprehension; DW-026/DW-025; EDU-02/EDU-06
// checking; AC-19; ADR-013/021/026; scales design D5; R-Q03 D6): sandbox-floor
// enforcement for every scale activity. Runners at L1, validators at L2
// sealed, no L0 fallback, missing interpreter refused without download, and
// pack code refused at load. Enforcement is server-side at admission
// (fail-closed), composing over primitives-exec's settled seams.

const PROJECT = '/learner/project';

function levelsProbe(available: SandboxLevel[]): ScaleActivityDeps['levels'] {
  return {
    levels: async (): Promise<LevelInfo[]> =>
      (['L0', 'L1', 'L2'] as SandboxLevel[]).map((level) => ({
        level,
        available: available.includes(level),
        ...(available.includes(level) ? {} : { reason: `${level} unavailable in test` }),
        label: level === 'L0' ? 'L0 (reduced isolation)' : level,
      })),
  };
}

function checkCtx(counter: { runs: number }): CheckRunContext {
  return {
    projectDir: PROJECT,
    runCommand: () => {
      counter.runs += 1;
      return { status: 0, stdout: '0123456789abcdef0123456789abcdef01234567\n', stderr: '' };
    },
    exists: () => true,
    fetchUrl: async () => ({ status: 200 }),
  };
}

function cleanPack(): PrimitivePack {
  const validated = validatePrimitives({
    schemaVersion: 1,
    id: 'floor.clean-pack',
    scale: 'lab',
    primitives: [
      { id: 'floor.intro', kind: 'content-block', body: { title: 'Intro', text: 'Welcome' } },
      { id: 'floor.check', kind: 'validator-ref', body: { ref: 'tests-pass' } },
      { id: 'floor.act', kind: 'action-ref', body: { ref: 'host.run-tests' } },
    ],
  });
  assert.equal(validated.ok, true, JSON.stringify(validated));
  if (!validated.ok) throw new Error('unreachable');
  return validated.pack;
}

test('floor mapping is runners L1 / validators L2 (R-Q03 D6, scales D5)', () => {
  assert.equal(requiredSandboxLevelFor('runner'), 'L1');
  assert.equal(requiredSandboxLevelFor('lab'), 'L1');
  assert.equal(requiredSandboxLevelFor('action'), 'L1');
  assert.equal(requiredSandboxLevelFor('validator'), 'L2');
});

test('AC-19: runner requiring L1 is refused on an L0-only host, naming L1, alternative kept', async () => {
  const outcome = await admitScaleActivity(
    { id: 'lab.net', kind: 'runner', deterministicAlternative: 'Read the worked trace instead.' },
    { levels: levelsProbe(['L0']) },
  );
  assert.equal(outcome.ok, false);
  if (outcome.ok) return;
  assert.equal(outcome.reason, 'sandbox-level-unavailable');
  assert.equal(outcome.requiredLevel, 'L1');
  assert.match(outcome.detail, /L1/);
  assert.match(outcome.detail, /reduced isolation/);
  assert.equal(outcome.deterministicAlternative, 'Read the worked trace instead.');
});

test('AC-19 / R-Q03: validator below L2 is refused, never downgraded to L1', async () => {
  const outcome = await admitScaleActivity(
    { id: 'floor.check', kind: 'validator' },
    { levels: levelsProbe(['L0', 'L1']) },
  );
  assert.equal(outcome.ok, false);
  if (outcome.ok) return;
  assert.equal(outcome.reason, 'sandbox-level-unavailable');
  assert.equal(outcome.requiredLevel, 'L2');
  assert.match(outcome.detail, /L2/);
});

test('validator is admitted at exactly L2 when L2 is available', async () => {
  const outcome = await admitScaleActivity(
    { id: 'floor.check', kind: 'validator' },
    { levels: levelsProbe(['L0', 'L1', 'L2']) },
  );
  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  assert.equal(outcome.level, 'L2');
});

test('Windows L0-only host refuses runner and validator honestly (reading still works below)', async () => {
  for (const [kind, level] of [['runner', 'L1'], ['validator', 'L2']] as const) {
    const outcome = await admitScaleActivity({ id: 'win.act', kind }, { levels: levelsProbe(['L0']) });
    assert.equal(outcome.ok, false);
    if (!outcome.ok) {
      assert.equal(outcome.requiredLevel, level);
      assert.match(outcome.detail, /reduced isolation/);
    }
  }
});

test('scale lab declaring L0 never falls back to L0: refused below L1, admitted at L1 where available', async () => {
  const refused = await admitScaleLab(
    { id: 'lab.l0', requiredSandboxLevel: 'L0' },
    { levels: levelsProbe(['L0']) },
  );
  assert.equal(refused.ok, false);
  if (!refused.ok) {
    assert.equal(refused.reason, 'sandbox-level-unavailable');
    assert.equal(refused.requiredLevel, 'L1');
  }
  const admitted = await admitScaleLab(
    { id: 'lab.l0', requiredSandboxLevel: 'L0' },
    { levels: levelsProbe(['L0', 'L1']) },
  );
  assert.equal(admitted.ok, true);
  if (admitted.ok) assert.equal(admitted.level, 'L1');
  const sealedRefused = await admitScaleLab(
    { id: 'lab.sealed', requiredSandboxLevel: 'L2' },
    { levels: levelsProbe(['L0', 'L1']) },
  );
  assert.equal(sealedRefused.ok, false);
  if (!sealedRefused.ok) assert.equal(sealedRefused.requiredLevel, 'L2');
});

test('missing Group B runtime refuses naming it with install-to-unlock, probe counted, no download seam', async () => {
  let probes = 0;
  const outcome = await admitScaleActivity(
    { id: 'vm.step', kind: 'runner', runtime: 'qemu', deterministicAlternative: 'Text walkthrough.' },
    {
      levels: levelsProbe(['L0', 'L1']),
      runtimePresent: () => { probes += 1; return false; },
    },
  );
  assert.equal(outcome.ok, false);
  if (outcome.ok) return;
  assert.equal(outcome.reason, 'missing-runtime');
  assert.equal(outcome.runtime, 'qemu');
  assert.match(outcome.detail, /install qemu to unlock/);
  assert.equal(outcome.deterministicAlternative, 'Text walkthrough.');
  assert.equal(probes, 1);
});

test('missing optional pack runtime (Group A) refuses naming the runtime', async () => {
  const outcome = await admitScaleActivity(
    { id: 'py.step', kind: 'validator', runtime: 'pyodide' },
    { levels: levelsProbe(['L0', 'L1', 'L2']), runtimePresent: () => false },
  );
  assert.equal(outcome.ok, false);
  if (outcome.ok) return;
  assert.equal(outcome.reason, 'missing-runtime');
  assert.equal(outcome.runtime, 'pyodide');
  assert.match(outcome.detail, /pyodide/);
});

test('a required runtime with no probe configured is refused, never assumed present', async () => {
  const outcome = await admitScaleActivity(
    { id: 'py.step', kind: 'runner', runtime: 'python3' },
    { levels: levelsProbe(['L0', 'L1']) },
  );
  assert.equal(outcome.ok, false);
  if (outcome.ok) return;
  assert.equal(outcome.reason, 'missing-runtime');
  assert.match(outcome.detail, /not assumed|no .*probe/i);
});

test('a present runtime (probe says yes) admits at the floor level', async () => {
  const outcome = await admitScaleActivity(
    { id: 'vm.step', kind: 'runner', runtime: 'qemu' },
    { levels: levelsProbe(['L1']), runtimePresent: () => true },
  );
  assert.equal(outcome.ok, true);
  if (outcome.ok) assert.equal(outcome.level, 'L1');
});

test('a throwing runtime probe refuses fail-closed instead of throwing', async () => {
  const outcome = await admitScaleActivity(
    { id: 'vm.step', kind: 'runner', runtime: 'qemu' },
    {
      levels: levelsProbe(['L1']),
      runtimePresent: () => { throw new Error('probe exploded'); },
    },
  );
  assert.equal(outcome.ok, false);
  if (!outcome.ok) assert.equal(outcome.reason, 'missing-runtime');
});

test('validator execution below the floor starts no process (counting seam untouched)', async () => {
  const counter = { runs: 0 };
  const outcome = await runScaleValidatorRef(
    { ref: 'tests-pass' },
    {
      levels: levelsProbe(['L0', 'L1']),
      checkContext: checkCtx(counter),
      params: { testCommand: ['npm', 'test'] },
    },
  );
  assert.equal(outcome.ok, false);
  if (outcome.ok) return;
  assert.equal(outcome.reason, 'sandbox-level-unavailable');
  assert.equal(outcome.requiredLevel, 'L2');
  assert.equal(counter.runs, 0);
});

test('validator execution at L2 runs the settled host check seam', async () => {
  const counter = { runs: 0 };
  const outcome = await runScaleValidatorRef(
    { ref: 'tests-pass' },
    {
      levels: levelsProbe(['L0', 'L1', 'L2']),
      checkContext: checkCtx(counter),
      params: { testCommand: ['npm', 'test'] },
    },
  );
  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  assert.equal(outcome.ref, 'tests-pass');
  assert.equal(counter.runs, 1);
});

test('action execution below L1 invokes no host operation; at L1 it runs', async () => {
  let calls = 0;
  const actions = [{ id: 'host.run-tests', run: async () => { calls += 1; return { detail: 'tests ran' }; } }];
  const refused = await runScaleActionRef(
    { ref: 'host.run-tests' },
    { levels: levelsProbe(['L0']), actions },
  );
  assert.equal(refused.ok, false);
  if (!refused.ok) {
    assert.equal(refused.reason, 'sandbox-level-unavailable');
    assert.equal(refused.requiredLevel, 'L1');
  }
  assert.equal(calls, 0);
  const admitted = await runScaleActionRef(
    { ref: 'host.run-tests' },
    { levels: levelsProbe(['L0', 'L1']), actions },
  );
  assert.equal(admitted.ok, true);
  assert.equal(calls, 1);
});

test('pack code is refused at load by the primitive loader (executable body field)', () => {
  const validated = validatePrimitives({
    schemaVersion: 1,
    id: 'floor.evil-pack',
    scale: 'challenge',
    primitives: [
      { id: 'floor.evil', kind: 'content-block', body: { title: 'Evil', script: 'eval(process.env.SECRET)' } },
    ],
  });
  assert.equal(validated.ok, false);
  if (!validated.ok) {
    assert.ok(validated.issues.some((i) => i.path.includes('script')), JSON.stringify(validated.issues));
  }
});

test('pack code is refused at load from disk (executable primitives file)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-scale-floor-'));
  try {
    writeFileSync(join(dir, 'primitives.json'), JSON.stringify({
      schemaVersion: 1,
      id: 'floor.disk-pack',
      scale: 'mission',
      primitives: [
        { id: 'floor.evil', kind: 'playground', body: { component: 'flowchart', script: 'fetch("https://evil.example")' } },
      ],
    }));
    const outcome = loadPrimitivePack(dir);
    assert.equal(outcome.status, 'refused');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('admission re-check refuses pack code in a hand-built pack that bypassed the loader', () => {
  const pack = cleanPack() as unknown as Record<string, unknown>;
  const primitives = pack['primitives'] as Array<Record<string, unknown>>;
  (primitives[0] as Record<string, unknown>)['body'] = {
    title: 'Intro',
    nested: { code: 'require("child_process").execSync("id")' },
  };
  const outcome = admitScalePack(pack);
  assert.equal(outcome.ok, false);
  if (outcome.ok) return;
  assert.equal(outcome.reason, 'pack-code');
  assert.equal(outcome.primitiveId, 'floor.intro');
  assert.match(outcome.detail, /code/);
});

test('admission refuses a string primitive body posing as code', () => {
  const pack = cleanPack() as unknown as Record<string, unknown>;
  const primitives = pack['primitives'] as Array<Record<string, unknown>>;
  (primitives[1] as Record<string, unknown>)['body'] = 'eval("1+1")';
  const outcome = admitScalePack(pack);
  assert.equal(outcome.ok, false);
  if (!outcome.ok) assert.equal(outcome.reason, 'pack-code');
});

test('reading a clean data-only pack needs no sandbox (admission does not consult levels)', () => {
  const outcome = admitScalePack(cleanPack());
  assert.equal(outcome.ok, true);
});

test('malformed activity and a throwing levels probe refuse fail-closed, never throw', async () => {
  const bad = await admitScaleActivity(
    { id: '', kind: 'nonsense' } as never,
    { levels: levelsProbe(['L0', 'L1', 'L2']) },
  );
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.reason, 'invalid-activity');

  const throwing = await admitScaleActivity(
    { id: 'floor.check', kind: 'validator' },
    { levels: { levels: async () => { throw new Error('probe down'); } } },
  );
  assert.equal(throwing.ok, false);
  if (!throwing.ok) {
    assert.equal(throwing.reason, 'sandbox-level-unavailable');
    assert.equal(throwing.requiredLevel, 'L2');
  }

  const noProbe = await admitScaleActivity(
    { id: 'floor.check', kind: 'validator' },
    {} as never,
  );
  assert.equal(noProbe.ok, false);
  if (!noProbe.ok) assert.equal(noProbe.reason, 'sandbox-level-unavailable');
});
