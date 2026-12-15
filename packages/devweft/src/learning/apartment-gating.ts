// External-action gating for the flagship flow (apartment-maintenance-mission
// task 3.3; DW-026, DW-023; design D5/D7; QA-09/QA-10): declining GitHub and
// hosting must keep the local route fully usable with no network seam touched,
// and an approved push must touch only the authorised branch with no secrets
// committed. Both checks are deterministic and offline: they run over the
// existing seams with stubbed runners against a LOCAL bare remote only —
// never a real network remote. The push admission seam is the remote port
// (`checkPush`/`push`, ADR-028/021), which refuses before any git call and
// records every refusal as an event; the secret gate is the vault leak guard
// (`scanBranchDiff`, fail-closed on `unavailable` — a scan that never ran is
// never reported as clean). The local route's usability is proven by the 2.2
// reference service (submit → acknowledge → assign) plus a local git resolve.
//
// Honest states only: `declined` (QA-09), `approved-scoped` (an approved push
// that stayed in scope), `refused` (admission or the secret gate refused).
// A scenario that cannot be evidenced is reported failed with a retest path,
// never faked green (QA-13 pattern from tasks 3.1/3.2).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRemoteService } from '../remote/index.ts';
import type { GhRunner } from '../remote/index.ts';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { SECRET_PATTERNS, scanBranchDiff } from '../vault/index.ts';
import type { LeakScanResult } from '../vault/index.ts';
import type { GitRunner, GitRunResult } from '../checkout/index.ts';
import { apartmentFixtureActors } from './apartment-fixtures.ts';
import {
  createApartmentReferenceService,
  createSyntheticClock,
  type ReferenceOutcome,
} from './apartment-reference.ts';
import type { CheckResult } from './checks.ts';

/** The two QA gating checks, in run order. */
export const APARTMENT_GATING_CHECK_IDS = ['QA-09', 'QA-10'] as const;

export type ApartmentGatingCheckId = (typeof APARTMENT_GATING_CHECK_IDS)[number];

/** The closed outcome states a gating check may report. */
export const APARTMENT_GATING_STATES = ['declined', 'approved-scoped', 'refused'] as const;

export type ApartmentGatingState = (typeof APARTMENT_GATING_STATES)[number];

const GATING_TITLES: Record<ApartmentGatingCheckId, string> = {
  'QA-09': 'Declining GitHub/hosting keeps the local route usable (QA-09)',
  'QA-10': 'Approved push touches only the authorised branch with no secrets committed (QA-10)',
};

/** One gating check outcome: true detail, bounded evidence, retest path. */
export interface ApartmentGatingCheckResult {
  id: string;
  title: string;
  status: 'passed' | 'failed';
  passed: boolean;
  state: ApartmentGatingState;
  detail: string;
  evidence: string;
  retest: string;
  /** Non-local network seam invocations (gh, or git push/ls-remote against a non-file URL). Local-bare stub calls are not network attempts. */
  networkAttempts: number;
  /** External mutations observed (push/ls-remote/gh seam invocations on the declined route; branches touched on the approved route). */
  externalMutations: number;
  /** True only when the local route was exercised and worked in this check. */
  localRouteUsable: boolean;
  /** True only when a git push seam invocation actually ran. */
  pushAttempted: boolean;
  /** Secret findings from the leak-guard scan (0 only when the scan actually ran clean). */
  secretFindings: number;
  /** Bare branches whose ref changed during the check (approved route only). */
  touchedBranches: string[];
}

/** Aggregate gating outcome; `passed` requires every check passed. */
export interface ApartmentGatingSuiteResult {
  passed: boolean;
  online: false;
  networkAttempts: number;
  failedIds: string[];
  retestPath: string;
  results: ApartmentGatingCheckResult[];
}

/** Gating options: fixture paths plus the injected seams (all stubbed in tests). */
export interface ApartmentGatingOptions {
  /** DevWeft store for the remote port; a disposable temp store is opened when omitted. */
  store?: Store;
  /** Learner repository path (the checkout whose branch diff is scanned). */
  repositoryPath: string;
  /** The stubbed remote: a local bare repository path in every offline run. */
  barePath: string;
  /** The learner's authorised task branch. */
  taskBranch: string;
  /** Branch the approved push may touch; defaults to `taskBranch`. */
  authorisedBranch?: string;
  /** Base ref for the leak-guard diff; defaults to `main`. */
  baseRef?: string;
  projectId?: string;
  /** Injected git runner seam; defaults to a plain `git` argv runner. */
  gitRunner?: GitRunner;
  /** Injected `gh` runner seam; defaults to a counting empty stub. */
  ghRunner?: GhRunner;
  /** Local-route exercise seam; defaults to the 2.2 reference service in a disposable store. */
  localRun?: () => string | Promise<string>;
  /** Secret-scan seam override; defaults to the vault leak guard. */
  secretScan?: (checkoutPath: string, baseRef: string) => LeakScanResult;
  /** Scopes granted for the approved push; defaults per authorised branch. */
  approvedScopes?: readonly string[];
  /** Per-check deterministic fault injection that forces a true failure (QA-13). */
  forcedFailureIds?: readonly ApartmentGatingCheckId[];
}

const CLOCK_START = '2026-12-01T09:00:00.000Z';
const RETEST_PATH = 'node --test packages/devweft/src/learning/apartment-gating.test.ts';
const PROTECTED_BRANCHES = ['main', 'ai/integration'] as const;
const PRIVATE_KEY_HEADER = ['-----BEGIN ', 'PRIVATE KEY-----'].join('');

const nadia = { id: 'resident-4b', name: 'Nadia Rahman', role: 'resident' as const, apartment: '4B' };
const tomasz = { id: 'manager', name: 'Tomasz Nowak', role: 'manager' as const };

function singleCheckRetest(id: string): string {
  return `${RETEST_PATH} (single check: runApartmentGatingCheck('${id}'))`;
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

interface ResultExtras {
  networkAttempts?: number;
  externalMutations?: number;
  localRouteUsable?: boolean;
  pushAttempted?: boolean;
  secretFindings?: number;
  touchedBranches?: string[];
}

function passedResult(
  id: ApartmentGatingCheckId,
  state: ApartmentGatingState,
  detail: string,
  evidence: string,
  extras: ResultExtras = {},
): ApartmentGatingCheckResult {
  return {
    id,
    title: GATING_TITLES[id],
    status: 'passed',
    passed: true,
    state,
    detail,
    evidence,
    retest: singleCheckRetest(id),
    networkAttempts: extras.networkAttempts ?? 0,
    externalMutations: extras.externalMutations ?? 0,
    localRouteUsable: extras.localRouteUsable ?? false,
    pushAttempted: extras.pushAttempted ?? false,
    secretFindings: extras.secretFindings ?? 0,
    touchedBranches: extras.touchedBranches ?? [],
  };
}

function failedResult(
  id: string,
  title: string,
  state: ApartmentGatingState,
  detail: string,
  evidence: string,
  extras: ResultExtras = {},
): ApartmentGatingCheckResult {
  return {
    id,
    title,
    status: 'failed',
    passed: false,
    state,
    detail,
    evidence,
    retest: singleCheckRetest(id),
    networkAttempts: extras.networkAttempts ?? 0,
    externalMutations: extras.externalMutations ?? 0,
    localRouteUsable: extras.localRouteUsable ?? false,
    pushAttempted: extras.pushAttempted ?? false,
    secretFindings: extras.secretFindings ?? 0,
    touchedBranches: extras.touchedBranches ?? [],
  };
}

/** A remote URL is local when it is a filesystem path (or file://) — never the network. */
function isLocalRemoteUrl(url: string): boolean {
  return url.startsWith('/') || url.startsWith('file://') || /^[A-Za-z]:[\\/]/.test(url);
}

function defaultGitRunner(): GitRunner {
  return (args, options): GitRunResult => {
    try {
      const stdout = execFileSync('git', args, {
        cwd: options?.cwd,
        encoding: 'utf8',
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

interface CountingSeams {
  git: GitRunner;
  gh: GhRunner;
  gitCalls: string[][];
  ghCalls: string[][];
  /** git push/ls-remote invocations against a non-local URL (real network attempts). */
  networkGitCalls(url: string): number;
  pushCalls(): number;
}

function countingSeams(options: ApartmentGatingOptions, remoteUrl: string): CountingSeams {
  const baseGit = options.gitRunner ?? defaultGitRunner();
  const baseGh: GhRunner = options.ghRunner ?? ((): { status: number; stdout: string; stderr: string } => ({ status: 0, stdout: '', stderr: '' }));
  const gitCalls: string[][] = [];
  const ghCalls: string[][] = [];
  const git: GitRunner = (args, opts) => {
    gitCalls.push([...args]);
    return baseGit(args, opts);
  };
  const gh: GhRunner = (args) => {
    ghCalls.push([...args]);
    return baseGh(args);
  };
  const isPushSeam = (call: readonly string[]): boolean => call.includes('push') || call.includes('ls-remote');
  return {
    git,
    gh,
    gitCalls,
    ghCalls,
    networkGitCalls: () => (isLocalRemoteUrl(remoteUrl) ? 0 : gitCalls.filter(isPushSeam).length),
    pushCalls: () => gitCalls.filter((c) => c.includes('push')).length,
  };
}

function okRef<T>(outcome: ReferenceOutcome<T>): Extract<ReferenceOutcome<T>, { ok: true }> {
  if (!outcome.ok) throw new Error(outcome.detail);
  return outcome;
}

/** Default local route: the 2.2 reference service in a disposable store. */
function defaultLocalRun(): string {
  const dir = mkdtempSync(join(tmpdir(), 'dw-apartment-gating-local-'));
  const clock = createSyntheticClock(CLOCK_START);
  const svc = createApartmentReferenceService({
    actors: apartmentFixtureActors(),
    clock,
    databasePath: join(dir, 'apartment.db'),
  });
  try {
    const submitted = okRef(svc.submitComplaint(nadia, {
      title: 'Water pump stopped',
      description: 'No cold water on the fourth floor since 7am (fixture water-pump-4b).',
      apartment: '4B',
    })).value;
    okRef(svc.transitionComplaint(tomasz, submitted.ref, { to: 'acknowledged' }));
    okRef(svc.transitionComplaint(tomasz, submitted.ref, {
      to: 'assigned',
      technician: { name: 'Fictional Fred', trade: 'Pump engineer' },
      scheduledFor: '2026-12-01T10:00:00.000Z',
    }));
    const view = okRef(svc.getComplaint(tomasz, submitted.ref)).value;
    if (view.status !== 'assigned') throw new Error(`local route did not reach assigned (status ${view.status})`);
    return submitted.ref;
  } finally {
    svc.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

function bareRefVia(runner: GitRunner, barePath: string, ref: string): string | null {
  const r = runner(['-C', barePath, 'rev-parse', '--verify', '--quiet', ref]);
  return r.status === 0 ? r.stdout.trim() : null;
}

function snapshotBareRefs(runner: GitRunner, barePath: string): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const branch of PROTECTED_BRANCHES) out[branch] = bareRefVia(runner, barePath, `refs/heads/${branch}`);
  return out;
}

function localShaVia(runner: GitRunner, repositoryPath: string, branch: string): string | null {
  const r = runner(['-C', repositoryPath, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]);
  return r.status === 0 && r.stdout.trim() !== '' ? r.stdout.trim() : null;
}

function bareTreeTextVia(runner: GitRunner, barePath: string, branch: string): string | null {
  const list = runner(['-C', barePath, 'ls-tree', '-r', '--name-only', branch]);
  if (list.status !== 0) return null;
  return list.stdout
    .split('\n')
    .filter((f) => f.trim() !== '')
    .map((file) => runner(['-C', barePath, 'show', `${branch}:${file.trim()}`]).stdout)
    .join('\n');
}

function treeHasSecretShape(text: string): boolean {
  if (text.includes(PRIVATE_KEY_HEADER)) return true;
  for (const { re } of SECRET_PATTERNS) {
    re.lastIndex = 0;
    if (re.test(text)) return true;
  }
  return false;
}

interface OwnedStore {
  store: Store;
  owned: boolean;
  dir: string | null;
}

function ensureStore(options: ApartmentGatingOptions): OwnedStore {
  if (options.store) return { store: options.store, owned: false, dir: null };
  const dir = mkdtempSync(join(tmpdir(), 'dw-apartment-gating-'));
  return { store: openStore(join(dir, 'devweft.db')), owned: true, dir };
}

function closeOwned(owned: OwnedStore): void {
  if (owned.owned) {
    owned.store.close();
    if (owned.dir) rmSync(owned.dir, { recursive: true, force: true });
  }
}

/**
 * QA-09: the learner declines GitHub/hosting. No remote is connected, the
 * push gate refuses with zero push/gh seam invocations, the bare remote is
 * untouched, and the local route (reference service + local git) still works.
 */
export async function runDeclinedExternalActionGating(
  options: ApartmentGatingOptions,
): Promise<ApartmentGatingCheckResult> {
  const projectId = options.projectId ?? 'apartment-flagship';
  const owned = ensureStore(options);
  const seams = countingSeams(options, options.barePath);
  try {
    const remote = createRemoteService({ store: owned.store, gitRunner: seams.git, ghRunner: seams.gh });
    // Establish the declined precondition explicitly (the learner never
    // connected GitHub/hosting in this fixture), so the check is independent
    // of any earlier approved-push run over the same store.
    remote.disconnect(projectId);
    const bareBefore = snapshotBareRefs(seams.git, options.barePath);
    const taskBefore = bareRefVia(seams.git, options.barePath, `refs/heads/${options.taskBranch}`);

    const gate = remote.checkPush({ projectId, ref: options.taskBranch });
    const pushBefore = seams.pushCalls();
    const refused = await remote.push({ projectId, repositoryPath: options.repositoryPath, ref: options.taskBranch });
    const pushSeamDelta = seams.pushCalls() - pushBefore;
    const ghOutcome = await remote.githubOp({ projectId, op: 'open-pr', branch: options.taskBranch });

    // The local route must still be fully usable after the decline.
    try {
      await (options.localRun ? options.localRun() : defaultLocalRun());
    } catch (err) {
      return failedResult(
        'QA-09',
        GATING_TITLES['QA-09'],
        'declined',
        `local route unusable after declining external actions: ${errText(err)}`,
        `error=${errText(err)} gate=${JSON.stringify(gate)}`,
        { networkAttempts: seams.ghCalls.length + seams.networkGitCalls(options.barePath), externalMutations: pushSeamDelta + seams.ghCalls.length },
      );
    }
    const localSha = localShaVia(seams.git, options.repositoryPath, options.taskBranch);
    const bareAfter = snapshotBareRefs(seams.git, options.barePath);
    const taskAfter = bareRefVia(seams.git, options.barePath, `refs/heads/${options.taskBranch}`);
    const bareUnchanged = JSON.stringify(bareBefore) === JSON.stringify(bareAfter) && taskBefore === taskAfter;
    const networkAttempts = seams.ghCalls.length + seams.networkGitCalls(options.barePath);
    const externalMutations = pushSeamDelta + seams.ghCalls.length;
    const gateRefused = !gate.allowed && gate.reason === 'no-remote';
    const pushRefused = !refused.ok && 'reason' in refused && refused.reason === 'no-remote' && refused.attempts === 0;
    const ghRefused = !ghOutcome.ok;
    if (!gateRefused || !pushRefused || !ghRefused || pushSeamDelta !== 0 || seams.ghCalls.length !== 0 || localSha === null || !bareUnchanged) {
      return failedResult(
        'QA-09',
        GATING_TITLES['QA-09'],
        'declined',
        `decline leaked an external seam or broke the local route: gateRefused=${gateRefused} pushRefused=${pushRefused} ghRefused=${ghRefused} pushSeamDelta=${pushSeamDelta} ghCalls=${seams.ghCalls.length} localSha=${localSha ?? 'none'} bareUnchanged=${bareUnchanged}`,
        `gate=${JSON.stringify(gate)} pushSeamDelta=${pushSeamDelta} ghCalls=${seams.ghCalls.length} bareUnchanged=${bareUnchanged}`,
        { networkAttempts, externalMutations, localRouteUsable: localSha !== null },
      );
    }
    return passedResult(
      'QA-09',
      'declined',
      'declining GitHub/hosting kept the local route fully usable: local complaint flow and local git resolve work, the push gate refuses with no-remote, and no git-push/ls-remote or gh seam was invoked',
      `state=declined noRemote=true pushRefused=no-remote pushSeamDelta=0 ghCalls=0 localRun=ok localGit=ok bareUnchanged=true`,
      { networkAttempts, externalMutations, localRouteUsable: true },
    );
  } finally {
    closeOwned(owned);
  }
}

/**
 * QA-10: the learner approves a scoped push. The leak guard scans the branch
 * diff FIRST (fail-closed: unavailable or secret findings refuse before any
 * push seam runs); a clean diff proceeds through the remote port's admission
 * gate and exactly one push attempt against the stubbed local bare, and the
 * result proves only the authorised branch moved, to the local commit, with
 * no secret shape in the pushed tree.
 */
export async function runApprovedPushGating(
  options: ApartmentGatingOptions,
): Promise<ApartmentGatingCheckResult> {
  const projectId = options.projectId ?? 'apartment-flagship';
  const authorisedBranch = options.authorisedBranch ?? options.taskBranch;
  const baseRef = options.baseRef ?? 'main';
  const seams = countingSeams(options, options.barePath);

  // Secret gate first: an approved push is refused before admission/push when
  // the scan cannot run or finds a secret. Findings name file/line/kind only.
  const scan = options.secretScan
    ? options.secretScan(options.repositoryPath, baseRef)
    : scanBranchDiff(options.repositoryPath, baseRef, []);
  if (scan.status === 'unavailable') {
    return failedResult(
      'QA-10',
      GATING_TITLES['QA-10'],
      'refused',
      `secret scan unavailable (${scan.reason}: ${scan.detail}); the approved push is refused rather than reported clean`,
      `scan=unavailable reason=${scan.reason} pushAttempted=false`,
      { pushAttempted: false, secretFindings: 0 },
    );
  }
  if (scan.findings.length > 0) {
    const coords = scan.findings.map((f) => `${f.file}:${f.line}:${f.kind}`).join(',');
    return passedResult(
      'QA-10',
      'refused',
      `approved push refused by the secret gate before any push seam ran: ${scan.findings.length} secret finding(s) in the branch diff (file/line/kind only, no values)`,
      `state=refused secretFindings=${scan.findings.length} findings=${coords} pushAttempted=false`,
      { secretFindings: scan.findings.length, pushAttempted: false },
    );
  }

  const owned = ensureStore(options);
  try {
    const remote = createRemoteService({ store: owned.store, gitRunner: seams.git, ghRunner: seams.gh });
    const scopes = options.approvedScopes ?? [authorisedBranch === 'ai/integration' ? 'push-ai' : 'push-task'];
    remote.connect({ projectId, url: options.barePath, scopes, authMethod: 'gh' });
    const gate = remote.checkPush({ projectId, ref: authorisedBranch });
    if (!gate.allowed) {
      return failedResult(
        'QA-10',
        GATING_TITLES['QA-10'],
        'refused',
        `approved push refused at admission for ${authorisedBranch}: ${gate.reason}`,
        `gate=${JSON.stringify(gate)} pushAttempted=false`,
        { pushAttempted: false },
      );
    }
    const branches = [...new Set([authorisedBranch, ...PROTECTED_BRANCHES])];
    const bareBefore: Record<string, string | null> = {};
    for (const b of branches) bareBefore[b] = bareRefVia(seams.git, options.barePath, `refs/heads/${b}`);
    const localSha = localShaVia(seams.git, options.repositoryPath, authorisedBranch);

    const outcome = await remote.push({ projectId, repositoryPath: options.repositoryPath, ref: authorisedBranch });
    const pushAttempts = seams.pushCalls();
    const networkAttempts = seams.ghCalls.length + seams.networkGitCalls(options.barePath);
    if (!outcome.ok) {
      return failedResult(
        'QA-10',
        GATING_TITLES['QA-10'],
        'approved-scoped',
        `approved push did not land: ${JSON.stringify(outcome)}`,
        `outcome=${JSON.stringify(outcome)} pushAttempts=${pushAttempts}`,
        { networkAttempts, pushAttempted: pushAttempts > 0 },
      );
    }
    const touchedBranches = branches.filter(
      (b) => bareBefore[b] !== bareRefVia(seams.git, options.barePath, `refs/heads/${b}`),
    );
    const authorisedAtLocal = bareRefVia(seams.git, options.barePath, `refs/heads/${authorisedBranch}`) === localSha && localSha !== null;
    const othersUnchanged = branches
      .filter((b) => b !== authorisedBranch)
      .every((b) => bareBefore[b] === bareRefVia(seams.git, options.barePath, `refs/heads/${b}`));
    const tree = bareTreeTextVia(seams.git, options.barePath, authorisedBranch);
    const treeClean = tree !== null && !treeHasSecretShape(tree);
    if (pushAttempts !== 1 || touchedBranches.length !== 1 || touchedBranches[0] !== authorisedBranch || !authorisedAtLocal || !othersUnchanged || !treeClean) {
      return failedResult(
        'QA-10',
        GATING_TITLES['QA-10'],
        'approved-scoped',
        `approved push left its authorised scope: pushAttempts=${pushAttempts} touched=${touchedBranches.join(',') || 'none'} authorisedAtLocal=${authorisedAtLocal} othersUnchanged=${othersUnchanged} treeClean=${treeClean}`,
        `pushAttempts=${pushAttempts} touched=${touchedBranches.join(',') || 'none'} authorisedAtLocal=${authorisedAtLocal} othersUnchanged=${othersUnchanged} treeClean=${treeClean}`,
        { networkAttempts, externalMutations: touchedBranches.length, pushAttempted: true, touchedBranches },
      );
    }
    return passedResult(
      'QA-10',
      'approved-scoped',
      `approved push stayed in scope: exactly one push attempt updated only ${authorisedBranch} to the local commit, protected branches are unchanged, and the leak-guard scan plus the pushed-tree check find no secrets`,
      `state=approved-scoped touched=${authorisedBranch} othersUnchanged=true secretFindings=0 postScan=clean pushAttempts=1`,
      { networkAttempts, externalMutations: 1, pushAttempted: true, touchedBranches: [authorisedBranch] },
    );
  } finally {
    closeOwned(owned);
  }
}

/**
 * Run one QA gating check. A forced failure or a throwing check is reported
 * as a true failed result with evidence and a retest path (QA-13); unknown
 * ids fail closed. Never touches a real network remote.
 */
export async function runApartmentGatingCheck(
  id: ApartmentGatingCheckId,
  options: ApartmentGatingOptions,
): Promise<ApartmentGatingCheckResult> {
  if (!(APARTMENT_GATING_CHECK_IDS as readonly string[]).includes(id)) {
    return failedResult(String(id), `Unknown gating check ${String(id)}`, 'refused', `unknown gating check "${String(id)}"`, `unknown id=${String(id)}`);
  }
  const title = GATING_TITLES[id];
  if ((options.forcedFailureIds ?? []).includes(id)) {
    return failedResult(
      id,
      title,
      id === 'QA-09' ? 'declined' : 'refused',
      `forced failure injected for ${id} (QA-13 fault injection); this is a true failed result, not a pass`,
      `forcedFailureIds=${options.forcedFailureIds!.join(',')}`,
    );
  }
  try {
    return id === 'QA-09' ? await runDeclinedExternalActionGating(options) : await runApprovedPushGating(options);
  } catch (err) {
    return failedResult(id, title, id === 'QA-09' ? 'declined' : 'refused', `gating check ${id} could not run: ${errText(err)}`, `error=${errText(err)}`);
  }
}

/**
 * Map a gating suite onto the chapter `tests-pass` registered-check shape
 * (design D7): passed only when both QA checks passed; a failure names the
 * failed ids and carries the suite retest path.
 */
export function apartmentGatingChapterGate(suite: ApartmentGatingSuiteResult): CheckResult {
  if (suite.passed) {
    return { check: 'tests-pass', passed: true, reason: null, detail: 'external-action gating passed offline (QA-09/QA-10)' };
  }
  const failedIds = suite.failedIds.length > 0
    ? suite.failedIds
    : suite.results.filter((r) => !r.passed).map((r) => r.id);
  return {
    check: 'tests-pass',
    passed: false,
    reason: 'tests-failed',
    detail: `external-action gating failed for ${failedIds.join(', ')}; retest: ${suite.retestPath}`,
  };
}

/**
 * Run both gating checks offline against the injected fixture seams. Results
 * are deterministic for identical inputs (no timestamps or SHAs in evidence).
 */
export async function runApartmentGatingChecks(
  options: ApartmentGatingOptions,
): Promise<ApartmentGatingSuiteResult> {
  const results: ApartmentGatingCheckResult[] = [];
  for (const id of APARTMENT_GATING_CHECK_IDS) {
    results.push(await runApartmentGatingCheck(id, options));
  }
  const failedIds = results.filter((r) => !r.passed).map((r) => r.id);
  return {
    passed: failedIds.length === 0,
    online: false,
    networkAttempts: results.reduce((sum, r) => sum + r.networkAttempts, 0),
    failedIds,
    retestPath: RETEST_PATH,
    results,
  };
}
