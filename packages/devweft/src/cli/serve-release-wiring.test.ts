import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import { createLogger } from '../log/index.ts';
import { inspectIntake, landSkill, overrideSkill, promoteSkill } from '../skills/index.ts';
import { createServeDispatcher, createServeBrowser } from './serve.ts';
import type { ServeDispatcherOptions } from './serve.ts';
import type { Candidate } from '../models/index.ts';
import type { Principal } from '../api/index.ts';

// M3-08 (skill-registry + browser-manager deltas; ADR-024/026/017): dispatch
// activates a task's selected skills through one controller SkillRegistry
// into the checkout after it is created and before backend.start; any
// refused skill refuses the attempt with an `attempt-refused` event
// (reason `skill-refused`, per-skill reasons), releases the lease as other
// launch refusals do, and never starts the worker. Tasks without selected
// skills are unchanged. Test names are the delta-spec scenario titles.

const LOCAL: Principal = { kind: 'cli', id: 'owner', scopes: ['local'] };
const linuxOnly = process.platform !== 'linux';

function freeCandidate(over: Partial<Candidate> = {}): Candidate {
  return {
    provider: 'fakeprov', model: 'fake-1',
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true, overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-a', signedIn: true },
    ...over,
  };
}

/** Land + inspect + approve/promote one skill; returns its digest. The
 * built-in inspector flags these fixtures high risk (executable/reference
 * content), so approval goes through the owner override (reason required)
 * and then promotion — the same local-human path an owner uses. */
function landApproved(
  store: ReturnType<typeof openStore>,
  dataRoot: string,
  root: string,
  intakeId: string,
  name: string,
): { digest: string } {
  const src = join(root, intakeId);
  mkdirSync(join(src, 'references'), { recursive: true });
  writeFileSync(join(src, 'SKILL.md'), `---\nname: ${name}\ndescription: Does ${name} things.\n---\nBody\n`);
  writeFileSync(join(src, 'references', 'a.md'), 'ref\n');
  writeFileSync(join(src, 'LICENSE'), 'MIT License\n');
  landSkill(store, { dataRoot, sourceDir: src, intakeId, actor: 'test', origin: 'local-folder' });
  const inspected = inspectIntake(store, { dataRoot, intakeId });
  overrideSkill(store, { intakeId, principal: LOCAL, reason: 'test fixture: skill reviewed by owner' });
  promoteSkill(store, { dataRoot, intakeId, principal: LOCAL });
  return { digest: inspected.treeDigest };
}

/** Same as landApproved, but the skill is high risk, so the owner override
 * path (reason required) is used instead of one-click approval. */
function landApprovedViaOverride(
  store: ReturnType<typeof openStore>,
  dataRoot: string,
  root: string,
  intakeId: string,
  name: string,
): { digest: string } {
  const src = join(root, intakeId);
  mkdirSync(join(src, 'references'), { recursive: true });
  writeFileSync(join(src, 'SKILL.md'), `---\nname: ${name}\ndescription: Does ${name} things.\n---\nBody\n`);
  writeFileSync(join(src, 'references', 'a.md'), 'ref\n');
  // Write a lifecycle-hook file: this trips the built-in inspector's
  // high-risk (lifecycle-hook) rule, so `approveSkill` refuses and the
  // owner override path is needed.
  writeFileSync(join(src, 'hooks.json'), JSON.stringify({ hooks: { SessionStart: [{ command: 'echo hi' }] } }));
  writeFileSync(join(src, 'LICENSE'), 'MIT License\n');
  landSkill(store, { dataRoot, sourceDir: src, intakeId, actor: 'test', origin: 'local-folder' });
  const inspected = inspectIntake(store, { dataRoot, intakeId });
  overrideSkill(store, { intakeId, principal: LOCAL, reason: 'test fixture: lifecycle hook reviewed by owner' });
  promoteSkill(store, { dataRoot, intakeId, principal: LOCAL });
  return { digest: inspected.treeDigest };
}

interface World {
  dir: string;
  dataRoot: string;
  store: ReturnType<typeof openStore>;
  controller: ReturnType<typeof createController>;
  dispatcher: ReturnType<typeof createServeDispatcher>;
  starts: Array<Record<string, unknown>>;
  cleanup(): void;
}

function makeWorld(opts: { selectedSkills?: string[]; taskId?: string } = {}): World {
  const dir = mkdtempSync(join(tmpdir(), 'dw-m308-serve-'));
  const dataRoot = join(dir, 'data');
  mkdirSync(dataRoot, { recursive: true });
  const store = openStore(join(dir, 'store.db'));
  const controller = createController(store, {
    candidates: [freeCandidate()],
    projects: [{ id: 'p1', trainingConsent: true }],
  });
  const logger = createLogger({
    filePath: join(dir, 'logs', 'controller.jsonl'),
    tasksRoot: join(dir, 'logs', 'tasks'),
  });
  // A fake checkout provider: creating a directory is enough — dispatch
  // activation writes into it, and the fake backend observes the tree.
  const starts: Array<Record<string, unknown>> = [];
  const dispatcherOpts: ServeDispatcherOptions = {
    store, controller, logger,
    dataRoot,
    checkoutsRoot: join(dir, 'checkouts'),
    runtimeRoot: join(dir, 'runtime'),
    candidates: [freeCandidate()],
    repositories: { p1: dir },
    checkoutProvider: {
      async create(input) {
        const path = join(input.checkoutsRoot, input.projectId, input.taskId);
        mkdirSync(path, { recursive: true });
        return {
          path,
          branch: `task/${input.taskId}-${input.slug}`,
          repositoryPath: input.repositoryPath,
          objectsPath: join(input.repositoryPath, '.git', 'objects'),
          writablePaths: [path],
          readOnlyPaths: [],
        };
      },
      async remove() { /* test fake: keep the tree for assertions */ },
    },
    // Injectable backend seam: count starts and observe the checkout at
    // start time (proves activation happened before backend.start).
    backend: {
      async start(input) {
        starts.push({
          taskId: input.taskId,
          skills: [...input.skills],
          skillPresentAtStart: existsSync(
            join(input.checkout.path, '.opencode', 'skills', 'table-format', 'SKILL.md'),
          ),
        });
        return {
          pid: undefined,
          level: 'L0' as const,
          label: 'fake',
          taskId: input.taskId,
          attempt: 1,
          exit: Promise.resolve({ code: 0, signal: null, reason: 'completed' as const, level: 'L0' as const }),
          onOutput() { /* no output */ },
          taskComplete: Promise.resolve(false),
          checkpoints: Promise.resolve(0),
        };
      },
      async stop() { /* fake */ },
      async versionCheck() {
        return { definitionId: 'fake', foundVersion: '1.0.0', inRange: true, available: true, detail: 'fake' };
      },
      definitions: () => [],
    },
  };
  const dispatcher = createServeDispatcher(dispatcherOpts);
  const taskId = opts.taskId ?? 't1';
  controller.createTask({
    id: taskId, projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass',
    ...(opts.selectedSkills !== undefined ? { selectedSkills: opts.selectedSkills } : {}),
  });
  controller.tick(); // promote + lease
  return {
    dir, dataRoot, store, controller, dispatcher, starts,
    cleanup() { store.close(); rmSync(dir, { recursive: true, force: true }); },
  };
}

function refusedEvents(w: World, taskId: string): Array<Record<string, unknown>> {
  return w.store.listEvents({ projectId: 'p1' })
    .filter((e) => e.kind === 'attempt-refused' && e.taskId === taskId)
    .map((e) => e.payload as Record<string, unknown>);
}

test('Approved skills are present when the worker starts (scenario: Approved skills are present when the worker starts)', { skip: linuxOnly }, async () => {
  const w = makeWorld({ selectedSkills: ['table-format'] });
  try {
    landApproved(w.store, w.dataRoot, w.dir, 'intake-approved', 'table-format');
    const results = await w.dispatcher.dispatchLeased();
    assert.equal(results.length, 1);
    assert.equal(results[0]?.outcome, 'launched', `expected launched, got ${JSON.stringify(results[0])}`);
    assert.equal(w.starts.length, 1, 'backend started exactly once');
    assert.deepEqual(w.starts[0]?.skills, ['table-format'], 'backend still receives the skill names');
    assert.equal(w.starts[0]?.skillPresentAtStart, true, 'skill copied into the checkout before backend.start');
    const lease = w.store.currentLease('t1');
    assert.ok(lease, 'lease retained on success');
    assert.equal(refusedEvents(w, 't1').length, 0);
    await w.dispatcher.shutdown();
  } finally { w.cleanup(); }
});

test('Unapproved selected skill blocks launch (scenario: Unapproved selected skill blocks launch)', { skip: linuxOnly }, async () => {
  const w = makeWorld({ selectedSkills: ['ghost-skill'] });
  try {
    const leaseBefore = w.store.currentLease('t1');
    assert.ok(leaseBefore);
    const results = await w.dispatcher.dispatchLeased();
    assert.equal(w.starts.length, 0, 'backend.start was never called');
    assert.equal(results[0]?.outcome, 'refused');
    assert.equal(results[0]?.reason, 'skill-refused');
    const refused = refusedEvents(w, 't1');
    assert.equal(refused.length, 1, 'one attempt-refused event');
    assert.equal(refused[0]?.reason, 'skill-refused');
    const skills = refused[0]?.skills as Array<Record<string, unknown>>;
    assert.ok(Array.isArray(skills) && skills.length >= 1, 'per-skill reasons recorded');
    assert.equal(skills[0]?.name, 'ghost-skill');
    assert.match(String(skills[0]?.reason), /not approved|no registry entry/i);
    assert.equal(w.store.currentLease('t1'), null, 'lease released as for other launch refusals');
    assert.equal(w.store.getTask('t1')?.status, 'blocked', 'blocked, so it is not re-dispatched every tick');
    await w.dispatcher.shutdown();
  } finally { w.cleanup(); }
});

test('Task with no selected skills is unaffected (scenario: Task with no selected skills is unaffected)', { skip: linuxOnly }, async () => {
  const w = makeWorld({});
  try {
    const results = await w.dispatcher.dispatchLeased();
    assert.equal(results[0]?.outcome, 'launched');
    assert.equal(w.starts.length, 1);
    assert.deepEqual(w.starts[0]?.skills, [], 'no skills passed, none activated');
    assert.equal(refusedEvents(w, 't1').length, 0);
    await w.dispatcher.shutdown();
  } finally { w.cleanup(); }
});

test('Revoked selected skill blocks launch and backend.start is never called (scenario: Unapproved selected skill blocks launch)', { skip: linuxOnly }, async () => {
  const w = makeWorld({ selectedSkills: ['revoked-skill'] });
  try {
    landApprovedViaOverride(w.store, w.dataRoot, w.dir, 'intake-revoked', 'revoked-skill');
    const entry = w.store.getActiveSkillRegistryEntry('revoked-skill');
    assert.ok(entry);
    // Revoke through the registry module (local human principal).
    const { revokeSkill } = await import('../skills/index.ts');
    revokeSkill(w.store, { dataRoot: w.dataRoot, name: 'revoked-skill', principal: LOCAL });
    const results = await w.dispatcher.dispatchLeased();
    assert.equal(w.starts.length, 0, 'backend.start was never called');
    assert.equal(results[0]?.outcome, 'refused');
    assert.equal(results[0]?.reason, 'skill-refused');
    const refused = refusedEvents(w, 't1');
    assert.equal(refused.length, 1);
    const skills = refused[0]?.skills as Array<Record<string, unknown>>;
    assert.equal(skills[0]?.name, 'revoked-skill');
    assert.match(String(skills[0]?.reason), /revoked/i);
    assert.equal(w.store.currentLease('t1'), null, 'lease released');
    await w.dispatcher.shutdown();
  } finally { w.cleanup(); }
});

test('serve builds one controller browser manager with an empty engine registry when Playwright is absent', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-m308-browser-'));
  const dataRoot = join(dir, 'data');
  mkdirSync(dataRoot, { recursive: true });
  const store = openStore(join(dir, 'store.db'));
  try {
    const absent = async (): Promise<never> => {
      const err = new Error("Cannot find package 'playwright'") as Error & { code?: string };
      err.code = 'ERR_MODULE_NOT_FOUND';
      throw err;
    };
    void absent;
    const built = await createServeBrowser(store, dataRoot, absent as never);
    assert.equal(built.manager.engines().length, 0, 'empty engine registry when the optional package is absent');
    const leaseholder = createController(store, {
      candidates: [freeCandidate()],
      projects: [{ id: 'p1', trainingConsent: true }],
    });
    leaseholder.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    leaseholder.tick();
    const lease = store.currentLease('t1');
    assert.ok(lease);
    store.recordAttempt({ taskId: 't1', owner: lease.owner, token: lease.token, attempt: 1 });
    const result = built.evidence.checkResult({ check: 'visual', status: 'unsupported', reason: 'no engine' });
    assert.equal(result.status, 'unsupported');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('serve builds an empty browser registry for the packaged (SEA) absence shape instead of throwing', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-m13-browser-'));
  const dataRoot = join(dir, 'data');
  mkdirSync(dataRoot, { recursive: true });
  const store = openStore(join(dir, 'store.db'));
  try {
    const seaAbsent = async (): Promise<never> => {
      throw new Error('No such built-in module: playwright');
    };
    const built = await createServeBrowser(store, dataRoot, seaAbsent as never);
    assert.equal(built.manager.engines().length, 0, 'empty engine registry for the packaged absence shape');
    assert.match(built.browserDiagnostic, /browser checks unavailable/);
    assert.match(built.browserDiagnostic, /supported source\/npm mode/);
    const outcome = await built.manager.runCheck({
      task: {
        taskId: 't1',
        kind: 'visual',
        needs: new Set(['screenshot']),
        origins: [{ origin: 'http://127.0.0.1:8080', production: false, approval: null }],
      } as never,
    });
    assert.equal(outcome.status, 'unsupported');
    assert.ok(outcome.offeredInstall, 'an install is offered');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('serve registers the Playwright adapter only when it loads (M3-10)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-m310-browser-'));
  const dataRoot = join(dir, 'data');
  mkdirSync(dataRoot, { recursive: true });
  const store = openStore(join(dir, 'store.db'));
  try {
    const fakePw = {
      chromium: {
        launch: async () => ({
          newContext: async () => ({
            newPage: async () => ({
              goto: async () => null,
              route: async () => {},
              screenshot: async () => Buffer.from([0x89, 0x50, 0x4e, 0x47]),
              evaluate: async () => null,
              title: async () => 'fixture',
              close: async () => {},
            }),
            addCookies: async () => {},
            cookies: async () => [],
            close: async () => {},
          }),
          close: async () => {},
        }),
      },
    };
    const built = await createServeBrowser(store, dataRoot, (async () => fakePw) as never);
    assert.equal(built.manager.engines().length, 1, 'adapter registered when the package loads');
    assert.match(built.browserDiagnostic, /playwright-chromium ready/);
    assert.equal(built.manager.engines()[0]?.id, 'playwright-chromium');
    assert.equal(built.manager.engines()[0]?.fidelity, 'full');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
