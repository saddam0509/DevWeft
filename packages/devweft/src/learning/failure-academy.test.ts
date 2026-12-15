// Failure Academy fault families (learning-debug-and-failure-labs tasks
// 4.1–4.4, DW-026/DW-023; EDU-08; AC-26/AC-19; ADR-013/017/021/022/026/033/041;
// design D3/D5/D9): the host fault-family catalogue, verified recovery per
// family (restored-hash, redaction + synthetic rotation, rollback), the
// host-generated reserved-format secret-leak fake (vault guard + shared
// redactor), and the sandbox-floor fence — a risky family below its floor is
// refused unconditionally with counting proof that nothing started.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createRedactor } from '../log/index.ts';
import { scanDiffText } from '../vault/index.ts';
import type { SandboxLevel, LevelInfo } from '../sandbox/index.ts';
import { createLearningInstances } from './instances.ts';
import type { LearningInstanceOutcome } from './instances.ts';
import { treeFingerprint } from './exercise-workspace.ts';
import {
  FAILURE_ACADEMY_LABEL,
  FAKE_SECRET_KIND,
  FAULT_FAMILIES,
  admitFaultFamily,
  createFailureAcademy,
  faultFamilyDef,
  generateFakeSecret,
  isFaultFamily,
} from './failure-academy.ts';
import type {
  FailureAcademyOutcome,
  FaultFamily,
  FailureAcademyRefusalReason,
} from './failure-academy.ts';

const DB_ROWS = JSON.stringify({ orders: [{ id: 'ord-1', total: 42 }] }, null, 2) + '\n';
const APP_GOOD = 'export const VERSION = "1.0.0";\nexport function total() { return 42; }\n';
const APP_BAD = 'export const VERSION = "1.1.0-bad";\nexport function total() { return 0; }\n';
const LEVELS: readonly SandboxLevel[] = ['L0', 'L1', 'L2'];

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-failacad-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

interface Scaffold {
  root: string;
  fixtureDir: string;
  projectDir: string;
  workspaceRoot: string;
}

function scaffold(over: { fixtureLog?: string } = {}): Scaffold {
  const root = tmpDir();
  const fixtureDir = join(root, 'fixture');
  const projectDir = join(root, 'project');
  mkdirSync(join(fixtureDir, 'src'), { recursive: true });
  mkdirSync(join(projectDir, 'src'), { recursive: true });
  writeFileSync(join(fixtureDir, 'db.json'), DB_ROWS);
  writeFileSync(join(fixtureDir, 'db.backup.json'), DB_ROWS);
  writeFileSync(join(fixtureDir, 'src', 'app.ts'), APP_GOOD);
  writeFileSync(join(fixtureDir, 'conflict.txt'), 'base line\n');
  writeFileSync(join(fixtureDir, 'app.log'), over.fixtureLog ?? '2026-12-15 INFO app started\n');
  writeFileSync(join(projectDir, 'src', 'app.ts'), 'export const realProject = "untouched";\n');
  writeFileSync(join(projectDir, 'db.json'), '{"real":true}\n');
  return { root, fixtureDir, projectDir, workspaceRoot: join(root, 'lab-ws') };
}

interface LevelsProbe {
  levels(): Promise<LevelInfo[]>;
  calls: number;
}

function fakeLevels(available: readonly SandboxLevel[]): LevelsProbe {
  const probe: LevelsProbe = {
    calls: 0,
    async levels() {
      probe.calls += 1;
      return LEVELS.map((level) => ({
        level,
        available: available.includes(level),
        label: level === 'L0' ? 'reduced isolation (L0)' : `sandbox ${level}`,
        ...(available.includes(level) ? {} : { reason: `${level} unavailable on this host` }),
      }));
    },
  };
  return probe;
}

interface Lab {
  academy: ReturnType<typeof createFailureAcademy>;
  store: Store;
  instances: ReturnType<typeof createLearningInstances>;
  levels: LevelsProbe;
  projectBefore: string;
  fixtureBefore: string;
  /** Host-side seam counters for the provider-outage isolation checks. */
  routing: { fingerprint: string; providerContacts: number; eligibleCalls: number };
}

function makeLab(
  s: Scaffold,
  over: {
    available?: readonly SandboxLevel[];
    routing?: boolean;
    generateFake?: () => string;
  } = {},
): Lab {
  const store: Store = openStore(join(s.root, 'devweft.db'));
  const instances = createLearningInstances(store);
  const levels = fakeLevels(over.available ?? ['L0', 'L1', 'L2']);
  const routing = { fingerprint: 'eligible:free-model;q=41;cfg:v1', providerContacts: 0, eligibleCalls: 0 };
  const academy = createFailureAcademy({
    instances,
    fixtureDir: s.fixtureDir,
    workspaceRoot: s.workspaceRoot,
    levels,
    now: () => 1700000000000,
    ...(over.generateFake ? { generateFakeSecret: over.generateFake } : {}),
    ...(over.routing
      ? {
          routingFingerprint: () => {
            routing.eligibleCalls += 1;
            return routing.fingerprint;
          },
          providerContactCount: () => routing.providerContacts,
        }
      : {}),
  });
  return {
    academy,
    store,
    instances,
    levels,
    routing,
    projectBefore: treeFingerprint(s.projectDir),
    fixtureBefore: treeFingerprint(s.fixtureDir),
  };
}

function okValue<T>(outcome: FailureAcademyOutcome<T>): T {
  if (outcome.status !== 'ok') {
    assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  }
  return (outcome as { value: T }).value;
}

function refused<T>(outcome: FailureAcademyOutcome<T>, reason?: FailureAcademyRefusalReason): { reason: string; detail: string } {
  assert.equal(outcome.status, 'refused', 'expected refused, got ok');
  if (reason !== undefined) assert.equal((outcome as { reason: string }).reason, reason);
  return outcome as { reason: string; detail: string };
}

function instanceOk<T>(outcome: LearningInstanceOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

const seedFor = (family: FaultFamily) => ({
  instanceId: `fa-${family}`,
  workspaceId: `fa-ws-${family}`,
  family,
});

function wsDir(s: Scaffold, workspaceId: string): string {
  return join(s.workspaceRoot, workspaceId);
}

test('catalogue names exactly the six EDU-08 families, labelled simulated, secret-leak risky at L1', () => {
  assert.deepEqual([...FAULT_FAMILIES], [
    'db-corrupt-restore',
    'secret-leak',
    'provider-outage',
    'bad-release',
    'merge-conflict',
    'storage-limit',
  ]);
  for (const family of FAULT_FAMILIES) {
    const def = faultFamilyDef(family);
    assert.ok(def, `catalogue defines ${family}`);
    assert.equal(def.family, family);
    assert.equal(def.label, FAILURE_ACADEMY_LABEL);
    assert.ok(isFaultFamily(family));
  }
  const leak = faultFamilyDef('secret-leak');
  assert.equal(leak?.risky, true);
  assert.equal(leak?.requiredLevel, 'L1');
  assert.equal(isFaultFamily('wipe-disk'), false);
  assert.equal(faultFamilyDef('wipe-disk'), null);
});

test('unknown fault family is refused at load naming it; no instance or workspace starts (4.1)', async () => {
  const s = scaffold();
  const lab = makeLab(s);
  try {
    const outcome = await lab.academy.seedLab({
      instanceId: 'fa-wipe',
      workspaceId: 'fa-ws-wipe',
      // Cast: the refusal must hold for unvalidated pack-supplied names too.
      family: 'wipe-disk' as FaultFamily,
    });
    const r = refused(outcome, 'unknown-fault-family');
    assert.ok(r.detail.includes('wipe-disk'));
    assert.equal(lab.store.getLearningInstance('fa-wipe'), null, 'no instance row created');
    assert.equal(existsSync(wsDir(s, 'fa-ws-wipe')), false, 'no workspace created');
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('AC-26: corrupt synthetic rows, restore from the authored backup fixture, restored-hash verification; real data untouched (4.1/4.2)', async () => {
  const s = scaffold();
  const lab = makeLab(s);
  try {
    const seeded = okValue(await lab.academy.seedLab(seedFor('db-corrupt-restore')));
    assert.equal(seeded.status, 'seeded');
    assert.equal(seeded.verified, false);
    assert.equal(seeded.label, FAILURE_ACADEMY_LABEL);
    assert.match(seeded.snapshotSha256, /^[0-9a-f]{64}$/);
    const dbPath = join(wsDir(s, 'fa-ws-db-corrupt-restore'), 'db.json');
    assert.equal(readFileSync(dbPath, 'utf8'), DB_ROWS);

    const injected = okValue(await lab.academy.injectFault('fa-db-corrupt-restore'));
    assert.equal(injected.status, 'injected');
    assert.equal(injected.label, FAILURE_ACADEMY_LABEL);
    assert.notEqual(readFileSync(dbPath, 'utf8'), DB_ROWS, 'synthetic rows corrupted in the lab copy');
    assert.equal(treeFingerprint(s.projectDir), lab.projectBefore, 'real project untouched');
    assert.equal(treeFingerprint(s.fixtureDir), lab.fixtureBefore, 'authored fixtures (incl. backup) untouched — real backup subsystem never used');

    // Claiming recovery without restoring verifies nothing.
    okValue(lab.academy.claimRecovery('fa-db-corrupt-restore', 'I restored it, trust me'));
    const claimed = okValue(lab.academy.assess('fa-db-corrupt-restore'));
    assert.equal(claimed.verified, false);
    assert.ok(claimed.missingEvidence.some((m) => m.includes('restored-hash')));

    const recovered = okValue(lab.academy.recover('fa-db-corrupt-restore'));
    assert.equal(recovered.status, 'recovered');
    assert.equal(recovered.verified, false, 'recovery action alone never verifies');

    const verified = okValue(lab.academy.verifyRecovery('fa-db-corrupt-restore'));
    assert.equal(verified.status, 'verified');
    assert.equal(verified.verified, true);
    assert.equal(verified.recovery?.kind, 'restored-hash');
    assert.deepEqual(verified.missingEvidence, []);
    assert.equal(readFileSync(dbPath, 'utf8'), DB_ROWS);
    assert.equal(treeFingerprint(s.projectDir), lab.projectBefore);
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('provider-outage is lab-local simulated state: routing/quota/config unchanged, no provider contact, deterministic work continues (4.1)', async () => {
  const s = scaffold();
  const lab = makeLab(s, { routing: true });
  try {
    okValue(await lab.academy.seedLab(seedFor('provider-outage')));
    const baseFingerprint = lab.routing.fingerprint;
    const baseContacts = lab.routing.providerContacts;

    const injected = okValue(await lab.academy.injectFault('fa-provider-outage'));
    assert.equal(injected.label, FAILURE_ACADEMY_LABEL);
    assert.equal(lab.routing.providerContacts, baseContacts, 'no provider contacted by injection');
    assert.equal(lab.routing.fingerprint, baseFingerprint, 'real routing/eligible/quota/config unchanged by injection');

    // Deterministic work continues inside the lab while the outage is on.
    const mid = okValue(lab.academy.assess('fa-provider-outage'));
    assert.equal(mid.verified, false);
    assert.ok(mid.missingEvidence.length > 0);

    okValue(lab.academy.recover('fa-provider-outage'));
    const verified = okValue(lab.academy.verifyRecovery('fa-provider-outage'));
    assert.equal(verified.verified, true);
    assert.equal(lab.routing.providerContacts, baseContacts, 'no provider contacted or throttled across the whole drill');
    assert.equal(lab.routing.fingerprint, baseFingerprint);
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('claimed-but-unverified bad-release rollback does not complete; failing verification is named and reset is offered (4.2)', async () => {
  const s = scaffold();
  const lab = makeLab(s);
  try {
    okValue(await lab.academy.seedLab(seedFor('bad-release')));
    okValue(await lab.academy.injectFault('fa-bad-release'));
    const appPath = join(wsDir(s, 'fa-ws-bad-release'), 'src', 'app.ts');
    assert.equal(readFileSync(appPath, 'utf8'), APP_BAD, 'seeded regression shipped into the lab copy');

    // The learner claims the rollback without doing it: nothing completes.
    okValue(lab.academy.claimRecovery('fa-bad-release', 'rolled back, done'));
    const claimed = okValue(lab.academy.assess('fa-bad-release'));
    assert.equal(claimed.verified, false);
    assert.ok(claimed.missingEvidence.some((m) => m.includes('rollback')));

    // Rollback, then tamper: verification must fail by hash, never by assertion.
    okValue(lab.academy.recover('fa-bad-release'));
    assert.equal(readFileSync(appPath, 'utf8'), APP_GOOD);
    writeFileSync(appPath, 'export const VERSION = "tampered";\n');
    const failed = okValue(lab.academy.verifyRecovery('fa-bad-release'));
    assert.equal(failed.verified, false);
    assert.equal(failed.status, 'recovered');
    assert.ok(
      failed.missingEvidence.some((m) => m.includes('rollback-verification') && m.includes('hash')),
      `failing verification named: ${failed.missingEvidence.join('; ')}`,
    );

    // The pinned snapshot is offered for reset, restoring only the lab copy.
    const reset = okValue(lab.academy.resetLab('fa-bad-release'));
    assert.equal(reset.status, 'seeded');
    assert.equal(reset.verified, false);
    assert.equal(readFileSync(appPath, 'utf8'), APP_GOOD);
    assert.equal(treeFingerprint(s.projectDir), lab.projectBefore);
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('merge-conflict and storage-limit recover and verify by host checks (4.2)', async () => {
  const s = scaffold();
  const lab = makeLab(s);
  try {
    // merge-conflict: markers injected; resolution written; verify = marker-free.
    okValue(await lab.academy.seedLab(seedFor('merge-conflict')));
    okValue(await lab.academy.injectFault('fa-merge-conflict'));
    const conflictPath = join(wsDir(s, 'fa-ws-merge-conflict'), 'conflict.txt');
    assert.ok(readFileSync(conflictPath, 'utf8').includes('<<<<<<<'));
    const earlyVerify = okValue(lab.academy.verifyRecovery('fa-merge-conflict'));
    assert.equal(earlyVerify.verified, false, 'conflict markers present: not verified');
    okValue(lab.academy.recover('fa-merge-conflict', { content: 'resolved line\n' }));
    assert.equal(okValue(lab.academy.verifyRecovery('fa-merge-conflict')).verified, true);

    // storage-limit: bounded lab quota filled; authored cleanup clears it.
    okValue(await lab.academy.seedLab(seedFor('storage-limit')));
    okValue(await lab.academy.injectFault('fa-storage-limit'));
    assert.ok(existsSync(join(wsDir(s, 'fa-ws-storage-limit'), 'fill.bin')));
    const overLimit = okValue(lab.academy.verifyRecovery('fa-storage-limit'));
    assert.equal(overLimit.verified, false);
    okValue(lab.academy.recover('fa-storage-limit'));
    assert.equal(okValue(lab.academy.verifyRecovery('fa-storage-limit')).verified, true);
    assert.equal(treeFingerprint(s.projectDir), lab.projectBefore);
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('host fake secret: reserved non-vendor format, unique per generation, matches no vendor shape (4.3)', () => {
  const a = generateFakeSecret();
  const b = generateFakeSecret();
  assert.notEqual(a, b);
  assert.ok(a.startsWith('dwfake_'), a);
  assert.match(a, /^dwfake_[A-Za-z0-9]{16,}$/);
  for (const vendor of [/\bsk-[A-Za-z0-9_-]{10,}/, /\bAIza[A-Za-z0-9_-]{10,}/, /\bghp_[A-Za-z0-9]{20,}/, /\bxox[A-Za-z0-9-]{10,}/, /\bAKIA[A-Z0-9]{16}\b/]) {
    assert.equal(vendor.test(a), false, `fake must not match vendor shape ${vendor}`);
  }
  assert.equal(FAKE_SECRET_KIND, 'synthetic-fake-secret');
});

test('the vault leak guard fires on the host fake in the lab, by file/line/kind only; the shared redactor redacts it as that kind (4.3)', async () => {
  const s = scaffold();
  const lab = makeLab(s, { generateFake: () => `dwfake_${'a'.repeat(32)}` });
  try {
    okValue(await lab.academy.seedLab(seedFor('secret-leak')));
    const injected = okValue(await lab.academy.injectFault('fa-secret-leak'));
    const logPath = join(wsDir(s, 'fa-ws-secret-leak'), 'app.log');
    const logText = readFileSync(logPath, 'utf8');
    const fake = /dwfake_[A-Za-z0-9]+/.exec(logText)?.[0];
    assert.ok(fake, 'host fake planted in lab logs host-side');
    assert.ok(!JSON.stringify(injected).includes(fake), 'injected record never echoes the fake value');

    // Guard: a lab diff adding the leaked line is flagged by file/line/kind.
    const diff = [
      'diff --git a/app.log b/app.log',
      '+++ b/app.log',
      '@@ -1 +1,2 @@',
      ' 2026-12-15 INFO app started',
      `+2026-12-15 ERROR credential=${fake}`,
    ].join('\n');
    const findings = scanDiffText(diff, []);
    assert.equal(findings.length, 1);
    assert.deepEqual(findings[0], { file: 'app.log', line: 2, kind: 'synthetic-fake-secret' });

    // Shared redactor: redacts as the synthetic kind, raw value gone.
    const redactor = createRedactor();
    const redacted = redactor.redact(`credential=${fake} done`);
    assert.equal(redacted, 'credential=[REDACTED:synthetic-fake-secret] done');
    assert.ok(!redacted.includes(fake));
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('secret-leak recovery: redaction + synthetic rotation records verify; the raw fake never reaches records, attempts or exports (4.2/4.3)', async () => {
  const s = scaffold();
  const fake = `dwfake_${'b'.repeat(32)}`;
  const lab = makeLab(s, { generateFake: () => fake });
  try {
    okValue(await lab.academy.seedLab(seedFor('secret-leak')));
    const injected = okValue(await lab.academy.injectFault('fa-secret-leak'));
    assert.ok(injected.leak, 'leak info recorded');
    assert.equal(injected.leak?.patternKind, 'synthetic-fake-secret');
    assert.equal(injected.leak?.file, 'app.log');
    assert.ok((injected.leak?.line ?? 0) >= 1);
    assert.ok(!JSON.stringify(injected).includes(fake));

    const recovered = okValue(lab.academy.recover('fa-secret-leak'));
    assert.equal(recovered.status, 'recovered');
    assert.equal(recovered.verified, false, 'redact+rotate alone never verifies without the check');
    assert.ok(recovered.leak?.rotationRecordId, 'synthetic rotation record exists');
    assert.ok(!JSON.stringify(recovered).includes(fake));

    const redactedLog = readFileSync(join(wsDir(s, 'fa-ws-secret-leak'), 'app.redacted.log'), 'utf8');
    assert.ok(redactedLog.includes('[REDACTED:synthetic-fake-secret]'));
    assert.ok(!redactedLog.includes(fake));

    const verified = okValue(lab.academy.verifyRecovery('fa-secret-leak'));
    assert.equal(verified.verified, true);
    assert.equal(verified.recovery?.kind, 'redaction+rotation');
    assert.deepEqual(verified.missingEvidence, []);

    // Exports/shared evidence carry redacted output only.
    const exported = lab.academy.exportEvidence('fa-secret-leak');
    assert.equal(exported.status, 'ok');
    const text = exported.status === 'ok' ? exported.value.text : '';
    assert.ok(text.includes('[REDACTED:synthetic-fake-secret]') || text.includes('synthetic-fake-secret'));
    assert.ok(!text.includes(fake), 'raw fake absent from export');

    // Instance attempt trail (shared evidence shape) never echoes the fake.
    const snap = instanceOk(lab.instances.getInstance('fa-secret-leak'));
    assert.ok(!JSON.stringify(snap.attempts).includes(fake));
    assert.equal(treeFingerprint(s.projectDir), lab.projectBefore);
    assert.equal(treeFingerprint(s.fixtureDir), lab.fixtureBefore, 'pack fixtures never carried the fake');
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('a real-format secret in pack fixture text is refused at admission naming file/line/kind (4.3)', async () => {
  const s = scaffold({ fixtureLog: 'boot ok\napi_key=sk-projAbcdef1234567890\n' });
  const lab = makeLab(s);
  try {
    const outcome = await lab.academy.seedLab(seedFor('secret-leak'));
    const r = refused(outcome, 'secret-in-fixture');
    assert.ok(r.detail.includes('app.log'), r.detail);
    assert.ok(r.detail.includes('openai-key'), r.detail);
    assert.ok(!r.detail.includes('sk-projAbcdef1234567890'), 'refusal never echoes the secret value');
    assert.equal(lab.store.getLearningInstance('fa-secret-leak'), null, 'no instance starts on a refused pack');
    assert.equal(existsSync(wsDir(s, 'fa-ws-secret-leak')), false);
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('fence: risky family below its sandbox floor is refused unconditionally naming the level — counting proof nothing starts (4.4)', async () => {
  const s = scaffold();
  const lab = makeLab(s, { available: ['L0'] }); // L0-only host (native Windows shape)
  try {
    const callsBefore = lab.levels.calls;
    const outcome = await lab.academy.seedLab(seedFor('secret-leak'));
    const r = refused(outcome, 'below-sandbox-floor');
    assert.ok(r.detail.includes('L1'), `required level named: ${r.detail}`);
    assert.ok(r.detail.includes('reduced isolation'), `reduced-isolation limit named: ${r.detail}`);
    assert.ok(lab.levels.calls > callsBefore, 'floor probe consulted before any action');
    assert.equal(lab.store.getLearningInstance('fa-secret-leak'), null, 'counting proof: no Store row outside lab scope — none at all');
    assert.equal(existsSync(wsDir(s, 'fa-ws-secret-leak')), false, 'counting proof: no workspace/process started');

    // No override exists: an override-shaped field changes nothing.
    const admitted = await admitFaultFamily('secret-leak', {
      levels: lab.levels,
      // Deliberately malformed extra: caller smuggles an override attempt.
      override: true,
    } as unknown as { levels: LevelsProbe });
    assert.equal(admitted.ok, false);
    assert.ok(admitted.ok === false && admitted.detail.includes('L1'));

    // Data reading still works on the L0-only host: the catalogue and a
    // non-risky family are usable (honest refusal, not a dead lab area).
    assert.ok(faultFamilyDef('secret-leak'));
    const seeded = okValue(await lab.academy.seedLab(seedFor('provider-outage')));
    assert.equal(seeded.family, 'provider-outage');
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('fence: fault target outside the disposable workspace is refused naming the target; nothing injected (4.4)', async () => {
  const s = scaffold();
  const lab = makeLab(s);
  try {
    for (const target of ['../vault/keys.json', '/home/learner/real-project/src/app.ts', 'vault/secret-store.json', '..\\real\\app.ts']) {
      const outcome = await lab.academy.seedLab({
        ...seedFor('db-corrupt-restore'),
        targetPath: target,
      });
      const r = refused(outcome, 'target-outside-workspace');
      assert.ok(r.detail.includes(target.split('\\').join('/')) || r.detail.includes(target), `target named for ${target}: ${r.detail}`);
    }
    assert.equal(lab.store.getLearningInstance('fa-db-corrupt-restore'), null);
    assert.equal(existsSync(wsDir(s, 'fa-ws-db-corrupt-restore')), false);
    assert.equal(treeFingerprint(s.projectDir), lab.projectBefore);
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('reset restores only the lab snapshot: real project, sibling instance and fixtures untouched; lab rows cleared (4.4)', async () => {
  const s = scaffold();
  const lab = makeLab(s);
  try {
    instanceOk(lab.instances.createInstance({
      instanceId: 'sibling-1',
      packId: 'other-pack',
      packVersion: '1.0.0',
      packDigest: 'sha256:sib',
      lockRef: 'lock-1',
      locale: 'en',
      goals: ['keep me'],
      assistanceMode: 'full-guidance',
      projectRef: 'proj-1',
      rubricVersion: 'rubric-1',
      requiredPrimitives: [{ id: 'other-pack.intro', kind: 'content-block' }],
    }));

    okValue(await lab.academy.seedLab(seedFor('db-corrupt-restore')));
    okValue(await lab.academy.injectFault('fa-db-corrupt-restore'));
    const dbPath = join(wsDir(s, 'fa-ws-db-corrupt-restore'), 'db.json');
    assert.notEqual(readFileSync(dbPath, 'utf8'), DB_ROWS);

    const reset = okValue(lab.academy.resetLab('fa-db-corrupt-restore'));
    assert.equal(reset.status, 'seeded');
    assert.equal(reset.verified, false);
    assert.equal(readFileSync(dbPath, 'utf8'), DB_ROWS, 'lab snapshot restored in the disposable copy only');

    assert.equal(treeFingerprint(s.projectDir), lab.projectBefore, 'real project unchanged');
    assert.equal(treeFingerprint(s.fixtureDir), lab.fixtureBefore, 'fixtures unchanged');
    assert.equal(instanceOk(lab.instances.getInstance('sibling-1')).instance.instanceId, 'sibling-1', 'sibling instance untouched');
    const snap = instanceOk(lab.instances.getInstance('fa-db-corrupt-restore'));
    assert.equal(snap.attempts.length, 0, 'lab attempt rows cleared by reset (lab scope only)');
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('unknown labs refuse honestly; viewing advances nothing', async () => {
  const s = scaffold();
  const lab = makeLab(s);
  try {
    refused(lab.academy.assess('nope'), 'unknown-lab');
    refused(await lab.academy.injectFault('nope'), 'unknown-lab');

    const seeded = okValue(await lab.academy.seedLab(seedFor('storage-limit')));
    const assessed = okValue(lab.academy.assess('fa-storage-limit'));
    assert.deepEqual(assessed, seeded, 'reading the lab changes nothing');
    assert.ok(assessed.missingEvidence.length > 0, 'missing evidence named while viewing');
    const snap = instanceOk(lab.instances.getInstance('fa-storage-limit'));
    assert.equal(snap.attempts.length, 0, 'assess/snapshot recorded no evidence');
    // Recovery/verification before injection refuse out of order.
    refused(lab.academy.recover('fa-storage-limit'), 'out-of-order');
    refused(lab.academy.verifyRecovery('fa-storage-limit'), 'out-of-order');
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});
