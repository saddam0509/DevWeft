import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createRemoteService } from '../remote/index.ts';
import type { GitRunner, GitRunResult } from '../checkout/index.ts';
import { scanBranchDiff } from '../vault/index.ts';
import { apartmentFixtureActors } from './apartment-fixtures.ts';
import {
  createApartmentReferenceService,
  createSyntheticClock,
  type ReferenceOutcome,
} from './apartment-reference.ts';
import {
  APARTMENT_GATING_CHECK_IDS,
  APARTMENT_GATING_STATES,
  apartmentGatingChapterGate,
  runApartmentGatingCheck,
  runApartmentGatingChecks,
  runDeclinedExternalActionGating,
  runApprovedPushGating,
  type ApartmentGatingCheckId,
  type ApartmentGatingCheckResult,
} from './apartment-gating.ts';

// Task 3.3 (apartment-maintenance-mission; DW-026, DW-023; design D5/D7;
// QA-09/QA-10): declining GitHub/hosting keeps the local route fully usable
// with zero network-seam invocations, and an approved push (stubbed runners
// over a local bare remote only — never a real network remote) touches only
// the authorised branch and commits no secrets. The secret gate is the
// vault leak guard (`scanBranchDiff`, fail-closed on `unavailable`); the
// push admission seam is `RemoteService.checkPush`/`push`, which records
// every refusal as an event. Everything runs in a disposable temp dir.

const gitEnv = {
  ...process.env,
  GIT_AUTHOR_NAME: 'apartment-gating-test',
  GIT_AUTHOR_EMAIL: 'apartment-gating-test@example.invalid',
  GIT_COMMITTER_NAME: 'apartment-gating-test',
  GIT_COMMITTER_EMAIL: 'apartment-gating-test@example.invalid',
};

const PROJECT_ID = 'apartment-flagship';
const TASK_BRANCH = 'task/apt01-local-run';
const FAKE_GH_TOKEN = ['ghp_', 'gatingtestfake0000000000000000000000000'].join('');
const FAKE_OPENAI_KEY = ['sk-', 'gatingtestfake000000000000'].join('');
const FAKE_PRIVATE_KEY_HEADER = ['-----BEGIN ', 'PRIVATE KEY-----'].join('');
const SECRET_LINES = [`token ${FAKE_GH_TOKEN}`, `key ${FAKE_OPENAI_KEY}`, `${FAKE_PRIVATE_KEY_HEADER} evidence`];

const nadia = { id: 'resident-4b', name: 'Nadia Rahman', role: 'resident' as const, apartment: '4B' };
const tomasz = { id: 'manager', name: 'Tomasz Nowak', role: 'manager' as const };

function ok<T>(outcome: ReferenceOutcome<T>): Extract<ReferenceOutcome<T>, { ok: true }> {
  if (!outcome.ok) throw new Error(outcome.detail);
  return outcome;
}

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: gitEnv });
  assert.equal(r.status, 0, `git ${args.join(' ')} failed: ${r.stderr ?? ''}`);
  return (r.stdout ?? '').trim();
}

function gitFiles(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: gitEnv });
  return (r.stdout ?? '').trim();
}

function bareRef(bare: string, ref: string): string | null {
  const r = spawnSync('git', ['-C', bare, 'rev-parse', '--verify', '--quiet', ref], { encoding: 'utf8', env: gitEnv });
  return r.status === 0 ? (r.stdout ?? '').trim() : null;
}

function bareTreeText(bare: string, branch: string): string | null {
  const list = gitFiles(bare, 'ls-tree', '-r', '--name-only', branch);
  if (list === '') return null;
  const parts: string[] = [];
  for (const file of list.split('\n')) {
    parts.push(gitFiles(bare, 'show', `${branch}:${file}`));
  }
  return parts.join('\n');
}

interface Fixture {
  root: string;
  repo: string;
  bare: string;
  store: Store;
  gitCalls: string[][];
  networkAttempts: () => number;
  svc: ReturnType<typeof createApartmentReferenceService>;
  clock: ReturnType<typeof createSyntheticClock>;
}

function makeFixture(): Fixture {
  const root = mkdtempSync(join(tmpdir(), 'dw-apartment-gating-'));
  const repo = join(root, 'repo');
  mkdirSync(repo, { recursive: true });
  git(repo, 'init', '-q', '-b', 'main');
  writeFileSync(join(repo, 'README.md'), 'flagship\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '-q', '-m', 'init');

  const bare = join(root, 'remote.git');
  git(root, 'clone', '-q', '--bare', repo, bare);
  // A task branch with one local commit of learner work.
  git(repo, 'checkout', '-q', '-b', TASK_BRANCH);
  writeFileSync(join(repo, 'work.txt'), 'local flagship work\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '-q', '-m', 'local flagship work');
  git(repo, 'checkout', '-q', 'main');

  const store = openStore(join(root, 'devweft.db'));
  const clock = createSyntheticClock('2026-12-01T09:00:00.000Z');
  const svc = createApartmentReferenceService({
    actors: apartmentFixtureActors(),
    clock,
    databasePath: join(root, 'apartment.db'),
  });
  const gitCalls: string[][] = [];
  return { root, repo, bare, store, gitCalls, networkAttempts: () => gitCalls.filter((c) => c.includes('push') || c.includes('ls-remote')).length, svc, clock };
}

/** A runner that executes for real (local bare only) but records every invocation. */
function countingRunner(fx: Fixture): GitRunner {
  return (args, opts): GitRunResult => {
    fx.gitCalls.push([...args]);
    const r = spawnSync('git', args, { cwd: opts?.cwd, encoding: 'utf8', env: gitEnv, maxBuffer: 16 * 1024 * 1024 });
    return { status: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
  };
}

function teardown(fx: Fixture): void {
  fx.svc.close();
  fx.store.close();
  rmSync(fx.root, { recursive: true, force: true });
}

function byId(results: readonly ApartmentGatingCheckResult[], id: ApartmentGatingCheckId): ApartmentGatingCheckResult {
  const found = results.find((r) => r.id === id);
  assert.ok(found, `missing gating result ${id}`);
  return found;
}

/** Drive the local route one step (submit + manager acknowledge/assign summary). */
function localRunStep(svc: ReturnType<typeof createApartmentReferenceService>): string {
  const submitted = ok(svc.submitComplaint(nadia, {
    title: 'Water pump stopped',
    description: 'No cold water on the fourth floor since 7am (fixture water-pump-4b).',
    apartment: '4B',
  })).value;
  ok(svc.transitionComplaint(tomasz, submitted.ref, { to: 'acknowledged' }));
  ok(svc.transitionComplaint(tomasz, submitted.ref, {
    to: 'assigned',
    technician: { name: 'Fictional Fred', trade: 'Pump engineer' },
    scheduledFor: '2026-12-01T10:00:00.000Z',
  }));
  const view = ok(svc.getComplaint(tomasz, submitted.ref)).value;
  assert.equal(view.status, 'assigned');
  return submitted.ref;
}

test('(QA-09) declining external actions keeps the local route fully usable with zero network-seam invocations', async () => {
  const fx = makeFixture();
  try {
    const gitCalls: string[][] = [];
    const ghCalls: string[][] = [];
    const runner: GitRunner = (args, opts): GitRunResult => {
      gitCalls.push([...args]);
      const r = spawnSync('git', args, { cwd: opts?.cwd, encoding: 'utf8', env: gitEnv, maxBuffer: 16 * 1024 * 1024 });
      return { status: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
    };
    const remote = createRemoteService({
      store: fx.store,
      gitRunner: runner,
      ghRunner: (args) => { ghCalls.push([...args]); return { status: 0, stdout: '', stderr: '' }; },
    });

    // The learner declines: no remote is ever connected, no hosting publish.
    assert.equal(remote.status(PROJECT_ID), null);
    assert.deepEqual(remote.checkPush({ projectId: PROJECT_ID, ref: TASK_BRANCH }), { allowed: false, reason: 'no-remote' });
    // Even an explicit push attempt is refused before any git network seam.
    const pushBefore = gitCalls.filter((c) => c.includes('push') || c.includes('ls-remote')).length;
    const refused = await remote.push({ projectId: PROJECT_ID, repositoryPath: fx.repo, ref: TASK_BRANCH });
    assert.deepEqual(refused, { ok: false, reason: 'no-remote', attempts: 0 });
    assert.equal(gitCalls.filter((c) => c.includes('push') || c.includes('ls-remote')).length, pushBefore);
    // GitHub ops without an approved remote/scope make zero gh calls.
    const ghOutcome = await remote.githubOp({ projectId: PROJECT_ID, op: 'open-pr', branch: TASK_BRANCH });
    assert.equal(ghOutcome.ok, false);
    assert.equal(ghCalls.length, 0);

    // The local route is fully usable: local git commit, local run, tests.
    const ref = localRunStep(fx.svc);
    assert.match(ref, /^APT-/);
    git(fx.repo, 'checkout', '-q', TASK_BRANCH);
    writeFileSync(join(fx.repo, 'local-note.txt'), 'local only, no remote\n');
    git(fx.repo, 'add', '.');
    git(fx.repo, 'commit', '-q', '-m', 'local-only flagship work');
    const localSha = git(fx.repo, 'rev-parse', 'HEAD');
    assert.ok(localSha.length > 0);
    // Nothing reached the bare remote; the only remote event is the refusal.
    assert.equal(bareRef(fx.bare, `refs/heads/${TASK_BRANCH}`), null);
    const events = fx.store.listEvents({ limit: 10000 }).filter((e) => e.kind.startsWith('remote.'));
    assert.ok(events.every((e) => e.kind === 'remote.push-refused' || e.kind === 'remote.github-refused'), JSON.stringify(events));
    assert.equal(remote.status(PROJECT_ID), null);

    // The module's own QA-09 check agrees, offline and deterministically.
    const result = await runDeclinedExternalActionGating({
      store: fx.store,
      repositoryPath: fx.repo,
      barePath: fx.bare,
      taskBranch: TASK_BRANCH,
      projectId: PROJECT_ID,
      gitRunner: countingRunner(fx),
      ghRunner: () => { throw new Error('gh seam must not be invoked after decline'); },
      localRun: () => localRunStep(fx.svc),
    });
    assert.equal(result.status, 'passed', result.detail);
    assert.equal(result.networkAttempts, 0);
    assert.equal(result.localRouteUsable, true);
    assert.equal(result.externalMutations, 0);
  } finally {
    teardown(fx);
  }
});

test('(QA-10) an approved push touches only the authorised branch and commits no secrets', async () => {
  const fx = makeFixture();
  try {
    const remote = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    remote.connect({ projectId: PROJECT_ID, url: fx.bare, scopes: ['push-task'], authMethod: 'gh' });
    const bareBefore = {
      main: bareRef(fx.bare, 'refs/heads/main'),
      task: bareRef(fx.bare, `refs/heads/${TASK_BRANCH}`),
      integration: bareRef(fx.bare, 'refs/heads/ai/integration'),
    };
    const localTaskSha = git(fx.repo, 'rev-parse', TASK_BRANCH);
    assert.deepEqual(remote.checkPush({ projectId: PROJECT_ID, ref: TASK_BRANCH }), { allowed: true });

    const outcome = await remote.push({ projectId: PROJECT_ID, repositoryPath: fx.repo, ref: TASK_BRANCH });
    assert.equal(outcome.ok, true, JSON.stringify(outcome));
    // Only the authorised branch moved, to exactly the local commit.
    assert.equal(bareRef(fx.bare, `refs/heads/${TASK_BRANCH}`), localTaskSha);
    assert.equal(bareRef(fx.bare, 'refs/heads/main'), bareBefore.main);
    assert.equal(bareRef(fx.bare, 'refs/heads/ai/integration'), bareBefore.integration);
    // The pushed tree carries no secret-shaped content.
    const tree = bareTreeText(fx.bare, TASK_BRANCH);
    assert.ok(tree !== null, 'bare tree must be readable');
    const treeText = tree ?? '';
    assert.ok(!treeText.includes(FAKE_GH_TOKEN) && !treeText.includes(FAKE_PRIVATE_KEY_HEADER), treeText);
    // The vault leak guard scans the branch diff clean (it must actually run).
    git(fx.repo, 'checkout', '-q', TASK_BRANCH);
    const scan = scanBranchDiff(fx.repo, 'main', []);
    assert.equal(scan.status, 'scanned', scan.status === 'unavailable' ? scan.detail : '');
    if (scan.status === 'scanned') assert.deepEqual(scan.findings, []);
  } finally {
    teardown(fx);
  }
});

test('(QA-10) a secret on the branch is refused by the leak guard and never pushed', async () => {
  const fx = makeFixture();
  try {
    git(fx.repo, 'checkout', '-q', TASK_BRANCH);
    writeFileSync(join(fx.repo, 'leaked.txt'), `${SECRET_LINES.join('\n')}\n`);
    git(fx.repo, 'add', '.');
    git(fx.repo, 'commit', '-q', '-m', 'accidental secret');
    const scan = scanBranchDiff(fx.repo, 'main', []);
    assert.equal(scan.status, 'scanned', scan.status === 'unavailable' ? scan.detail : '');
    if (scan.status === 'scanned') {
      assert.ok(scan.findings.length >= 1, 'the secret must be found');
      assert.ok(scan.findings.every((f) => f.file === 'leaked.txt'), JSON.stringify(scan.findings));
      // Findings name file/line/kind only — never the secret value.
      assert.ok(!JSON.stringify(scan.findings).includes(FAKE_GH_TOKEN));
    }
    // The gating check refuses the approved push before any push seam runs.
    const result = await runApprovedPushGating({
      repositoryPath: fx.repo,
      barePath: fx.bare,
      taskBranch: TASK_BRANCH,
      baseRef: 'main',
    });
    assert.equal(result.status, 'passed', result.detail);
    assert.equal(result.state, 'refused');
    assert.equal(result.pushAttempted, false);
    assert.equal(result.secretFindings, scan.status === 'scanned' ? scan.findings.length : 0);
    assert.ok(result.secretFindings >= 2);
    assert.equal(result.touchedBranches.length, 0);
    assert.equal(bareRef(fx.bare, `refs/heads/${TASK_BRANCH}`), null);
  } finally {
    teardown(fx);
  }
});

test('(QA-09/QA-10) the gating suite is deterministic, offline, and maps onto the chapter gate', async () => {
  const fx = makeFixture();
  try {
    const suite = await runApartmentGatingChecks({
      store: fx.store,
      repositoryPath: fx.repo,
      barePath: fx.bare,
      taskBranch: TASK_BRANCH,
      projectId: PROJECT_ID,
      gitRunner: countingRunner(fx),
      ghRunner: () => ({ status: 0, stdout: '', stderr: '' }),
      localRun: () => localRunStep(fx.svc),
    });
    assert.equal(suite.online, false);
    assert.equal(suite.networkAttempts, 0);
    assert.deepEqual(suite.results.map((r) => r.id), [...APARTMENT_GATING_CHECK_IDS]);
    for (const r of suite.results) assert.equal(r.status, 'passed', `${r.id}: ${r.detail}`);
    assert.equal(suite.passed, true);
    // Determinism: the same checks over a fresh, identically-shaped fixture
    // produce identical results (refs reset; the approved push re-lands).
    const fx2 = makeFixture();
    try {
      const again = await runApartmentGatingChecks({
        store: fx2.store, repositoryPath: fx2.repo, barePath: fx2.bare, taskBranch: TASK_BRANCH,
        projectId: PROJECT_ID, gitRunner: countingRunner(fx2),
        ghRunner: () => ({ status: 0, stdout: '', stderr: '' }),
        localRun: () => localRunStep(fx2.svc),
      });
      assert.deepEqual(again, suite);
    } finally {
      teardown(fx2);
    }
    // Chapter gate mapping.
    const gate = apartmentGatingChapterGate(suite);
    assert.equal(gate.check, 'tests-pass');
    assert.equal(gate.passed, true);
    assert.equal(gate.reason, null);
    // States are the honest closed set only.
    assert.deepEqual([...APARTMENT_GATING_STATES], ['declined', 'approved-scoped', 'refused']);
  } finally {
    teardown(fx);
  }
});

test('(QA-13) a forced failure and an unavailable secret seam stay failed with a retest path, never faked green', async () => {
  const fx = makeFixture();
  try {
    const forced = await runApartmentGatingChecks({
      store: fx.store, repositoryPath: fx.repo, barePath: fx.bare, taskBranch: TASK_BRANCH,
      projectId: PROJECT_ID,
      gitRunner: countingRunner(fx),
      ghRunner: () => ({ status: 0, stdout: '', stderr: '' }),
      localRun: () => localRunStep(fx.svc),
      forcedFailureIds: ['QA-09'],
    });
    const qa09 = byId(forced.results, 'QA-09');
    assert.equal(qa09.status, 'failed');
    assert.match(qa09.detail, /forced failure/i);
    assert.match(qa09.retest, /runApartmentGatingCheck\('QA-09'\)/);
    assert.equal(forced.passed, false);
    const gate = apartmentGatingChapterGate(forced);
    assert.equal(gate.passed, false);
    assert.equal(gate.reason, 'tests-failed');
    // The retest path works: rerunning QA-09 alone passes.
    const retest = await runApartmentGatingCheck('QA-09', {
      store: fx.store, repositoryPath: fx.repo, barePath: fx.bare, taskBranch: TASK_BRANCH,
      projectId: PROJECT_ID, gitRunner: countingRunner(fx),
      ghRunner: () => ({ status: 0, stdout: '', stderr: '' }),
      localRun: () => localRunStep(fx.svc),
    });
    assert.equal(retest.status, 'passed', retest.detail);

    // Unavailable secret seam: the approved-push check refuses rather than
    // reporting "no secrets" from a scan that never ran.
    const unavailable = await runApprovedPushGating({
      repositoryPath: join(fx.root, 'missing-checkout'),
      barePath: fx.bare,
      taskBranch: TASK_BRANCH,
      baseRef: 'main',
    });
    assert.equal(unavailable.state, 'refused');
    assert.equal(unavailable.status, 'failed');
    assert.match(unavailable.detail, /unavailable/i);
    assert.equal(unavailable.pushAttempted, false);
    assert.ok(!existsSync(join(fx.root, 'missing-checkout')));
  } finally {
    teardown(fx);
  }
});

test('throwing local run and unknown ids fail closed with evidence, never swallowed as a pass', async () => {
  const fx = makeFixture();
  try {
    const throwing = await runDeclinedExternalActionGating({
      store: fx.store, repositoryPath: fx.repo, barePath: fx.bare, taskBranch: TASK_BRANCH,
      projectId: PROJECT_ID, gitRunner: countingRunner(fx),
      ghRunner: () => ({ status: 0, stdout: '', stderr: '' }),
      localRun: () => { throw new Error('local run exploded (fixture)'); },
    });
    assert.equal(throwing.status, 'failed');
    assert.match(throwing.detail, /local run exploded/i);
    assert.equal(throwing.localRouteUsable, false);

    const unknown = await runApartmentGatingCheck('bogus' as never, {
      store: fx.store, repositoryPath: fx.repo, barePath: fx.bare, taskBranch: TASK_BRANCH,
      projectId: PROJECT_ID, gitRunner: countingRunner(fx),
      ghRunner: () => ({ status: 0, stdout: '', stderr: '' }),
      localRun: () => localRunStep(fx.svc),
    });
    assert.equal(unknown.status, 'failed');
    assert.match(unknown.detail, /unknown/i);

    // The flagship route text itself keeps the gating contract explicit.
    const content = readFileSync(new URL('./apartment-content.ts', import.meta.url), 'utf8');
    assert.match(content, /GitHub is optional and only with explicit consent/);
    assert.match(content, /local route must complete the mission alone/);
  } finally {
    teardown(fx);
  }
});
