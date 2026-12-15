// Simulated-upstream contribution pathway
// (`learning-collaboration-and-educator` tasks 2.1 + 2.2, DW-026/DW-023/
// DW-022; EDU-14; ADR-013/017/026/028/035; design D2/D3).
//
// Task 2.1 — the fixture loader: the contribution "upstream" is an ordinary
// local Git repository (path only) plus fixture records (issues, licence,
// contribution rules, maintainer AI policy). Loading probes the repository
// through the hardened checkout seam's injectable `GitRunner` and stores the
// records labelled simulated. Draft reviews are local records stored as
// labelled simulated instance evidence. No network is opened and no
// credential is read — a non-local remote shape is refused before any git
// invocation.
//
// Task 2.2 — the gate records three facts BEFORE any branch exists: the
// licence (SPDX expression where present; absent/non-SPDX stays honestly
// labelled `unknown`, never invented), a rules-read acknowledgement, and the
// maintainer AI policy. Unknown licence, unread rules, or a policy that
// forbids the planned AI assistance refuse deterministically, naming the
// missing/forbidding fact; maintainer policy wins over learner preference.
// `branchForIssue` refuses without an accepted gate, so no branch or checkout
// can be created ahead of the gate. Real upstreams are handled by absence:
// DevWeft offers no posting path; asking names the explicit outside-DevWeft
// steps and touches no seam.
//
// Outcomes are values, never throws, mirroring sign-off.ts/instances.ts.
// Other modules are imported only through their `index.ts` (checkout).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import {
  createCheckoutProvider,
  hardenedGitArgs,
  hardenedGitEnv,
  type Checkout,
  type CheckoutProvider,
  type GitRunner,
} from '../checkout/index.ts';

/** Standing honest label for every simulated-upstream surface and record. */
export const SIMULATED_CONTRIBUTION_LABEL = 'simulated upstream (local fixture, not a real contribution)' as const;

/** Honest label when no SPDX licence was declared; never an invented id. */
export const UNKNOWN_LICENCE_LABEL = 'unknown (no SPDX licence declared)' as const;

/** Closed maintainer AI-policy set (design D3). */
export const MAINTAINER_AI_POLICIES = ['allowed', 'forbidden', 'not-stated'] as const;

export type MaintainerAiPolicy = (typeof MAINTAINER_AI_POLICIES)[number];

/** Draft-review verdicts a simulated maintainer may record. */
export const DRAFT_REVIEW_VERDICTS = ['approved', 'changes-requested', 'commented'] as const;

export type DraftReviewVerdict = (typeof DRAFT_REVIEW_VERDICTS)[number];

/** Why a contribution operation refused — closed set, stable for callers. */
export type ContributionRefusalReason =
  | 'invalid-input'
  | 'non-local-remote'
  | 'not-a-repository'
  | 'unknown-fixture'
  | 'unknown-issue'
  | 'unknown-licence'
  | 'rules-unread'
  | 'ai-policy-forbidden'
  | 'ai-policy-unknown'
  | 'no-accepted-gate'
  | 'checkout-failed'
  | 'real-upstream-refused';

/** Outcome of a contribution operation: a value, or a refusal with its reason. */
export type ContributionOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: ContributionRefusalReason; detail: string };

/** One fixture issue on the simulated upstream (data only). */
export interface FixtureIssue {
  id: string;
  title: string;
  /** Branch slug suffix; defaults to the issue id when absent. */
  slug?: string;
}

/** The loaded simulated-upstream record (task 2.1). */
export interface SimulatedUpstream {
  fixtureId: string;
  /** Resolved local repository path — the only remote shape ever accepted. */
  remotePath: string;
  /** SPDX expression where declared, else `null` (labelled unknown). */
  licenceSpdx: string | null;
  /** `licenceSpdx`, or {@link UNKNOWN_LICENCE_LABEL} when none is known. */
  licence: string | typeof UNKNOWN_LICENCE_LABEL;
  rulesRef: string;
  rulesText: string;
  aiPolicy: MaintainerAiPolicy;
  issues: FixtureIssue[];
  simulated: true;
  label: typeof SIMULATED_CONTRIBUTION_LABEL;
  loadedAt: number;
}

/** Input for loading one simulated upstream fixture (task 2.1). */
export interface LoadUpstreamInput {
  fixtureId: string;
  /** Local path of the fixture Git repository; anything else is refused. */
  remotePath: string;
  /** SPDX expression where declared; absent/non-SPDX is recorded unknown. */
  licenceSpdx?: string | null;
  rulesRef: string;
  rulesText: string;
  aiPolicy: MaintainerAiPolicy;
  issues: readonly FixtureIssue[];
}

/** The recorded licence/rules/AI-policy gate acceptance (task 2.2). */
export interface ContributionGate {
  gateId: string;
  fixtureId: string;
  licenceSpdx: string | null;
  licence: string | typeof UNKNOWN_LICENCE_LABEL;
  rulesRef: string;
  rulesAcknowledged: true;
  aiPolicy: MaintainerAiPolicy;
  planUsesAiAssistance: boolean;
  acceptedAt: number;
  simulated: true;
  label: typeof SIMULATED_CONTRIBUTION_LABEL;
}

/** Input for recording the pre-branching gate (task 2.2). */
export interface RecordGateInput {
  gateId: string;
  fixtureId: string;
  planUsesAiAssistance: boolean;
  rulesAcknowledged: boolean;
}

/** A draft review stored as labelled simulated instance evidence (task 2.1). */
export interface DraftReviewRecord {
  draftReviewId: string;
  fixtureId: string;
  gateId: string;
  issueId: string;
  reviewer: string;
  verdict: DraftReviewVerdict;
  comments: string[];
  simulated: true;
  label: typeof SIMULATED_CONTRIBUTION_LABEL;
  recordedAt: number;
}

/** Input for recording one simulated draft review (task 2.1). */
export interface RecordDraftReviewInput {
  draftReviewId: string;
  fixtureId: string;
  gateId: string;
  issueId: string;
  reviewer: string;
  verdict: DraftReviewVerdict;
  comments: readonly string[];
}

/** The branch a gate-accepted contribution plan created (task 2.2). */
export interface ContributionBranch {
  fixtureId: string;
  gateId: string;
  issueId: string;
  branch: string;
  checkoutPath: string;
  simulated: true;
  label: typeof SIMULATED_CONTRIBUTION_LABEL;
}

/** Persistence port: the Store-backed binding binds the same shape. */
export interface ContributionStore {
  loadUpstream(fixtureId: string): SimulatedUpstream | null;
  saveUpstream(upstream: SimulatedUpstream): void;
  loadGate(gateId: string): ContributionGate | null;
  saveGate(gate: ContributionGate): void;
  loadDraftReview(draftReviewId: string): DraftReviewRecord | null;
  saveDraftReview(record: DraftReviewRecord): void;
  listDraftReviews(fixtureId: string): DraftReviewRecord[];
}

/** The contribution pathway port the learning runtime consumes. */
export interface ContributionPathway {
  loadUpstream(input: LoadUpstreamInput): ContributionOutcome<SimulatedUpstream>;
  getUpstream(fixtureId: string): SimulatedUpstream | null;
  recordGate(input: RecordGateInput): ContributionOutcome<ContributionGate>;
  getGate(gateId: string): ContributionGate | null;
  branchForIssue(input: {
    gateId: string;
    fixtureId: string;
    issueId: string;
    checkoutsRoot: string;
  }): Promise<ContributionOutcome<ContributionBranch>>;
  recordDraftReview(input: RecordDraftReviewInput): ContributionOutcome<DraftReviewRecord>;
  listDraftReviews(fixtureId: string): DraftReviewRecord[];
  /** DevWeft offers no real-upstream posting path; always refuses (D2). */
  requestRealPullRequest(input: { fixtureId: string; issueId: string }): ContributionOutcome<never>;
}

export interface ContributionDeps {
  store: ContributionStore;
  /** Injectable git runner for the fixture probe; default spawns hardened git. */
  gitRunner?: GitRunner;
  /** Injectable checkout provider for branching; default is the settled seam. */
  checkoutProvider?: CheckoutProvider;
  /** Injectable clock (epoch ms); default `Date.now`. */
  now?: () => number;
}

const FIXTURE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const ISSUE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
// One SPDX licence id (ADR-028 practice, mirroring plugins/intake.ts).
const SPDX_ID_RE = /^[A-Za-z0-9][A-Za-z0-9.+-]*$/;
const DETAIL_MAX = 2000;
const MAX_ISSUES = 100;
const MAX_COMMENTS = 100;

function ok<T>(value: T): ContributionOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: ContributionRefusalReason, detail: string): ContributionOutcome<T> {
  return { status: 'refused', reason, detail };
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `…${text.slice(-DETAIL_MAX)}` : text;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

function validSegment(value: unknown, re: RegExp): value is string {
  return typeof value === 'string' && re.test(value) && !value.includes('..') && !value.endsWith('.');
}

/**
 * Normalise a declared licence to an SPDX expression, or `null` when absent
 * or not SPDX-shaped. A valid expression is a single id, or ids joined by
 * `AND`/`OR`/`WITH` with optional parentheses (e.g. `(MIT OR Apache-2.0)`);
 * anything else is honestly unknown, never repaired into an invented id.
 */
export function normaliseLicenceSpdx(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  if (text === '' || text.length > 200) return null;
  const tokens = text.match(/\(|\)|[^\s()]+/g) ?? [];
  if (tokens.length === 0) return null;
  // Strict operand/operator grammar: adjacent operands (`MIT License`)
  // and dangling operators are not SPDX expressions.
  let depth = 0;
  let expectOperand = true;
  for (const token of tokens) {
    if (token === '(') {
      if (!expectOperand) return null;
      depth += 1;
      continue;
    }
    if (token === ')') {
      if (expectOperand) return null;
      depth -= 1;
      if (depth < 0) return null;
      expectOperand = false;
      continue;
    }
    if (token === 'AND' || token === 'OR' || token === 'WITH') {
      if (expectOperand) return null;
      expectOperand = true;
      continue;
    }
    if (!SPDX_ID_RE.test(token)) return null;
    if (!expectOperand) return null;
    expectOperand = false;
  }
  return depth === 0 && !expectOperand ? text : null;
}

/**
 * A remote is local only when it is a plain local path. Anything carrying a
 * URL scheme, scp-like `host:path` shape, or credential-bearing authority is
 * refused before any git invocation — the fixture pathway opens no network.
 */
function isLocalRemotePath(remotePath: string): boolean {
  if (remotePath.trim() === '') return false;
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(remotePath)) {
    // A bare drive letter (`C:\...` / `C:/...`) is a local Windows path.
    if (/^[A-Za-z]:[\\/]/.test(remotePath)) return true;
    return false;
  }
  if (remotePath.includes('://')) return false;
  if (/^[^/\s\\]+:/.test(remotePath)) return false; // scp-like host:path
  if (remotePath.includes('@')) return false; // user@host authority, never a fixture path
  return true;
}

function defaultGitRunner(): GitRunner {
  return (args, options) => {
    try {
      const stdout = execFileSync('git', args, {
        cwd: options?.cwd,
        encoding: 'utf8',
        env: hardenedGitEnv(),
        stdio: ['ignore', 'pipe', 'pipe'],
        maxBuffer: 16 * 1024 * 1024,
      });
      return { status: 0, stdout, stderr: '' };
    } catch (err) {
      const e = err as { status?: number | null; stdout?: unknown; stderr?: unknown; message?: string };
      return {
        status: typeof e.status === 'number' ? e.status : 1,
        stdout: typeof e.stdout === 'string' ? e.stdout : '',
        stderr: typeof e.stderr === 'string' ? e.stderr : (e.message ?? String(err)),
      };
    }
  };
}

function copyUpstream(u: SimulatedUpstream): SimulatedUpstream {
  return { ...u, issues: u.issues.map((i) => ({ ...i })) };
}

function copyGate(g: ContributionGate): ContributionGate {
  return { ...g };
}

function copyReview(r: DraftReviewRecord): DraftReviewRecord {
  return { ...r, comments: [...r.comments] };
}

/** In-memory store: deep copies both ways, so records cannot be mutated through returns. */
export function createMemoryContributionStore(): ContributionStore {
  const upstreams = new Map<string, SimulatedUpstream>();
  const gates = new Map<string, ContributionGate>();
  const reviews = new Map<string, DraftReviewRecord>();
  return {
    loadUpstream(fixtureId) {
      const found = upstreams.get(fixtureId);
      return found ? copyUpstream(found) : null;
    },
    saveUpstream(upstream) {
      upstreams.set(upstream.fixtureId, copyUpstream(upstream));
    },
    loadGate(gateId) {
      const found = gates.get(gateId);
      return found ? copyGate(found) : null;
    },
    saveGate(gate) {
      gates.set(gate.gateId, copyGate(gate));
    },
    loadDraftReview(draftReviewId) {
      const found = reviews.get(draftReviewId);
      return found ? copyReview(found) : null;
    },
    saveDraftReview(record) {
      reviews.set(record.draftReviewId, copyReview(record));
    },
    listDraftReviews(fixtureId) {
      return [...reviews.values()]
        .filter((r) => r.fixtureId === fixtureId)
        .map(copyReview);
    },
  };
}

interface ContributionFileState {
  upstreams: SimulatedUpstream[];
  gates: ContributionGate[];
  draftReviews: DraftReviewRecord[];
}

/**
 * JSON-file store binding the same port (the temporary-Store analogue for
 * this self-contained seam, mirroring the JSON-file preset persistence):
 * writes are flushed atomically-ish on every mutation so evidence survives
 * a restart; a corrupt/absent file reads as empty rather than throwing.
 */
export function createJsonFileContributionStore(path: string): ContributionStore {
  const state: ContributionFileState = { upstreams: [], gates: [], draftReviews: [] };
  try {
    if (existsSync(path)) {
      const parsed = JSON.parse(readFileSync(path, 'utf8')) as Partial<ContributionFileState>;
      if (Array.isArray(parsed.upstreams)) state.upstreams = parsed.upstreams as SimulatedUpstream[];
      if (Array.isArray(parsed.gates)) state.gates = parsed.gates as ContributionGate[];
      if (Array.isArray(parsed.draftReviews)) state.draftReviews = parsed.draftReviews as DraftReviewRecord[];
    }
  } catch {
    // Corrupt store file: start empty; the next save rewrites it wholesale.
  }

  function flush(): void {
    mkdirSync(dirname(resolve(path)), { recursive: true });
    writeFileSync(path, `${JSON.stringify({
      upstreams: state.upstreams,
      gates: state.gates,
      draftReviews: state.draftReviews,
    }, null, 2)}\n`, 'utf8');
  }

  return {
    loadUpstream(fixtureId) {
      const found = state.upstreams.find((u) => u.fixtureId === fixtureId);
      return found ? copyUpstream(found) : null;
    },
    saveUpstream(upstream) {
      const copy = copyUpstream(upstream);
      const at = state.upstreams.findIndex((u) => u.fixtureId === copy.fixtureId);
      if (at >= 0) state.upstreams[at] = copy;
      else state.upstreams.push(copy);
      flush();
    },
    loadGate(gateId) {
      const found = state.gates.find((g) => g.gateId === gateId);
      return found ? copyGate(found) : null;
    },
    saveGate(gate) {
      const copy = copyGate(gate);
      const at = state.gates.findIndex((g) => g.gateId === copy.gateId);
      if (at >= 0) state.gates[at] = copy;
      else state.gates.push(copy);
      flush();
    },
    loadDraftReview(draftReviewId) {
      const found = state.draftReviews.find((r) => r.draftReviewId === draftReviewId);
      return found ? copyReview(found) : null;
    },
    saveDraftReview(record) {
      const copy = copyReview(record);
      const at = state.draftReviews.findIndex((r) => r.draftReviewId === copy.draftReviewId);
      if (at >= 0) state.draftReviews[at] = copy;
      else state.draftReviews.push(copy);
      flush();
    },
    listDraftReviews(fixtureId) {
      return state.draftReviews.filter((r) => r.fixtureId === fixtureId).map(copyReview);
    },
  };
}

/** Create the simulated-upstream contribution pathway over injected seams (D2/D3). */
export function createContributionPathway(deps: ContributionDeps): ContributionPathway {
  const gitRunner = deps.gitRunner ?? defaultGitRunner();
  const now = deps.now ?? Date.now;

  function loadUpstream(input: LoadUpstreamInput): ContributionOutcome<SimulatedUpstream> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'loadUpstream needs a fixture record');
    if (!validSegment(input.fixtureId, FIXTURE_ID_RE)) {
      return refused('invalid-input', `loadUpstream: fixtureId "${String(input.fixtureId)}" must be a single path segment`);
    }
    if (!nonEmpty(input.remotePath) || typeof input.remotePath !== 'string') {
      return refused('invalid-input', 'loadUpstream needs a non-empty remotePath');
    }
    // Local-only is enforced before any git invocation: a network-shaped
    // remote can never reach a runner, a credential, or the network.
    if (!isLocalRemotePath(input.remotePath)) {
      return refused(
        'non-local-remote',
        `loadUpstream: "${input.remotePath}" is not a local path; the simulated upstream is a local Git remote only — no network, account or credential is used`,
      );
    }
    if (!nonEmpty(input.rulesRef)) return refused('invalid-input', 'loadUpstream needs a non-empty rulesRef');
    if (typeof input.rulesText !== 'string' || input.rulesText.trim() === '') {
      return refused('invalid-input', 'loadUpstream needs non-empty rulesText');
    }
    if (!(MAINTAINER_AI_POLICIES as readonly string[]).includes(input.aiPolicy)) {
      return refused('invalid-input', `loadUpstream: aiPolicy "${String(input.aiPolicy)}" must be one of ${MAINTAINER_AI_POLICIES.join('/')}`);
    }
    if (!Array.isArray(input.issues) || input.issues.length === 0 || input.issues.length > MAX_ISSUES) {
      return refused('invalid-input', 'loadUpstream needs 1..100 fixture issues');
    }
    const issues: FixtureIssue[] = [];
    const seen = new Set<string>();
    for (const issue of input.issues) {
      if (!issue || typeof issue !== 'object' || !validSegment(issue.id, ISSUE_ID_RE) || !nonEmpty(issue.title)) {
        return refused('invalid-input', 'loadUpstream: every fixture issue needs a segment id and a non-empty title');
      }
      if (seen.has(issue.id)) return refused('invalid-input', `loadUpstream: duplicate fixture issue "${issue.id}"`);
      seen.add(issue.id);
      if (issue.slug !== undefined && !validSegment(issue.slug, SLUG_RE)) {
        return refused('invalid-input', `loadUpstream: issue "${issue.id}" slug "${String(issue.slug)}" must be a single segment`);
      }
      issues.push({ id: issue.id, title: truncate(issue.title.trim()), ...(issue.slug ? { slug: issue.slug } : {}) });
    }

    const remotePath = resolve(input.remotePath);
    let probe;
    try {
      probe = gitRunner(hardenedGitArgs(['-C', remotePath, 'rev-parse', '--git-dir']));
    } catch (err) {
      return refused('not-a-repository', `loadUpstream: local fixture remote at ${remotePath} could not be probed: ${errText(err)}`);
    }
    if (probe.status !== 0) {
      return refused('not-a-repository', `loadUpstream: local fixture remote at ${remotePath} is not a Git repository`);
    }

    const licenceSpdx = normaliseLicenceSpdx(input.licenceSpdx ?? null);
    const upstream: SimulatedUpstream = {
      fixtureId: input.fixtureId,
      remotePath,
      licenceSpdx,
      licence: licenceSpdx ?? UNKNOWN_LICENCE_LABEL,
      rulesRef: input.rulesRef.trim(),
      rulesText: truncate(input.rulesText),
      aiPolicy: input.aiPolicy,
      issues,
      simulated: true,
      label: SIMULATED_CONTRIBUTION_LABEL,
      loadedAt: now(),
    };
    try {
      deps.store.saveUpstream(upstream);
    } catch (err) {
      return refused('invalid-input', `loadUpstream failed: ${errText(err)}`);
    }
    return ok(copyUpstream(upstream));
  }

  function getUpstream(fixtureId: string): SimulatedUpstream | null {
    if (!nonEmpty(fixtureId)) return null;
    try {
      const found = deps.store.loadUpstream(fixtureId);
      return found ? copyUpstream(found) : null;
    } catch {
      return null;
    }
  }

  function recordGate(input: RecordGateInput): ContributionOutcome<ContributionGate> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'recordGate needs a gate record');
    if (!validSegment(input.gateId, FIXTURE_ID_RE)) {
      return refused('invalid-input', `recordGate: gateId "${String(input.gateId)}" must be a single segment`);
    }
    const upstream = getUpstream(input.fixtureId);
    if (!upstream) return refused('unknown-fixture', `recordGate: no simulated upstream loaded as "${String(input.fixtureId)}"`);
    // The gate is a precondition, checked in the design's order, each refusal
    // naming the missing fact; maintainer policy wins over learner preference.
    if (upstream.licenceSpdx === null) {
      return refused(
        'unknown-licence',
        `recordGate: licence is unknown for simulated upstream "${upstream.fixtureId}" (no SPDX licence declared); supply the licence text before branching`,
      );
    }
    if (input.rulesAcknowledged !== true) {
      return refused(
        'rules-unread',
        `recordGate: contribution rules "${upstream.rulesRef}" have not been read and acknowledged; read them before branching`,
      );
    }
    if (typeof input.planUsesAiAssistance !== 'boolean') {
      return refused('invalid-input', 'recordGate needs planUsesAiAssistance as a boolean');
    }
    if (input.planUsesAiAssistance && upstream.aiPolicy === 'forbidden') {
      return refused(
        'ai-policy-forbidden',
        `recordGate: maintainer AI policy for "${upstream.fixtureId}" forbids AI-assisted contributions; replan without the forbidden assistance instead of flooding a generated pull request`,
      );
    }
    if (input.planUsesAiAssistance && upstream.aiPolicy === 'not-stated') {
      return refused(
        'ai-policy-unknown',
        `recordGate: maintainer AI policy for "${upstream.fixtureId}" is not-stated; an AI-assisted plan cannot proceed until the policy is known`,
      );
    }
    const gate: ContributionGate = {
      gateId: input.gateId,
      fixtureId: upstream.fixtureId,
      licenceSpdx: upstream.licenceSpdx,
      licence: upstream.licence,
      rulesRef: upstream.rulesRef,
      rulesAcknowledged: true,
      aiPolicy: upstream.aiPolicy,
      planUsesAiAssistance: input.planUsesAiAssistance,
      acceptedAt: now(),
      simulated: true,
      label: SIMULATED_CONTRIBUTION_LABEL,
    };
    try {
      deps.store.saveGate(gate);
    } catch (err) {
      return refused('invalid-input', `recordGate failed: ${errText(err)}`);
    }
    return ok(copyGate(gate));
  }

  function getGate(gateId: string): ContributionGate | null {
    if (!nonEmpty(gateId)) return null;
    try {
      const found = deps.store.loadGate(gateId);
      return found ? copyGate(found) : null;
    } catch {
      return null;
    }
  }

  async function branchForIssue(input: {
    gateId: string;
    fixtureId: string;
    issueId: string;
  }): Promise<ContributionOutcome<ContributionBranch>> {
    const checkoutsRoot = (input as { checkoutsRoot?: unknown }).checkoutsRoot;
    if (!nonEmpty(checkoutsRoot)) {
      return refused('invalid-input', 'branchForIssue needs a non-empty checkoutsRoot');
    }
    const gate = getGate(input.gateId);
    if (!gate || gate.fixtureId !== input.fixtureId) {
      return refused(
        'no-accepted-gate',
        `branchForIssue: no accepted licence/rules/AI-policy gate "${String(input.gateId)}" for simulated upstream "${String(input.fixtureId)}"; no branch is created before the gate`,
      );
    }
    const upstream = getUpstream(input.fixtureId);
    if (!upstream) return refused('unknown-fixture', `branchForIssue: no simulated upstream loaded as "${String(input.fixtureId)}"`);
    const issue = upstream.issues.find((i) => i.id === input.issueId);
    if (!issue) {
      return refused('unknown-issue', `branchForIssue: simulated upstream "${upstream.fixtureId}" has no fixture issue "${String(input.issueId)}"`);
    }
    const provider: CheckoutProvider = deps.checkoutProvider ?? createCheckoutProvider();
    let checkout: Checkout;
    try {
      checkout = await provider.create({
        repositoryPath: upstream.remotePath,
        checkoutsRoot: resolve(checkoutsRoot),
        projectId: upstream.fixtureId,
        taskId: issue.id,
        slug: issue.slug ?? issue.id,
      });
    } catch (err) {
      return refused('checkout-failed', `branchForIssue failed: ${errText(err)}`);
    }
    return ok({
      fixtureId: upstream.fixtureId,
      gateId: gate.gateId,
      issueId: issue.id,
      branch: checkout.branch,
      checkoutPath: checkout.path,
      simulated: true,
      label: SIMULATED_CONTRIBUTION_LABEL,
    });
  }

  function recordDraftReview(input: RecordDraftReviewInput): ContributionOutcome<DraftReviewRecord> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'recordDraftReview needs a draft review');
    if (!validSegment(input.draftReviewId, FIXTURE_ID_RE)) {
      return refused('invalid-input', `recordDraftReview: draftReviewId "${String(input.draftReviewId)}" must be a single segment`);
    }
    if (!nonEmpty(input.reviewer)) return refused('invalid-input', 'recordDraftReview needs a non-empty reviewer');
    if (!(DRAFT_REVIEW_VERDICTS as readonly string[]).includes(input.verdict)) {
      return refused('invalid-input', `recordDraftReview: verdict "${String(input.verdict)}" must be one of ${DRAFT_REVIEW_VERDICTS.join('/')}`);
    }
    if (!Array.isArray(input.comments) || input.comments.length > MAX_COMMENTS || input.comments.some((c) => typeof c !== 'string')) {
      return refused('invalid-input', 'recordDraftReview needs comments as an array of strings (at most 100)');
    }
    const gate = getGate(input.gateId);
    if (!gate || gate.fixtureId !== input.fixtureId) {
      return refused(
        'no-accepted-gate',
        `recordDraftReview: no accepted gate "${String(input.gateId)}" for simulated upstream "${String(input.fixtureId)}"`,
      );
    }
    const upstream = getUpstream(input.fixtureId);
    if (!upstream) return refused('unknown-fixture', `recordDraftReview: no simulated upstream loaded as "${String(input.fixtureId)}"`);
    if (!upstream.issues.some((i) => i.id === input.issueId)) {
      return refused('unknown-issue', `recordDraftReview: simulated upstream "${upstream.fixtureId}" has no fixture issue "${String(input.issueId)}"`);
    }
    const record: DraftReviewRecord = {
      draftReviewId: input.draftReviewId,
      fixtureId: upstream.fixtureId,
      gateId: gate.gateId,
      issueId: input.issueId,
      reviewer: input.reviewer.trim(),
      verdict: input.verdict,
      comments: input.comments.map((c) => truncate(c)),
      simulated: true,
      label: SIMULATED_CONTRIBUTION_LABEL,
      recordedAt: now(),
    };
    try {
      deps.store.saveDraftReview(record);
    } catch (err) {
      return refused('invalid-input', `recordDraftReview failed: ${errText(err)}`);
    }
    return ok(copyReview(record));
  }

  function listDraftReviews(fixtureId: string): DraftReviewRecord[] {
    if (!nonEmpty(fixtureId)) return [];
    try {
      return deps.store.listDraftReviews(fixtureId).map(copyReview);
    } catch {
      return [];
    }
  }

  function requestRealPullRequest(input: { fixtureId: string; issueId: string }): ContributionOutcome<never> {
    // Real upstreams are handled by absence (design D2): DevWeft offers no
    // posting path, holds no posting credential, and touches no git/network
    // seam for a real upstream. The learner acts outside DevWeft instead.
    return refused(
      'real-upstream-refused',
      'DevWeft does not open pull requests on real upstreams and holds no posting credential. These steps are outside DevWeft: use your own fork, your own account and your own client to prepare and post the pull request yourself.',
    );
  }

  return {
    loadUpstream,
    getUpstream,
    recordGate,
    getGate,
    branchForIssue,
    recordDraftReview,
    listDraftReviews,
    requestRealPullRequest,
  };
}
