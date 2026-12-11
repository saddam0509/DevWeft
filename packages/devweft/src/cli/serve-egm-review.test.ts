import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Readable } from 'node:stream';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import type { Candidate, ModelEntry } from '../models/index.ts';
import { defaultRolesConfig } from '../roles/index.ts';
import type { EgmReviewMode, RolesConfig } from '../roles/index.ts';
import type { Principal, TaskCommandRequest } from '../api/index.ts';
import type { SandboxBackend, SandboxSpec } from '../sandbox/index.ts';
import { egmCloneDir } from '../agentplugins/index.ts';
import { ServeHandler } from './serve.ts';

// M10-02 (ADR-042; DW-005/DW-011): the EGM review step on the running
// controller — human-gated `egm-review` command, before-start trigger
// on draft → ready promotion, started/finished events, blocker hold
// with resume as acknowledgement, and the dashboard/task-detail
// surfaces. Everything runs through a fake sandbox: no tokens, no
// network, no credentials.

const SCHEMA = 'urn:devweft:schema:config:v1';
const freeEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };

const HUMAN: Principal = { kind: 'cli', id: 'cli', scopes: ['local'] };
const REMOTE: Principal = { kind: 'remote', id: 'paired-phone', scopes: ['read', 'local'] };

const PROOF = readFileSync(
  join(process.cwd(), 'docs/research/evidence/egm-proof/consolidated_review_report.md'),
  'utf8',
);

function candidate(provider: string, model: string, over: Partial<Candidate> = {}): Candidate {
  return {
    provider,
    model,
    entry: freeEntry,
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: `acct-${model}`, signedIn: true },
    ...over,
  };
}

function rolesWith(egmReview: EgmReviewMode, chain: string[]): RolesConfig {
  const base = defaultRolesConfig();
  return {
    version: 1,
    assignments: base.assignments.map((a) => (a.role === 'reviewer' ? { ...a, chain, rules: { ...a.rules, egmReview } } : a)),
  };
}

interface Fixture {
  dir: string;
  store: Store;
  handler: ServeHandler;
  roots: DataRoots;
  specs: SandboxSpec[];
}

/** A consolidated report with zero blockers (parser reads blockers: 0). */
const CLEAN_PROOF = '# Consolidated Review Report\n\nThere are 0 Blockers.\n\n## Blockers\n\nNone.\n\n## Majors\n\nNone.\n\n## Nits\n\nNone.\n';

function fakeSandbox(specs: SandboxSpec[], consolidated: string = PROOF): SandboxBackend {
  return {
    async levels() { return [{ level: 'L0' as const, available: true, label: 'L0' }]; },
    async run(spec) {
      specs.push(spec);
      const cwd = spec.cwd ?? '';
      for (const name of ['zoom_out_report.md', 'comprehension_report.md', 'critic_report.md', 'intermediate_zoom_out_report.md', 'consolidated_review_report.md']) {
        writeFileSync(join(cwd, name), name === 'consolidated_review_report.md' ? consolidated : `# ${name}\n`);
      }
      return {
        level: 'L0' as const,
        label: 'L0',
        stdout: Readable.from(['{"ok":true}\n']),
        stderr: Readable.from([]),
        stdin: null,
        exit: Promise.resolve({ code: 0, signal: null, reason: 'completed' as const }),
        stop: async () => undefined,
        detail: 'fake',
      };
    },
  };
}

/**
 * A sandbox whose run blocks on `gate` before producing the stage
 * reports, so a review stays genuinely in flight while the test ticks
 * again (serve ticks ~1s; a real review takes minutes).
 */
function gatedSandbox(specs: SandboxSpec[], consolidated: string, gate: Promise<void>): SandboxBackend {
  return {
    async levels() { return [{ level: 'L0' as const, available: true, label: 'L0' }]; },
    async run(spec) {
      specs.push(spec);
      await gate;
      const cwd = spec.cwd ?? '';
      for (const name of ['zoom_out_report.md', 'comprehension_report.md', 'critic_report.md', 'intermediate_zoom_out_report.md', 'consolidated_review_report.md']) {
        writeFileSync(join(cwd, name), name === 'consolidated_review_report.md' ? consolidated : `# ${name}\n`);
      }
      return {
        level: 'L0' as const,
        label: 'L0',
        stdout: Readable.from(['{"ok":true}\n']),
        stderr: Readable.from([]),
        stdin: null,
        exit: Promise.resolve({ code: 0, signal: null, reason: 'completed' as const }),
        stop: async () => undefined,
        detail: 'fake-gated',
      };
    },
  };
}

function setup(
  roles: RolesConfig,
  candidates: Candidate[],
  consolidated: string = PROOF,
  sandboxFactory?: (specs: SandboxSpec[]) => SandboxBackend,
): Fixture {
  const dir = mkdtempSync(join(tmpdir(), 'dw-m1002egm-'));
  const roots = Platform.paths({ home: dir, env: process.env, cwd: dir });
  mkdirSync(roots.config, { recursive: true });
  mkdirSync(roots.data, { recursive: true });
  writeFileSync(join(roots.config, 'config.json'), JSON.stringify({ $schema: SCHEMA, roles }));
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const specs: SandboxSpec[] = [];
  const handler = new ServeHandler(store, config, 'cli', roots.data, roots.config, {
    egmSandbox: sandboxFactory ? sandboxFactory(specs) : fakeSandbox(specs, consolidated),
    claudeExecutable: '/usr/bin/claude',
    // Recording fake argv runner: the clone is just a fixture folder,
    // so the re-pin checkout and `git init` never touch real git.
    egmCommandRunner: {
      async run() { return { code: 0, stdout: '', stderr: '' }; },
    },
  });
  handler.withCandidates(candidates);
  handler.registerProject('p1');
  // A pre-prepared pinned clone (the runner re-pin + git init are fake
  // seams in these tests; the sandbox is faked too).
  const clone = egmCloneDir(roots.data);
  mkdirSync(join(clone, '.claude-plugin'), { recursive: true });
  writeFileSync(join(clone, '.claude-plugin', 'plugin.json'), '{"name":"egm"}\n');
  return { dir, store, handler, roots, specs };
}

function close(f: Fixture) {
  f.store.close();
  rmSync(f.dir, { recursive: true, force: true });
}

async function flush(): Promise<void> {
  for (let i = 0; i < 40; i += 1) await new Promise((r) => setTimeout(r, 25));
}

function egmEvents(store: Store, taskId: string, kind: string) {
  return store.listEvents({ projectId: 'p1' }).filter((e) => e.taskId === taskId && e.kind === kind);
}

const claudeCandidate = candidate('anthropic', 'claude-x');

function egmCommand(taskId: string, principal: Principal): TaskCommandRequest {
  return {
    method: 'POST',
    path: `/v1/tasks/${taskId}/commands`,
    principal,
    scopes: principal.scopes,
    body: { command: 'egm-review' },
  };
}

/**
 * Reopen the same fixture's store in a FRESH handler (restart): the
 * old handler/store are closed first, so nothing in-memory survives —
 * reconciliation must come from durable events/status alone. The
 * fake sandbox records into the same specs list, so run counts carry
 * across the restart.
 */
function reopen(f: Fixture, consolidated: string = PROOF): Fixture {
  f.store.close();
  const store = openStore(join(f.roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(f.roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', f.roots.data, f.roots.config, {
    egmSandbox: fakeSandbox(f.specs, consolidated),
    claudeExecutable: '/usr/bin/claude',
    egmCommandRunner: { async run() { return { code: 0, stdout: '', stderr: '' }; } },
  });
  handler.withCandidates([claudeCandidate]);
  handler.registerProject('p1');
  return { dir: f.dir, store, handler, roots: f.roots, specs: f.specs };
}

async function waitForFinished(store: Store, taskId: string, timeoutMs = 5000): Promise<ReturnType<typeof egmEvents>> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const finished = egmEvents(store, taskId, 'egm-review-finished');
    if (finished.length > 0) return finished;
    await new Promise((r) => setTimeout(r, 25));
  }
  return egmEvents(store, taskId, 'egm-review-finished');
}

test('manual egm-review runs end to end for the human principal (scenario: Manual review runs the proven argv and collects reports)', async () => {
  const f = setup(defaultRolesConfig(), [claudeCandidate]);
  try {
    f.handler.controllerForDispatch().createTask({ id: 't1', projectId: 'p1', objective: 'Ship it', acceptanceCriteria: 'Pass' });
    f.handler.tick();

    const result = await f.handler.handleCommand(egmCommand('t1', HUMAN));
    assert.equal(result.status, 200, JSON.stringify(result.body));
    const ack = (result.body as { egmReview?: Record<string, unknown> }).egmReview ?? {};
    assert.equal(ack.outcome, 'started', 'the command answers immediately; the outcome lands in the events');
    assert.equal(ack.reviewerAgent, 'claude-code');

    const finished = await waitForFinished(f.store, 't1');
    assert.equal(finished.length, 1, 'exactly one finished event');
    const finishedPayload = finished[0]?.payload as { outcome?: string; blockers?: number | null; majors?: number | null; nits?: number | null; reports?: string[]; reviewDir?: string | null };
    assert.equal(finishedPayload.outcome, 'completed');
    assert.equal(finishedPayload.blockers, 3);
    assert.equal(finishedPayload.majors, 10);
    assert.equal(finishedPayload.nits, 11);
    assert.ok(Array.isArray(finishedPayload.reports) && finishedPayload.reports.length === 5);
    assert.equal(f.specs.length, 1, 'exactly one sandbox run');
    assert.deepEqual(f.specs[0]?.args, [
      '-p',
      '/egm:egm-review plan.md uninterrupted',
      '--plugin-dir',
      egmCloneDir(f.roots.data),
      '--allowedTools',
      'Read,Write,Glob,Grep,Agent',
      '--output-format',
      'json',
    ]);

    const started = egmEvents(f.store, 't1', 'egm-review-started');
    assert.equal(started.length, 1);
    const startedPayload = started[0]?.payload as { reviewerAgent?: string; trigger?: string };
    assert.equal(startedPayload.reviewerAgent, 'claude-code');
    assert.equal(startedPayload.trigger, 'manual');

    // The finished summary is on the dashboard and on the task.
    const dash = await f.handler.dashboardView();
    const rows = (dash as { egmReview?: Array<Record<string, unknown>> }).egmReview ?? [];
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.taskId, 't1');
    assert.equal(rows[0]?.outcome, 'completed');
    assert.equal(rows[0]?.blockers, 3);
    assert.equal(f.handler.egmReviewForTask('t1')?.blockers, 3);

    // Evidence: the stage reports were recorded for the task attempt.
    const task = f.store.getTask('t1');
    assert.ok(task !== null);
    const evidence = f.store.listEvidenceForAttempt('t1', task.attempt ?? 0);
    assert.ok(evidence.length >= 5, `expected >=5 evidence rows, got ${evidence.length}`);
    assert.ok(evidence.every((e) => e.engine === 'egm'));

    // The report files really are in the review folder named by the event.
    assert.ok(typeof finishedPayload.reviewDir === 'string' && finishedPayload.reviewDir !== '');
    assert.ok(existsSync(join(String(finishedPayload.reviewDir), 'consolidated_review_report.md')));
  } finally { close(f); }
});

test('non-human principals cannot start a review and nothing runs (scenario: Non-human principal cannot start a review)', async () => {
  const f = setup(defaultRolesConfig(), [claudeCandidate]);
  try {
    f.handler.controllerForDispatch().createTask({ id: 't1', projectId: 'p1', objective: 'Ship it', acceptanceCriteria: 'Pass' });
    f.handler.tick();

    const refused = await f.handler.handleCommand(egmCommand('t1', REMOTE));
    assert.equal(refused.status, 403, JSON.stringify(refused.body));
    assert.equal((refused.body as { error?: { code?: string } }).error?.code, 'insufficient-scope');
    assert.equal(f.specs.length, 0, 'no process started');
    assert.equal(egmEvents(f.store, 't1', 'egm-review-started').length, 0);
  } finally { close(f); }
});

test('default off never auto-starts (scenario: Default off never auto-starts)', async () => {
  const f = setup(rolesWith('off', ['anthropic/claude-x']), [claudeCandidate]);
  try {
    f.handler.controllerForDispatch().createTask({ id: 't1', projectId: 'p1', objective: 'Ship it', acceptanceCriteria: 'Pass' });
    f.handler.tick();
    f.handler.tick();
    await flush();
    assert.equal(f.specs.length, 0, 'no review ran');
    assert.equal(egmEvents(f.store, 't1', 'egm-review-started').length, 0);
    assert.equal(egmEvents(f.store, 't1', 'egm-review-finished').length, 0);
  } finally { close(f); }
});

test('before-start auto-runs on startable tasks and blockers hold until resume (scenario: Blockers hold the task until resume)', async () => {
  const f = setup(rolesWith('before-start', ['anthropic/claude-x']), [claudeCandidate]);
  try {
    f.handler.controllerForDispatch().createTask({ id: 't1', projectId: 'p1', objective: 'Ship it', acceptanceCriteria: 'Pass' });

    f.handler.tick();
    await flush();

    const finished = egmEvents(f.store, 't1', 'egm-review-finished');
    assert.equal(finished.length, 1, 'the before-start review finished exactly once');
    const payload = finished[0]?.payload as { outcome?: string; blockers?: number | null; acknowledgement?: string };
    assert.equal(payload.outcome, 'completed');
    assert.equal(payload.blockers, 3);
    assert.equal(payload.acknowledgement, 'resume');

    // Blockers hold the task in blocked (never leased) until a human resumes.
    const held = f.store.getTask('t1');
    assert.ok(held !== null);
    assert.equal(held.status, 'blocked');

    // Further ticks never re-run or re-hold.
    f.handler.tick();
    f.handler.tick();
    await flush();
    assert.equal(f.specs.length, 1, 'no re-run');
    assert.equal(f.store.getTask('t1')?.status, 'blocked');

    // Resume is the acknowledgement: back to ready, still no re-run
    // hook beyond the single finished review for this generation.
    const moved = f.handler.controllerForDispatch().transition('t1', 'ready', { actor: 'cli', reason: 'cli-resume' });
    assert.equal(moved.status, 'ready');
    f.handler.tick();
    f.handler.tick();
    await flush();
    assert.equal(egmEvents(f.store, 't1', 'egm-review-finished').length, 1, 'no second review after resume');
  } finally { close(f); }
});

test('manual review on a real task with a non-Claude reviewer is unavailable with a reason (scenario: Unavailable review still records its reason)', async () => {
  const f = setup(rolesWith('off', ['acme/reviewer-x']), [candidate('acme', 'reviewer-x')]);
  try {
    f.handler.controllerForDispatch().createTask({ id: 't1', projectId: 'p1', objective: 'Ship it', acceptanceCriteria: 'Pass' });
    f.handler.tick();

    const result = await f.handler.handleCommand(egmCommand('t1', HUMAN));
    assert.equal(result.status, 200, JSON.stringify(result.body));
    const review = (result.body as { egmReview?: Record<string, unknown> }).egmReview ?? {};
    assert.equal(review.outcome, 'unavailable');
    assert.match(String(review.reason ?? ''), /not Claude Code/);
    assert.equal(review.blockers, null);
    assert.equal(f.specs.length, 0, 'no other agent was invoked');

    const finished = egmEvents(f.store, 't1', 'egm-review-finished');
    assert.equal(finished.length, 1);
    const payload = finished[0]?.payload as { outcome?: string; reason?: string };
    assert.equal(payload.outcome, 'unavailable');
    assert.match(payload.reason ?? '', /not Claude Code/);
  } finally { close(f); }
});

// --- M10-02 correction 1: startup reconciliation of interrupted holds ---

test('repeated ticks during a live review keep the task blocked with exactly one run (scenario: Live review is never unblocked or duplicated by ticks)', async () => {
  let releaseGate!: () => void;
  const gate = new Promise<void>((resolve) => { releaseGate = resolve; });
  const f = setup(
    rolesWith('before-start', ['anthropic/claude-x']),
    [claudeCandidate],
    CLEAN_PROOF,
    (specs) => gatedSandbox(specs, CLEAN_PROOF, gate),
  );
  try {
    f.handler.controllerForDispatch().createTask({ id: 't1', projectId: 'p1', objective: 'Ship it', acceptanceCriteria: 'Pass' });

    // Tick 1 starts the review: the pending hold lands, the started
    // event records, and the sandbox run begins — then blocks on the
    // gate, exactly like a minutes-long real review under a ~1s tick.
    f.handler.tick();
    assert.equal(f.store.getTask('t1')?.status, 'blocked', 'tick 1 holds the task pending its review');
    assert.equal(egmEvents(f.store, 't1', 'egm-review-started').length, 1);
    // The sandbox runner reaches `run` only after the clone/folder
    // preparation, so give the in-flight review a moment to get there.
    for (let i = 0; i < 40 && f.specs.length === 0; i += 1) await new Promise((r) => setTimeout(r, 25));
    assert.equal(f.specs.length, 1, 'tick 1 started exactly one review run');
    assert.equal(egmEvents(f.store, 't1', 'egm-review-finished').length, 0, 'the gated review is still in flight');

    // Repeated ticks while the run is live must not reconcile the
    // hold away: the task under review stays blocked (never leased)
    // and exactly one started event / sandbox run exists in total.
    f.handler.tick();
    assert.equal(f.store.getTask('t1')?.status, 'blocked', 'tick 2 keeps the live review hold (no restart reconcile)');
    f.handler.tick();
    f.handler.tick();
    await flush();
    assert.equal(f.store.getTask('t1')?.status, 'blocked', 'repeated ticks keep the task blocked while the review runs');
    assert.equal(egmEvents(f.store, 't1', 'egm-review-started').length, 1, 'exactly one egm-review-started event');
    assert.equal(f.specs.length, 1, 'exactly one sandbox run');
    assert.equal(egmEvents(f.store, 't1', 'egm-review-finished').length, 0, 'the live review has not finished yet');

    // No restart-reconcile transition may have appeared for the live run.
    const reconcileEvents = f.store.listEvents({ projectId: 'p1' })
      .filter((e) => e.taskId === 't1' && e.kind === 'transition'
        && (e.payload as { reason?: unknown }).reason === 'egm-review-restart-reconcile');
    assert.equal(reconcileEvents.length, 0, 'no egm-review-restart-reconcile while the review is in flight');

    // Releasing the gate lets the single live review finish and its
    // clean result release the hold as normal (no duplicate work).
    releaseGate();
    const finished = await waitForFinished(f.store, 't1');
    assert.equal(finished.length, 1, 'the single live review finishes once');
    const payload = finished[0]?.payload as { outcome?: string; blockers?: number | null };
    assert.equal(payload.outcome, 'completed');
    assert.equal(payload.blockers, 0);
    await flush();
    assert.equal(egmEvents(f.store, 't1', 'egm-review-started').length, 1, 'still exactly one start after the finish');
    assert.equal(f.specs.length, 1, 'still exactly one sandbox run after the finish');
  } finally {
    releaseGate();
    close(f);
  }
});

test('restart during a pending automatic review releases the hold and re-runs to a clean finish (scenario: Restart during a pending review reconciles the hold)', async () => {
  let f = setup(rolesWith('before-start', ['anthropic/claude-x']), [claudeCandidate], CLEAN_PROOF);
  try {
    f.handler.controllerForDispatch().createTask({ id: 't1', projectId: 'p1', objective: 'Ship it', acceptanceCriteria: 'Pass' });

    // Window 1: the serve process dies after the hold + started event
    // land but before any finished event exists (the review run is
    // abandoned with the process). Durable state: blocked, started,
    // no finished. The pending automatic run is drained WITHOUT its
    // finished event landing, simulating the dying process: the
    // sandbox run completes but the tracked finish is dropped.
    f.handler.tick();
    assert.equal(f.store.getTask('t1')?.status, 'blocked', 'the pending hold is in place before the restart');
    assert.equal(egmEvents(f.store, 't1', 'egm-review-started').length, 1);
    assert.equal(egmEvents(f.store, 't1', 'egm-review-finished').length, 0);
    await flush();
    assert.equal(f.store.getTask('t1')?.status, 'ready', 'the abandoned run finished clean in-process (setup)');
    assert.equal(egmEvents(f.store, 't1', 'egm-review-finished').length, 1);
    // Roll the durable state back to the interruption instant: the
    // finished event never landed and the hold was never released.
    // (Fixture surgery on the durable stream, not a product path.)
    f.handler.controllerForDispatch().blockReady('t1', 'egm-review-pending');
    assert.equal(f.store.getTask('t1')?.status, 'blocked');

    // Restart: a fresh handler/store over the same data root.
    f = reopen(f, CLEAN_PROOF);
    f.handler.tick();
    const finished = await waitForFinished(f.store, 't1');
    assert.equal(finished.length, 1, 'the interrupted review is re-run and finishes once');
    const payload = finished[0]?.payload as { outcome?: string; blockers?: number | null; trigger?: string };
    assert.equal(payload.outcome, 'completed');
    assert.equal(payload.blockers, 0);
    assert.equal(payload.trigger, 'before-start');

    // The pending hold is released by the clean finish: the task is
    // schedulable again (the scheduler may lease it as normal
    // admission) and further ticks never re-run it.
    await flush();
    assert.ok(
      f.store.getTask('t1')?.status === 'ready' || f.store.getTask('t1')?.status === 'leased',
      `clean finish released the restarted hold (status: ${f.store.getTask('t1')?.status})`,
    );
    f.handler.tick();
    await flush();
    assert.equal(egmEvents(f.store, 't1', 'egm-review-finished').length, 1, 'no re-run after the reconciled finish');
    // `specs` is shared across the reopen: the single reconciled run
    // after the restart (the pre-restart run was drained against the
    // old handler and recorded in its own specs list).
    assert.equal(f.specs.length, 1, 'exactly the reconciled run after the restart');
  } finally { close(f); }
});

test('restart after a clean automatic result releases a stale pending hold without re-running (scenario: Restart after a clean result releases the hold)', async () => {
  let f = setup(rolesWith('before-start', ['anthropic/claude-x']), [claudeCandidate], CLEAN_PROOF);
  try {
    f.handler.controllerForDispatch().createTask({ id: 't1', projectId: 'p1', objective: 'Ship it', acceptanceCriteria: 'Pass' });

    // Window 2: the review finished clean and its finished event was
    // recorded, but the process died before releasing the hold.
    // Durable state: blocked, started, finished(clean) — no release
    // transition after the finished event.
    f.handler.controllerForDispatch().transition('t1', 'ready', { actor: 'scheduler', reason: 'draft-complete' });
    f.handler.controllerForDispatch().blockReady('t1', 'egm-review-pending');
    f.store.appendEvent({
      projectId: 'p1', taskId: 't1', kind: 'egm-review-started', actor: 'cli',
      payload: { reviewerAgent: 'claude-code', trigger: 'before-start' },
    });
    f.store.appendEvent({
      projectId: 'p1', taskId: 't1', kind: 'egm-review-finished', actor: 'cli',
      payload: { outcome: 'completed', reviewerAgent: 'claude-code', blockers: 0, majors: 0, nits: 0, reviewDir: '/review', reports: [], trigger: 'before-start' },
    });
    assert.equal(f.store.getTask('t1')?.status, 'blocked');

    // Restart: the tick must release the stale hold from the durable
    // clean result — no second review run.
    f = reopen(f, CLEAN_PROOF);
    f.handler.tick();
    await flush();
    assert.ok(
      f.store.getTask('t1')?.status === 'ready' || f.store.getTask('t1')?.status === 'leased',
      `the clean result releases the hold on restart (status: ${f.store.getTask('t1')?.status})`,
    );
    assert.equal(egmEvents(f.store, 't1', 'egm-review-finished').length, 1, 'no re-run: the recorded clean result is the dedupe');
    assert.equal(f.specs.length, 0, 'no review ran after the restart');
  } finally { close(f); }
});

test('restart preserves a completed blocker hold for human acknowledgement (scenario: Completed blocker hold survives restart)', async () => {
  let f = setup(rolesWith('before-start', ['anthropic/claude-x']), [claudeCandidate]);
  try {
    f.handler.controllerForDispatch().createTask({ id: 't1', projectId: 'p1', objective: 'Ship it', acceptanceCriteria: 'Pass' });

    // A completed automatic review with blockers: hold landed, human
    // has not acknowledged yet. Durable state: blocked + finished
    // (blockers > 0) — startup reconciliation must leave it alone.
    f.handler.tick();
    await flush();
    assert.equal(f.store.getTask('t1')?.status, 'blocked');
    assert.equal(egmEvents(f.store, 't1', 'egm-review-finished').length, 1);
    const payload = egmEvents(f.store, 't1', 'egm-review-finished')[0]?.payload as { blockers?: number | null };
    assert.equal(payload.blockers, 3);

    // Restart: still blocked, still no re-run — resume remains the
    // human acknowledgement.
    f = reopen(f);
    f.handler.tick();
    f.handler.tick();
    await flush();
    assert.equal(f.store.getTask('t1')?.status, 'blocked', 'the blocker hold is preserved across the restart');
    assert.equal(egmEvents(f.store, 't1', 'egm-review-finished').length, 1, 'no re-run of a completed review');
    assert.equal(f.specs.length, 1, 'exactly the original run');

    const moved = f.handler.controllerForDispatch().transition('t1', 'ready', { actor: 'cli', reason: 'cli-resume' });
    assert.equal(moved.status, 'ready');
    f.handler.tick();
    await flush();
    assert.equal(egmEvents(f.store, 't1', 'egm-review-finished').length, 1, 'resume does not re-run this generation');
  } finally { close(f); }
});

test('a manual review result does not suppress the automatic before-start review (scenario: Manual result never suppresses automatic review)', async () => {
  const f = setup(rolesWith('before-start', ['anthropic/claude-x']), [claudeCandidate], CLEAN_PROOF);
  try {
    f.handler.controllerForDispatch().createTask({ id: 't1', projectId: 'p1', objective: 'Ship it', acceptanceCriteria: 'Pass' });

    // The human runs a manual review first (draft task, clean).
    const result = await f.handler.handleCommand(egmCommand('t1', HUMAN));
    assert.equal(result.status, 200, JSON.stringify(result.body));
    const manualFinished = await waitForFinished(f.store, 't1');
    assert.equal(manualFinished.length, 1);
    const manualPayload = manualFinished[0]?.payload as { outcome?: string; blockers?: number | null; trigger?: string };
    assert.equal(manualPayload.outcome, 'completed');
    assert.equal(manualPayload.trigger, 'manual');

    // The automatic before-start review still runs for this
    // ready-generation: manual results never dedupe automatic review.
    f.handler.tick();
    await flush();
    const finished = egmEvents(f.store, 't1', 'egm-review-finished');
    assert.equal(finished.length, 2, 'manual then automatic: both finish');
    const autoPayload = finished[1]?.payload as { outcome?: string; blockers?: number | null; trigger?: string };
    assert.equal(autoPayload.trigger, 'before-start');
    assert.equal(autoPayload.outcome, 'completed');
    assert.equal(autoPayload.blockers, 0);
    assert.ok(
      f.store.getTask('t1')?.status === 'ready' || f.store.getTask('t1')?.status === 'leased',
      `the clean automatic finish leaves the task schedulable (status: ${f.store.getTask('t1')?.status})`,
    );
    assert.equal(f.specs.length, 2, 'one manual run + one automatic run');

    // And the automatic result now dedupes further ticks.
    f.handler.tick();
    await flush();
    assert.equal(egmEvents(f.store, 't1', 'egm-review-finished').length, 2, 'no third run');
  } finally { close(f); }
});
