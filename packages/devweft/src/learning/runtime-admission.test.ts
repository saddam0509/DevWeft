// OA-33 runtime admission for labs (learning-debug-and-failure-labs task 5.3,
// DW-025/DW-026; OA-33 owner 2026-12-14; R-N19; ADR-013/021/026; design D8):
// - Group A (Pyodide, Blockly, JupyterLite): optional packs admitted for
//   fetch ONLY when a selected profile needs them and only after the R-N19
//   licence gate passes — a clean Essential install fetches nothing
//   (counting-fake proof). Admission decides only: no actual fetching in
//   this slice, so the injected fetcher is never called in any branch.
// - Group B (QEMU, containerlab, Mininet, Renode, Godot, OpenTofu):
//   detect-only — "install X to unlock"; DevWeft installs nothing, ever
//   (there is no installer seam), and the rest of the lab stays usable.
// - Group C (OWASP Juice Shop): sandbox-only, local, for intentionally
//   vulnerable variants; refused below its required level L1
//   unconditionally, naming the level, with no override.
// - Group D (Sandpack hosted, Killercoda, Wokwi): refused by name with
//   nothing sent to any third party.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  OA33_GROUP_A_RUNTIMES,
  OA33_GROUP_B_RUNTIMES,
  OA33_GROUP_C_REQUIRED_LEVEL,
  OA33_GROUP_D_RUNTIMES,
  admitOa33Runtime,
  type Oa33RuntimeDeps,
  type Oa33RuntimeRequest,
} from './runtime-admission.ts';
import type { LevelInfo, SandboxLevel } from '../sandbox/index.ts';

function countingFetcher() {
  const calls: string[] = [];
  return {
    calls,
    fetcher: async (runtime: string) => {
      calls.push(runtime);
      return new TextEncoder().encode(`fake ${runtime} pack bytes`);
    },
  };
}

function countingProbe(result: boolean) {
  const calls: string[] = [];
  return {
    calls,
    probe: async (runtime: string) => {
      calls.push(runtime);
      return result;
    },
  };
}

function levelsProbe(available: SandboxLevel[]): { levels: () => Promise<LevelInfo[]>; calls: number } {
  const probe = {
    calls: 0,
    levels: async (): Promise<LevelInfo[]> => {
      probe.calls += 1;
      return (['L0', 'L1', 'L2'] as SandboxLevel[]).map((level) => ({
        level,
        available: available.includes(level),
        ...(available.includes(level) ? {} : { reason: `${level} unavailable in test` }),
        label: level === 'L0' ? 'L0 (reduced isolation)' : level,
      }));
    },
  };
  return probe;
}

function requestFor(runtime: string, over: Partial<Oa33RuntimeRequest> = {}): Oa33RuntimeRequest {
  return { labId: 'lab.security-1', runtime, ...over };
}

// --- Group A ---

for (const runtime of OA33_GROUP_A_RUNTIMES) {
  test(`5.3 Group A (${runtime}): clean Essential install fetches nothing (counting fake)`, async () => {
    const { fetcher, calls } = countingFetcher();
    const deps: Oa33RuntimeDeps = { fetchPackBytes: fetcher, licenceGatePassed: true };
    // No profile needs the runtime: the clean-install case.
    const outcome = await admitOa33Runtime(requestFor(runtime), deps);
    assert.equal(outcome.status, 'not-needed');
    assert.equal(outcome.group, 'A');
    assert.equal(outcome.runtime, runtime);
    assert.match(outcome.detail, /nothing is fetched|fetches nothing|clean install/i);
    assert.deepEqual(calls, [], 'nothing is fetched on a clean Essential install');
    // Explicit false behaves the same.
    const explicit = await admitOa33Runtime(requestFor(runtime, { profileNeedsRuntime: false }), deps);
    assert.equal(explicit.status, 'not-needed');
    assert.deepEqual(calls, []);
  });
}

test('5.3 Group A: admitted for fetch only when a profile needs it and after the R-N19 licence gate', async () => {
  const { fetcher, calls } = countingFetcher();
  const needs = { profileNeedsRuntime: true };

  // No gate evidence: refused before any fetch, naming the runtime.
  const noGate = await admitOa33Runtime(requestFor('jupyterlite', needs), { fetchPackBytes: fetcher });
  assert.equal(noGate.status, 'refused');
  assert.deepEqual(calls, [], 'no fetch without the licence gate');
  if (noGate.status === 'refused') {
    assert.equal(noGate.reason, 'licence-gate-refused');
    assert.match(noGate.detail, /jupyterlite/);
    assert.match(noGate.detail, /R-N19/);
  }

  // Gate explicitly false, and a throwing gate fails closed the same way.
  const gateFalse = await admitOa33Runtime(requestFor('jupyterlite', needs), {
    fetchPackBytes: fetcher,
    licenceGatePassed: false,
  });
  assert.equal(gateFalse.status, 'refused');
  const gateThrows = await admitOa33Runtime(requestFor('jupyterlite', needs), {
    fetchPackBytes: fetcher,
    licenceGate: () => {
      throw new Error('gate exploded');
    },
  });
  assert.equal(gateThrows.status, 'refused');
  assert.deepEqual(calls, []);

  // Profile need + gate pass (probe form): admitted for fetch for that
  // profile only. Admission decides only — no actual fetch in this slice.
  const admitted = await admitOa33Runtime(requestFor('jupyterlite', needs), {
    fetchPackBytes: fetcher,
    licenceGate: async (runtime) => runtime === 'jupyterlite',
  });
  assert.equal(admitted.status, 'admitted');
  assert.deepEqual(calls, [], 'admission only: the fetcher is never invoked in this slice');
  if (admitted.status === 'admitted') {
    assert.equal(admitted.group, 'A');
    assert.equal(admitted.runtime, 'jupyterlite');
    assert.equal(admitted.fetchAuthorized, true);
  }
});

// --- Group B ---

test('5.3 Group B: detect-only with "install X to unlock" when missing; DevWeft installs nothing', async () => {
  const { fetcher, calls } = countingFetcher();
  const absent = countingProbe(false);
  const outcome = await admitOa33Runtime(requestFor('containerlab', { profileNeedsRuntime: true }), {
    fetchPackBytes: fetcher,
    runtimePresent: absent.probe,
    licenceGatePassed: true,
  });
  assert.equal(outcome.status, 'locked');
  assert.equal(outcome.group, 'B');
  assert.equal(outcome.runtime, 'containerlab');
  if (outcome.status === 'locked') {
    assert.equal(outcome.unlockHint, 'install containerlab to unlock');
    assert.match(outcome.detail, /install containerlab to unlock/);
    assert.match(outcome.detail, /installs nothing|never installs|DevWeft installs nothing/i);
    assert.match(outcome.detail, /rest of the lab|stays usable|data reading/i);
  }
  assert.deepEqual(absent.calls, ['containerlab'], 'presence is probed (detection only)');
  assert.deepEqual(calls, [], 'Group B is never fetched by DevWeft');

  // No probe configured refuses fail-closed the same way — the tool is
  // never assumed present and never installed/downloaded.
  const noProbe = await admitOa33Runtime(requestFor('containerlab'), { fetchPackBytes: fetcher });
  assert.equal(noProbe.status, 'locked');
  assert.deepEqual(calls, []);

  // A throwing probe fails closed too.
  const thrown = await admitOa33Runtime(requestFor('qemu'), {
    fetchPackBytes: fetcher,
    runtimePresent: () => {
      throw new Error('which exploded');
    },
  });
  assert.equal(thrown.status, 'locked');
});

test('5.3 Group B: detected when the user installed it themselves; still nothing installed or fetched', async () => {
  const { fetcher, calls } = countingFetcher();
  const present = countingProbe(true);
  for (const runtime of OA33_GROUP_B_RUNTIMES) {
    const outcome = await admitOa33Runtime(requestFor(runtime), {
      fetchPackBytes: fetcher,
      runtimePresent: present.probe,
    });
    assert.equal(outcome.status, 'detected', `${runtime} detected`);
    assert.equal(outcome.runtime, runtime);
    assert.match(outcome.detail, /detected/i);
    assert.match(outcome.detail, /installs nothing|never installs/i);
  }
  assert.deepEqual(calls, [], 'DevWeft fetches/installs no Group B tool, ever');
});

// --- Group C ---

test('5.3 Group C: Juice Shop admitted sandbox-only at its required level for an intentionally vulnerable variant', async () => {
  const { fetcher, calls } = countingFetcher();
  const levels = levelsProbe(['L0', 'L1', 'L2']);
  const outcome = await admitOa33Runtime(
    requestFor('OWASP Juice Shop', { intentionallyVulnerable: true }),
    { fetchPackBytes: fetcher, levels },
  );
  assert.equal(outcome.status, 'admitted');
  assert.deepEqual(calls, [], 'admission only: nothing fetched in this slice');
  assert.ok(levels.calls >= 1, 'the sandbox floor is probed');
  if (outcome.status === 'admitted') {
    assert.equal(outcome.group, 'C');
    assert.equal(outcome.runtime, 'juice-shop');
    assert.equal(outcome.requiredLevel, OA33_GROUP_C_REQUIRED_LEVEL);
    assert.equal(outcome.level, 'L1', 'admitted at the lowest available level at or above the floor');
    assert.match(outcome.detail, /sandbox-only|locally/i);
  }
});

test('5.3 Group C: below-floor refusal is unconditional, naming L1, no override', async () => {
  assert.equal(OA33_GROUP_C_REQUIRED_LEVEL, 'L1');
  const { fetcher, calls } = countingFetcher();
  // L0-only host (native Windows shape), with a smuggled override attempt:
  // there is no override field and the refusal is unconditional.
  const outcome = await admitOa33Runtime(
    requestFor('juice-shop', { intentionallyVulnerable: true, override: true } as Partial<Oa33RuntimeRequest>),
    { fetchPackBytes: fetcher, levels: levelsProbe(['L0']) },
  );
  assert.equal(outcome.status, 'refused');
  assert.deepEqual(calls, []);
  if (outcome.status === 'refused') {
    assert.equal(outcome.reason, 'below-sandbox-floor');
    assert.equal(outcome.group, 'C');
    assert.equal(outcome.requiredLevel, 'L1');
    assert.match(outcome.detail, /L1/, 'the required level is named');
    assert.match(outcome.detail, /unconditionally|no override|reduced isolation/i);
  }
  // Missing probe and throwing probe refuse fail-closed, naming L1.
  const noProbe = await admitOa33Runtime(requestFor('juice-shop', { intentionallyVulnerable: true }), {
    fetchPackBytes: fetcher,
  });
  assert.equal(noProbe.status, 'refused');
  if (noProbe.status === 'refused') assert.equal(noProbe.requiredLevel, 'L1');
  const thrown = await admitOa33Runtime(requestFor('juice-shop', { intentionallyVulnerable: true }), {
    fetchPackBytes: fetcher,
    levels: {
      levels: async () => {
        throw new Error('probe exploded');
      },
    },
  });
  assert.equal(thrown.status, 'refused');
  assert.deepEqual(calls, []);
});

test('5.3 Group C: refused when the variant is not intentionally vulnerable', async () => {
  const { fetcher, calls } = countingFetcher();
  const outcome = await admitOa33Runtime(requestFor('juice-shop'), {
    fetchPackBytes: fetcher,
    levels: levelsProbe(['L0', 'L1', 'L2']),
  });
  assert.equal(outcome.status, 'refused');
  assert.deepEqual(calls, []);
  if (outcome.status === 'refused') {
    assert.equal(outcome.reason, 'group-c-not-intentionally-vulnerable');
    assert.match(outcome.detail, /intentionally vulnerable/i);
  }
});

// --- Group D ---

test('5.3 Group D: references refused by name with nothing sent', async () => {
  const { fetcher, calls } = countingFetcher();
  const present = countingProbe(true);
  const gate = countingProbe(true);
  const levels = levelsProbe(['L0', 'L1', 'L2']);
  const references: Array<[string, RegExp]> = [
    ['sandpack', /sandpack/i],
    ['Sandpack hosted bundler', /sandpack/i],
    ['killercoda', /killercoda/i],
    ['Wokwi', /wokwi/i],
  ];
  for (const [reference, nameRe] of references) {
    const outcome = await admitOa33Runtime(
      requestFor(reference, { profileNeedsRuntime: true, intentionallyVulnerable: true }),
      { fetchPackBytes: fetcher, runtimePresent: present.probe, licenceGate: gate.probe, levels, licenceGatePassed: true },
    );
    assert.equal(outcome.status, 'refused', `${reference} refused`);
    if (outcome.status === 'refused') {
      assert.equal(outcome.reason, 'refused-group-d');
      assert.equal(outcome.group, 'D');
      assert.match(outcome.detail, nameRe, 'refused by name');
      assert.match(outcome.detail, /Group D/);
      assert.match(outcome.detail, /nothing is sent|nothing sent/i);
    }
  }
  assert.deepEqual(calls, [], 'no learner code or data is sent to any third party');
  assert.deepEqual(present.calls, [], 'Group D is refused before any probe');
  assert.deepEqual(gate.calls, [], 'Group D is refused before the licence gate');
  assert.equal(levels.calls, 0, 'Group D is refused before the levels probe');
  for (const runtime of OA33_GROUP_D_RUNTIMES) assert.ok(runtime.length > 0);
});

// --- Fail-closed edges ---

test('5.3 unknown runtime and malformed requests refuse fail-closed, nothing fetched or probed', async () => {
  const { fetcher, calls } = countingFetcher();
  const present = countingProbe(true);
  const unknown = await admitOa33Runtime(requestFor('made-up-runtime'), {
    fetchPackBytes: fetcher,
    runtimePresent: present.probe,
    licenceGatePassed: true,
  });
  assert.equal(unknown.status, 'refused');
  if (unknown.status === 'refused') {
    assert.equal(unknown.reason, 'unknown-runtime');
    assert.match(unknown.detail, /made-up-runtime/);
  }
  for (const bad of [null, undefined, {}, { labId: '', runtime: 'pyodide' }, { labId: 'lab.x', runtime: '' }]) {
    const outcome = await admitOa33Runtime(bad as unknown as Oa33RuntimeRequest, {
      fetchPackBytes: fetcher,
      runtimePresent: present.probe,
      licenceGatePassed: true,
    });
    assert.equal(outcome.status, 'refused');
  }
  assert.deepEqual(calls, []);
  assert.deepEqual(present.calls, [], 'unknown/invalid references probe nothing');
});

test('5.3 catalogue: closed OA-33 groups (A optional packs, B detect-only, C Juice Shop, D refused)', () => {
  assert.deepEqual([...OA33_GROUP_A_RUNTIMES], ['pyodide', 'blockly', 'jupyterlite']);
  assert.deepEqual([...OA33_GROUP_B_RUNTIMES], ['qemu', 'containerlab', 'mininet', 'renode', 'godot', 'opentofu']);
  assert.deepEqual([...OA33_GROUP_D_RUNTIMES], ['sandpack', 'killercoda', 'wokwi']);
});
