// R-U06 (UF-11): deterministic demo workspace seeder.
//
// Fills a separate, disposable DEVWEFT_HOME with realistic data so every Web
// UI / TUI page can be judged with real-looking content. Every write goes
// through the real public paths the tests use — Platform roots, openStore /
// Store, createController lifecycle methods, createEvidenceStore,
// KnowledgeIndex.sync and the accounts helpers — never hand-written rows.
//
//   node scripts/demo/seed.ts --home <dir> [--force] [--seed <n>] [--epoch <iso|now-<N>h>]
//
// Deterministic: fixed epoch + seed-derived offsets. Offline: no network, no
// model calls, no credentials. See openspec/changes/demo-workspace-seed/.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Platform } from '../../packages/devweft/src/platform/index.ts';
import { openStore } from '../../packages/devweft/src/store/index.ts';
import type { Store } from '../../packages/devweft/src/store/index.ts';
import { createController } from '../../packages/devweft/src/controller/index.ts';
import type { Controller } from '../../packages/devweft/src/controller/index.ts';
import { createEvidenceStore } from '../../packages/devweft/src/evidence/index.ts';
import type { EvidenceStore } from '../../packages/devweft/src/evidence/index.ts';
import { createKnowledgeIndex } from '../../packages/devweft/src/knowledge/index.ts';
import {
  addAccount,
  recordLimitPause,
  recordSignIn,
  recordSignOut,
} from '../../packages/devweft/src/accounts/index.ts';
export interface SeedDemoHomeOptions {
  home: string;
  force?: boolean;
  seed?: number;
  /** Demo window start (ms). Default: the fixed DEFAULT_EPOCH, for determinism. */
  epoch?: number;
}

export interface SeedSummary {
  home: string;
  seed: number;
  byStatus: Record<string, number>;
  taskIdsByStatus: Record<string, string[]>;
  firstEventAt: number;
  lastEventAt: number;
}

/** Fixed epoch: the demo window opens 2026-12-15T08:00:00Z. */
const DEFAULT_EPOCH = Date.parse('2026-12-15T08:00:00Z');
const HOUR = 3_600_000;
/** Far-future lease TTL for seeded live work (survives serve ticks, D4). */
const LONG_TTL_MS = 7 * 24 * HOUR;
const ARCHITECT = 'demo-architect';
const OWNER = 'demo-free/demo-worker';

interface ProjectSpec {
  id: string;
  marker: string;
  title: string;
  changes: string[];
}

const PROJECTS: ProjectSpec[] = [
  { id: 'demo-alpha', marker: 'AlphaWidget', title: 'Alpha demo widget service', changes: ['search-index', 'widget-api', 'export-ui', 'audit-trail'] },
  { id: 'demo-beta', marker: 'BetaLedger', title: 'Beta demo ledger service', changes: ['invoice-core', 'tax-rules', 'report-pdf', 'sync-jobs'] },
  { id: 'demo-gamma', marker: 'GammaCanvas', title: 'Gamma demo canvas service', changes: ['canvas-render', 'asset-import', 'collab-cursors', 'theme-tokens'] },
];

type Target =
  | 'draft'
  | 'ready'
  | 'leased'
  | 'running'
  | 'checkpointed'
  | 'blocked'
  | 'retryable'
  | 'awaiting-review'
  | 'reviewed'
  | 'rejected'
  | 'integrated'
  | 'approved-merge'
  | 'failed'
  | 'cancelled';

interface TaskSpec {
  id: string;
  projectId: string;
  title: string;
  target: Target;
  deps?: string[];
  branchSlug?: string;
}

/**
 * WFN seed fix: the one branch name the controller records, the demo repo
 * holds and the diff view reads (`task/<id>-<slug>`).
 */
function branchOf(spec: TaskSpec): string {
  return `task/${spec.id}-${spec.branchSlug ?? spec.id.toLowerCase()}`;
}

const TASKS: TaskSpec[] = [
  // demo-alpha (14)
  { id: 'alpha-01', projectId: 'demo-alpha', title: 'Scaffold search index module', target: 'approved-merge', branchSlug: 'search-index' },
  { id: 'alpha-02', projectId: 'demo-alpha', title: 'Widget API list endpoint', target: 'integrated', branchSlug: 'widget-api', deps: ['alpha-01'] },
  { id: 'alpha-03', projectId: 'demo-alpha', title: 'CSV export from widget list', target: 'integrated', branchSlug: 'export-ui', deps: ['alpha-02'] },
  { id: 'alpha-04', projectId: 'demo-alpha', title: 'Audit trail for exports', target: 'reviewed', deps: ['alpha-01'] },
  { id: 'alpha-05', projectId: 'demo-alpha', title: 'Search relevance tuning', target: 'awaiting-review', deps: ['alpha-01'] },
  { id: 'alpha-06', projectId: 'demo-alpha', title: 'Widget detail page', target: 'rejected', deps: ['alpha-02'] },
  { id: 'alpha-07', projectId: 'demo-alpha', title: 'Bulk import validation', target: 'failed' },
  { id: 'alpha-08', projectId: 'demo-alpha', title: 'Legacy sync adapter', target: 'cancelled' },
  { id: 'alpha-09', projectId: 'demo-alpha', title: 'Cache warm-up job', target: 'blocked' },
  { id: 'alpha-10', projectId: 'demo-alpha', title: 'Notifications digest', target: 'draft' },
  { id: 'alpha-11', projectId: 'demo-alpha', title: 'Beta-flagged feature', target: 'ready', deps: ['alpha-02'] },
  { id: 'alpha-12', projectId: 'demo-alpha', title: 'Accessibility pass on lists', target: 'ready', deps: ['alpha-03'] },
  { id: 'alpha-13', projectId: 'demo-alpha', title: 'Offline queue investigation', target: 'blocked' },
  { id: 'alpha-14', projectId: 'demo-alpha', title: 'Spike: streaming search', target: 'cancelled' },
  // demo-beta (14)
  { id: 'beta-01', projectId: 'demo-beta', title: 'Invoice core calculations', target: 'approved-merge', branchSlug: 'invoice-core' },
  { id: 'beta-02', projectId: 'demo-beta', title: 'Tax rule tables', target: 'integrated', branchSlug: 'tax-rules', deps: ['beta-01'] },
  { id: 'beta-03', projectId: 'demo-beta', title: 'PDF invoice report', target: 'reviewed', deps: ['beta-02'] },
  { id: 'beta-04', projectId: 'demo-beta', title: 'Ledger reconciliation', target: 'awaiting-review', deps: ['beta-01'] },
  { id: 'beta-05', projectId: 'demo-beta', title: 'Credit note flow', target: 'awaiting-review', deps: ['beta-01'] },
  { id: 'beta-06', projectId: 'demo-beta', title: 'Recurring invoice scheduler', target: 'checkpointed', deps: ['beta-02'] },
  { id: 'beta-07', projectId: 'demo-beta', title: 'FX rate importer', target: 'running' },
  { id: 'beta-08', projectId: 'demo-beta', title: 'Bank feed mapper', target: 'running' },
  { id: 'beta-09', projectId: 'demo-beta', title: 'Remittance advice mailer', target: 'retryable', deps: ['beta-04'] },
  { id: 'beta-10', projectId: 'demo-beta', title: 'Year-end close checklist', target: 'failed' },
  { id: 'beta-11', projectId: 'demo-beta', title: 'VAT snapshot cache', target: 'draft' },
  { id: 'beta-12', projectId: 'demo-beta', title: 'Dunning sequence copy', target: 'ready', deps: ['beta-01'] },
  { id: 'beta-13', projectId: 'demo-beta', title: 'Payment gateway sandbox', target: 'blocked' },
  { id: 'beta-14', projectId: 'demo-beta', title: 'Multi-currency rounding', target: 'rejected', deps: ['beta-02'] },
  // demo-gamma (14)
  { id: 'gamma-01', projectId: 'demo-gamma', title: 'Canvas render loop', target: 'integrated', branchSlug: 'canvas-render' },
  { id: 'gamma-02', projectId: 'demo-gamma', title: 'Asset import pipeline', target: 'integrated', branchSlug: 'asset-import', deps: ['gamma-01'] },
  { id: 'gamma-03', projectId: 'demo-gamma', title: 'Collaborative cursors', target: 'reviewed', deps: ['gamma-01'] },
  { id: 'gamma-04', projectId: 'demo-gamma', title: 'Theme token bridge', target: 'awaiting-review', deps: ['gamma-01'] },
  { id: 'gamma-05', projectId: 'demo-gamma', title: 'Vector export', target: 'awaiting-review', deps: ['gamma-02'] },
  { id: 'gamma-06', projectId: 'demo-gamma', title: 'Undo history model', target: 'checkpointed' },
  { id: 'gamma-07', projectId: 'demo-gamma', title: 'Thumbnail worker pool', target: 'retryable' },
  { id: 'gamma-08', projectId: 'demo-gamma', title: 'WebSocket presence', target: 'retryable' },
  { id: 'gamma-09', projectId: 'demo-gamma', title: 'Plugin sandbox design', target: 'draft' },
  { id: 'gamma-10', projectId: 'demo-gamma', title: 'Print layout engine', target: 'draft' },
  { id: 'gamma-11', projectId: 'demo-gamma', title: 'Onboarding tour steps', target: 'ready', deps: ['gamma-03'] },
  { id: 'gamma-12', projectId: 'demo-gamma', title: 'Telemetry opt-out copy', target: 'blocked' },
  { id: 'gamma-13', projectId: 'demo-gamma', title: 'Realtime cursors v2', target: 'leased' },
  { id: 'gamma-14', projectId: 'demo-gamma', title: 'Legacy board importer', target: 'running' },
];

/** Deterministic pseudo-random offsets in [0,1) from the seed (LCG). */
function offsetStream(seed: number): () => number {
  let state = (seed * 2654435761) >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function git(repo: string, env: Record<string, string>, ...args: string[]): string {
  const res = spawnSync('git', ['-C', repo, ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
  if (res.status !== 0) {
    throw new Error(`seed: git ${args.join(' ')} failed in ${repo}: ${res.stderr ?? ''}`);
  }
  return (res.stdout ?? '').trim();
}

function gitInit(repo: string, env: Record<string, string>): void {
  mkdirSync(repo, { recursive: true });
  const res = spawnSync('git', ['init', '-b', 'main', repo], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
  if (res.status !== 0) throw new Error(`seed: git init failed for ${repo}: ${res.stderr ?? ''}`);
}

function createDemoRepos(home: string, env: Record<string, string>): Map<string, string> {
  const roots = new Map<string, string>();
  for (const spec of PROJECTS) {
    const repo = join(home, 'projects', spec.id);
    gitInit(repo, env);
    writeFileSync(
      join(repo, 'README.md'),
      `# ${spec.title}\n\nDemo project ${spec.marker} — fake content for UI review (UF-11).\n\n` +
        `- The ${spec.marker} module powers the demo surface.\n` +
        `- See docs/guide.md and openspec/changes/ for the plan.\n`,
    );
    mkdirSync(join(repo, 'docs'), { recursive: true });
    writeFileSync(
      join(repo, 'docs', 'guide.md'),
      `# Guide\n\nThe ${spec.marker} guide: run the demo, then judge the pages.\n\n## Notes\n\n- Deterministic seed data, no network.\n- ${spec.marker} appears here so knowledge search has a unique marker.\n`,
    );
    mkdirSync(join(repo, 'src'), { recursive: true });
    writeFileSync(
      join(repo, 'src', 'index.ts'),
      `// ${spec.marker} entry point (fake demo code).\nexport const marker = '${spec.marker}';\nexport function describe(): string {\n  return '${spec.title}';\n}\n`,
    );
    for (const change of spec.changes) {
      const dir = join(repo, 'openspec', 'changes', change);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'proposal.md'), `# ${change}\n\nFake proposal for the ${spec.marker} demo change.\n`);
      writeFileSync(
        join(dir, 'tasks.md'),
        `# Tasks\n\n- [x] Sketch the ${change} approach\n- [ ] Implement the ${spec.marker} change\n- [ ] Verify against the acceptance criteria\n`,
      );
    }
    git(repo, env, 'add', '-A');
    git(repo, env, 'commit', '-m', `Initial ${spec.id} demo commit`);
    roots.set(spec.id, repo);
  }
  return roots;
}

/** Real branch + commit + merge into ai/integration; returns the merge SHA. */
function mergeTaskBranch(repo: string, env: Record<string, string>, spec: TaskSpec): string {
  const branch = branchOf(spec);
  const file = spec.branchSlug ?? spec.id;
  git(repo, env, 'checkout', '-b', branch, 'main');
  writeFileSync(
    join(repo, 'src', `${file}.ts`),
    `// ${spec.projectId}/${file}: ${spec.title}\nexport const change = '${file}';\n`,
  );
  git(repo, env, 'add', '-A');
  git(repo, env, 'commit', '-m', `${spec.id}: ${spec.title}`);
  git(repo, env, 'checkout', '-B', 'ai/integration', 'main');
  git(repo, env, 'merge', '--no-ff', '-m', `Merge ${branch} into ai/integration`, branch);
  const sha = git(repo, env, 'rev-parse', 'HEAD');
  git(repo, env, 'checkout', 'main');
  return sha;
}

interface LeaseInfo {
  owner: string;
  token: number;
}

class Seeder {
  private readonly controller: Controller;
  private readonly store: Store;
  private readonly evidence: EvidenceStore;
  private readonly repos: Map<string, string>;
  private readonly gitEnv: Record<string, string>;
  private readonly rand: () => number;
  private readonly advance: (ms: number) => void;
  private readonly leases = new Map<string, LeaseInfo>();
  private readonly dataRoot: string | undefined;
  constructor(args: {
    store: Store;
    evidence: EvidenceStore;
    repos: Map<string, string>;
    gitEnv: Record<string, string>;
    seed: number;
    now: () => number;
    advance: (ms: number) => void;
    /** Data root: completed tasks get a real worker-style checkout under <data>/checkouts. */
    dataRoot?: string;
  }) {
    this.dataRoot = args.dataRoot;
    this.store = args.store;
    this.evidence = args.evidence;
    this.repos = args.repos;
    this.gitEnv = args.gitEnv;
    this.rand = offsetStream(args.seed);
    this.advance = args.advance;
    this.controller = createController(args.store, {
      now: args.now,
      // No candidates: tick() still promotes drafts and fails exhausted
      // retries, but never leases (ready tasks would be grabbed early;
      // the seeder acquires every lease manually and records the attempt).
      candidates: [],
      projects: PROJECTS.map((p) => ({ id: p.id, trainingConsent: true })),
      maxAttempts: 3,
      leaseTtlMs: LONG_TTL_MS,
    });
  }

  /** Advance the shared clock into the next slice of the 12 h window. */
  private step(minutes = 8): void {
    this.advance(minutes * 60_000 + Math.floor(this.rand() * 7) * 60_000);
  }

  private leaseNow(taskId: string): LeaseInfo {
    const lease = this.store.acquireLease({ taskId, owner: OWNER, ttlMs: LONG_TTL_MS });
    if (!lease) throw new Error(`seed: could not acquire a lease for ${taskId}`);
    this.leases.set(taskId, { owner: lease.owner, token: lease.token });
    return { owner: lease.owner, token: lease.token };
  }

  private leaseOf(taskId: string): LeaseInfo {
    const lease = this.leases.get(taskId);
    if (!lease) throw new Error(`seed: no lease recorded for ${taskId}`);
    return lease;
  }

  private recordAttempt(taskId: string, attempt = 1): void {
    const lease = this.leaseOf(taskId);
    // Pid-less: serve reconciliation classifies these ambiguous and leaves
    // the task in place (design D4) — never "gone", never a kill target.
    this.store.recordAttempt({ taskId, owner: lease.owner, token: lease.token, attempt });
  }

  private recordLogEvidence(taskId: string, attempt: number, lines: string[]): void {
    const lease = this.leaseOf(taskId);
    this.evidence.record({
      taskId,
      attempt,
      kind: 'log',
      content: Buffer.from(lines.join('\n') + '\n', 'utf8'),
      engine: 'demo-seeder',
      owner: lease.owner,
      token: lease.token,
    });
  }

  private create(spec: TaskSpec, complete: boolean): void {
    this.controller.createTask({
      id: spec.id,
      projectId: spec.projectId,
      title: spec.title,
      objective: complete ? `Objective for ${spec.id}: ${spec.title}` : undefined,
      acceptanceCriteria: complete ? `Acceptance for ${spec.id}: tests pass` : undefined,
      dependencies: spec.deps,
      branch: branchOf(spec),
    });
  }

  /** ready -> leased (manual lease) -> running. Caller handles the tick that promoted it. */
  private startRunning(spec: TaskSpec): LeaseInfo {
    const lease = this.leaseNow(spec.id);
    // Bump the task attempt counter like tick leasing does (leaseTask),
    // so retry exhaustion counts manual attempts correctly.
    this.store.incrementAttempt(spec.id);
    this.controller.transition(spec.id, 'leased', { actor: 'scheduler', reason: 'demo seed: leased' });
    this.controller.markRunning(spec.id, lease.owner, lease.token);
    return lease;
  }

  private crash(spec: TaskSpec): void {
    const lease = this.leaseOf(spec.id);
    this.controller.applyAttemptExit({
      taskId: spec.id,
      owner: lease.owner,
      token: lease.token,
      reason: 'crashed',
    });
  }

  private completeWithEvidence(spec: TaskSpec, attempt: number): void {
    const lease = this.leaseOf(spec.id);
    this.recordLogEvidence(spec.id, attempt, [
      `[demo] ${spec.id} attempt ${attempt}`,
      'tests: passed (fake demo evidence)',
      'lint: clean',
    ]);
    this.step();
    this.writeCheckout(spec);
    this.controller.completeTask(spec.id, lease.owner, lease.token);
  }

  /**
   * The same layout the controller uses (<data>/checkouts/<project>/<task>,
   * a shared clone on the task branch with one work commit), so the demo's
   * diff, review and integrate views act on real work.
   */
  private writeCheckout(spec: TaskSpec): void {
    const repo = this.repos.get(spec.projectId);
    if (this.dataRoot === undefined || !repo) return;
    const dir = join(this.dataRoot, 'checkouts', spec.projectId, spec.id);
    if (existsSync(dir)) return;
    mkdirSync(join(this.dataRoot, 'checkouts', spec.projectId), { recursive: true });
    const res = spawnSync('git', ['clone', '--shared', '-q', repo, dir], { encoding: 'utf8', env: { ...process.env, ...this.gitEnv } });
    if (res.status !== 0) throw new Error(`seed: clone failed for ${spec.id}: ${res.stderr ?? ''}`);
    const file = spec.branchSlug ?? spec.id;
    git(dir, this.gitEnv, 'checkout', '-q', '-b', branchOf(spec));
    mkdirSync(join(dir, 'src'), { recursive: true });
    writeFileSync(join(dir, 'src', `${file}.ts`), `// ${spec.projectId}/${file}: ${spec.title}\nexport const change = '${file}';\n`);
    git(dir, this.gitEnv, 'add', '-A');
    git(dir, this.gitEnv, 'commit', '-q', '-m', `${spec.id}: ${spec.title}`);
  }

  private integrateWithRealMerge(spec: TaskSpec): void {
    const repo = this.repos.get(spec.projectId);
    if (!repo) throw new Error(`seed: no repo for ${spec.projectId}`);
    const mergeSha = mergeTaskBranch(repo, this.gitEnv, spec);
    this.step();
    this.controller.integrate(spec.id, ARCHITECT);
    this.store.appendEvent({
      projectId: spec.projectId,
      taskId: spec.id,
      kind: 'integration-recorded',
      actor: ARCHITECT,
      payload: {
        mergeSha,
        targetBranch: 'ai/integration',
        taskBranch: branchOf(spec),
      },
    });
  }

  run(): void {
    // Phase A — create every task as a draft. Incomplete (draft-target)
    // tasks stay draft forever. Complete tasks promote on ticks below;
    // a dependent promotes only once its prerequisites are satisfied
    // (reviewed/integrated/approved-merge), so we tick right before
    // running each task (candidates are empty: tick never leases).
    for (const t of TASKS) {
      this.create(t, t.target !== 'draft');
      this.step(2);
    }

    const promote = (id: string): void => {
      this.controller.tick();
      promoteNoTick(id);
    };

    const promoteNoTick = (id: string): void => {
      const row = this.controller.getTask(id);
      if (row?.status === 'draft') {
        this.controller.transition(id, 'ready', {
          actor: ARCHITECT,
          reason: 'demo seed: dependencies satisfied',
        });
      }
    };

    // Helper: run one task (promote -> lease -> running -> complete).
    const runToReview = (id: string, attempt = 1): void => {
      const t = TASKS.find((x) => x.id === id) as TaskSpec;
      this.step();
      promote(t.id);
      this.startRunning(t);
      this.recordAttempt(t.id, attempt);
      this.completeWithEvidence(t, attempt);
    };

    // Phase B — approved-merge tasks first (no deps): full happy path.
    for (const t of TASKS) {
      if (t.target === 'approved-merge') {
        runToReview(t.id);
        this.controller.recordReview(t.id, 'pass', 'demo-reviewer', 'Demo review: looks good.');
        this.integrateWithRealMerge(t);
        this.controller.approveMerge(t.id, 'demo-owner', true);
      }
    }
    // Integrated: deps (approved-merge / integrated) satisfied by now.
    for (const t of TASKS) {
      if (t.target === 'integrated') {
        runToReview(t.id);
        this.controller.recordReview(t.id, 'pass', 'demo-reviewer', 'Demo review: looks good.');
        this.integrateWithRealMerge(t);
      }
    }

    // reviewed / awaiting-review / rejected: deps satisfied by the chains.
    for (const t of TASKS) {
      if (t.target === 'awaiting-review') {
        runToReview(t.id);
      } else if (t.target === 'reviewed') {
        runToReview(t.id);
        this.controller.recordReview(t.id, 'pass', 'demo-reviewer', 'Demo review: approved.');
      } else if (t.target === 'rejected') {
        runToReview(t.id);
        this.controller.recordReview(t.id, 'fail', 'demo-reviewer', 'Demo review: changes needed.');
      }
    }

    // Failed: run attempt 1, crash; re-lease manually (retryable -> leased),
    // run attempt 2, crash; attempt 3, crash; final tick fails it.
    for (const t of TASKS) {
      if (t.target !== 'failed') continue;
      this.step();
      promote(t.id);
      this.startRunning(t);
      this.recordAttempt(t.id, 1);
      this.crash(t);
      for (let attempt = 2; attempt <= 3; attempt++) {
        this.step();
        const lease = this.leaseNow(t.id);
        this.store.incrementAttempt(t.id);
        this.controller.transition(t.id, 'leased', { actor: 'scheduler', reason: 'demo seed: retry leased' });
        this.recordAttempt(t.id, attempt);
        this.controller.markRunning(t.id, lease.owner, lease.token);
        this.crash(t);
      }
      this.controller.tick(); // retryable at maxAttempts -> failed
    }

    // Retryable: crash attempt 1, re-lease, crash attempt 2 -> retryable
    // below maxAttempts, left there for the page.
    for (const t of TASKS) {
      if (t.target !== 'retryable') continue;
      this.step();
      promote(t.id);
      this.startRunning(t);
      this.recordAttempt(t.id, 1);
      this.crash(t);
      this.step();
      const lease = this.leaseNow(t.id);
      this.store.incrementAttempt(t.id);
      this.controller.transition(t.id, 'leased', { actor: 'scheduler', reason: 'demo seed: retry leased' });
      this.recordAttempt(t.id, 2);
      this.controller.markRunning(t.id, lease.owner, lease.token);
      this.crash(t);
    }

    // Phase E — cancelled (from ready; legal edge).
    for (const t of TASKS) {
      if (t.target !== 'cancelled') continue;
      this.controller.cancelTask(t.id, ARCHITECT, 'Superseded by demo plan');
      this.step(2);
    }

    // Phase F — checkpointed after the final tick: the next tick would
    // release them, so promote (if still draft) without ticking further.
    for (const t of TASKS) {
      if (t.target !== 'checkpointed') continue;
      this.step();
      promoteNoTick(t.id);
      this.startRunning(t);
      this.recordAttempt(t.id, 1);
      const lease = this.leaseOf(t.id);
      this.controller.checkpoint(t.id, lease.owner, lease.token, {
        state: { progress: 'half done (demo)' },
        stopWork: true,
      });
    }

    // Phase G — blocked (owner hold on ready tasks) and ready targets.
    // Dependencies of ready targets are satisfied by now (approved-merge /
    // integrated / reviewed), so the legal ready edge applies directly.
    for (const t of TASKS) {
      if (t.target === 'blocked') {
        this.controller.holdTask(t.id, ARCHITECT, 'Waiting on external demo input');
        this.step(2);
      } else if (t.target === 'ready') {
        const row = this.controller.getTask(t.id);
        if (row?.status === 'draft') {
          this.controller.transition(t.id, 'ready', {
            actor: ARCHITECT,
            reason: 'demo seed: dependencies satisfied, ready',
          });
        }
        this.step(2);
      }
    }

    // Phase H — live work: leased (terminal seeded state) + running. Manual
    // leases, pid-less attempts, no further tick.
    for (const t of TASKS) {
      if (t.target === 'leased') {
        this.step();
        this.leaseNow(t.id);
        this.controller.transition(t.id, 'leased', { actor: 'scheduler', reason: 'demo seed: leased' });
        this.recordAttempt(t.id, 1);
      } else if (t.target === 'running') {
        this.step();
        promoteNoTick(t.id);
        this.startRunning(t);
        this.recordAttempt(t.id, 1);
      }
    }
  }
}

function guardHome(home: string, force: boolean): string {
  if (!isAbsolute(home)) {
    throw new Error(`seed: --home must be an absolute path, got "${home}"`);
  }
  const resolved = resolve(home);
  const liveData = Platform.paths({}).data;
  const liveHome = dirname(liveData);
  if (resolved === liveHome || resolved === liveData) {
    throw new Error(`seed: refusing to seed the live platform home (${resolved})`);
  }
  if (existsSync(resolved) && readdirSync(resolved).length > 0) {
    if (!force) {
      throw new Error(
        `seed: --home ${resolved} is non-empty; pass --force to re-seed (the demo home is disposable scratch data)`,
      );
    }
    // Clear only the platform roots + projects/ inside the given home.
    const roots = Platform.paths({ home: resolved });
    for (const dir of [roots.config, roots.data, roots.logs, roots.cache, join(resolved, 'projects')]) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  return resolved;
}

export function seedDemoHome(options: SeedDemoHomeOptions): SeedSummary {
  const home = guardHome(options.home, options.force ?? false);
  const seed = options.seed ?? 1;
  const EPOCH = options.epoch ?? DEFAULT_EPOCH;
  const roots = Platform.paths({ home });
  Platform.ensureRoots(roots);

  let clock = EPOCH;
  const now = () => clock;
  const advance = (ms: number): void => {
    clock += ms;
  };
  const gitEnv: Record<string, string> = {
    GIT_AUTHOR_NAME: 'Demo Architect',
    GIT_AUTHOR_EMAIL: 'demo-architect@example.invalid',
    GIT_COMMITTER_NAME: 'Demo Architect',
    GIT_COMMITTER_EMAIL: 'demo-architect@example.invalid',
    GIT_AUTHOR_DATE: new Date(EPOCH).toISOString(),
    GIT_COMMITTER_DATE: new Date(EPOCH).toISOString(),
    // Isolate from the user's global/system git config (gpgsign, hooks,
    // templates must not break or change the seeded repos).
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
  };

  const repos = createDemoRepos(home, gitEnv);
  const store = openStore(join(roots.data, 'devweft.db'), { now });
  try {
    for (const p of PROJECTS) {
      store.addProject({ id: p.id, repositoryPath: repos.get(p.id) as string, targetBranch: 'main' });
    }
    const evidence = createEvidenceStore({ store, dataRoot: roots.data });
    const seeder = new Seeder({ store, evidence, repos, gitEnv, seed, now, advance, dataRoot: roots.data });
    seeder.run();

    // Provider/agent accounts (fake identities, no keys — ADR-021).
    addAccount(store, { id: 'demo-free', provider: 'demo-free' });
    recordSignIn(store, 'demo-free', EPOCH + HOUR);
    addAccount(store, { id: 'demo-quota', provider: 'demo-quota' });
    recordSignIn(store, 'demo-quota', EPOCH + 2 * HOUR);
    recordLimitPause(store, 'demo-quota', EPOCH + 20 * HOUR, 'demo-official-store');
    addAccount(store, { id: 'demo-standby', provider: 'demo-standby' });
    recordSignIn(store, 'demo-standby', EPOCH + 3 * HOUR);
    recordLimitPause(store, 'demo-standby', EPOCH - HOUR, 'demo-official-store');
    addAccount(store, { id: 'demo-disabled', provider: 'demo-disabled' });
    recordSignIn(store, 'demo-disabled', EPOCH + HOUR);
    recordSignOut(store, 'demo-disabled');

    // Knowledge: real sync over the demo repos (ADR-025).
    const knowledge = createKnowledgeIndex({
      dataRoot: roots.data,
      projectRoot: (pid: string) => repos.get(pid),
    });
    try {
      for (const p of PROJECTS) knowledge.sync(p.id);
    } finally {
      knowledge.close();
    }

    const byStatus: Record<string, number> = {};
    const taskIdsByStatus: Record<string, string[]> = {};
    for (const p of PROJECTS) {
      for (const row of store.listTasks(p.id)) {
        byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;
        (taskIdsByStatus[row.status] ??= []).push(row.id);
      }
    }
    for (const list of Object.values(taskIdsByStatus)) list.sort();
    const events = store.listEvents({ limit: 100000 });
    return {
      home,
      seed,
      byStatus,
      taskIdsByStatus,
      firstEventAt: events.length > 0 ? events[0]!.createdAt : 0,
      lastEventAt: events.length > 0 ? events[events.length - 1]!.createdAt : 0,
    };
  } finally {
    store.close();
  }
}

export function main(argv: string[]): number {
  let home: string | undefined;
  let force = false;
  let seed = 1;
  let epoch: number | undefined;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--home') {
      home = argv[++i];
    } else if (arg === '--force') {
      force = true;
    } else if (arg === '--seed') {
      const v = argv[++i];
      const n = v === undefined ? Number.NaN : Number(v);
      if (!Number.isInteger(n)) {
        process.stderr.write(`seed: --seed needs an integer, got "${v ?? ''}"\n`);
        return 2;
      }
      seed = n;
    } else if (arg === '--epoch') {
      // 'now-<N>h' anchors the window N hours back; events span ~16 h, so now-16h ends it near the present (owner review installs).
      const v = argv[++i] ?? '';
      const rel = /^now-(\d{1,3})h$/.exec(v);
      const t = rel ? Date.now() - Number(rel[1]) * 3600_000 : Date.parse(v);
      if (!Number.isFinite(t)) {
        process.stderr.write(`seed: --epoch needs an ISO time or now-<N>h, got "${v}"\n`);
        return 2;
      }
      epoch = t;
    } else if (arg === '--help' || arg === '-h') {
      process.stdout.write(
        'Usage: node scripts/demo/seed.ts --home <dir> [--force] [--seed <n>] [--epoch <iso|now-<N>h>]\n' +
          'Fills a disposable demo DEVWEFT_HOME (see scripts/demo/README.md).\n',
      );
      return 0;
    } else {
      process.stderr.write(`seed: unknown argument "${arg}"\n`);
      return 2;
    }
  }
  if (!home) {
    process.stderr.write('seed: --home <dir> is required\n');
    return 2;
  }
  try {
    const summary = seedDemoHome({ home, force, seed, ...(epoch === undefined ? {} : { epoch }) });
    const lines = Object.keys(summary.byStatus)
      .sort()
      .map((s) => `  ${s}: ${summary.byStatus[s]}`)
      .join('\n');
    process.stdout.write(
      `Demo home seeded at ${summary.home} (seed ${summary.seed})\n` +
        `Projects: ${PROJECTS.map((p) => p.id).join(', ')}\n` +
        `Tasks by status:\n${lines}\n` +
        'Run it with: DEVWEFT_HOME=' + summary.home + ' devweft serve --port 0\n',
    );
    return 0;
  } catch (err) {
    process.stderr.write(`seed: ${err instanceof Error ? err.message : String(err)}\n`);
    return 1;
  }
}

const invokedAsScript = (() => {
  try {
    return process.argv[1] !== undefined && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (invokedAsScript) {
  process.exitCode = main(process.argv.slice(2));
}
