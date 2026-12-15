// Model Arena core (learning-ai-engineering tasks 4.1-4.3, DW-026/DW-025/
// DW-023/DW-022; EDU-10; AC-28/AC-20; ADR-013/021/022/026/033/041; design
// D5-D7): one pinned bounded task pack run identically per eligible model
// through an INJECTED runner seam — fake/counted calls only in this slice —
// with honest one-sample reporting and the no-spend fence (remaining free
// quota shown before any run; insufficient or unknown quota refuses before
// any call, unknown failing closed). No real provider call, publish or
// account action exists on this path: the runner is injected by the caller
// and tests use the counting fake below. Eligibility is the settled
// `models.eligible()` verdict under free-only (no override or bypass);
// redaction is the one shared ADR-033 redactor (no new redactor).
import { createHash } from 'node:crypto';
import { eligible } from '../models/index.ts';
import type { Candidate, EligibilityContext, Reason } from '../models/index.ts';
import { createRedactor } from '../log/index.ts';
import type { Redactor } from '../log/index.ts';

/** Standing label on every Arena report (design D6). */
export const ARENA_ONE_SAMPLE_LABEL = 'one sample on one task; not a benchmark' as const;

/** Fixed per-session caps (design D5): sequential only, no retry or loop. */
export const ARENA_MAX_MODELS_PER_SESSION = 4;
export const ARENA_MAX_RUNS_PER_SESSION = 8;

/** One host test over a model's workspace copy: the file must contain text. */
export interface ArenaTestSpec {
  id: string;
  path: string;
  /** Expected substring; absent ⇒ presence alone is judged. */
  contains?: string | undefined;
}

/** The pinned task pack: prompt, context bundle, tests, rubric, fixture. */
export interface ArenaTaskPack {
  id: string;
  version: string;
  prompt: string;
  contextBundle: string;
  rubricRef: string;
  /** Disposable workspace fixture copied fresh per model run. */
  workspaceFixture: Readonly<Record<string, string>>;
  tests: readonly ArenaTestSpec[];
}

/** The pack pinned by id/version/digest (design D5 step 1). */
export interface PinnedArenaPack {
  id: string;
  version: string;
  digest: string;
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function safeRelPath(v: unknown): string | null {
  if (typeof v !== 'string' || v.trim() === '') return null;
  const rel = v.replace(/\\/g, '/');
  if (rel.startsWith('/') || rel.includes('\0')) return null;
  if (rel.split('/').some((seg) => seg === '' || seg === '.' || seg === '..')) return null;
  return rel;
}

function validatePack(pack: ArenaTaskPack): string | null {
  if (!pack || typeof pack !== 'object') return 'task pack must be an object';
  if (typeof pack.id !== 'string' || pack.id.trim() === '') return 'task pack needs a non-empty id';
  if (typeof pack.version !== 'string' || pack.version.trim() === '') return 'task pack needs a non-empty version';
  if (typeof pack.prompt !== 'string' || pack.prompt.trim() === '') return 'task pack needs a non-empty prompt';
  if (typeof pack.contextBundle !== 'string') return 'task pack needs a context bundle string';
  if (typeof pack.rubricRef !== 'string' || pack.rubricRef.trim() === '') return 'task pack needs a rubric reference';
  if (!pack.workspaceFixture || typeof pack.workspaceFixture !== 'object' || Array.isArray(pack.workspaceFixture)) {
    return 'task pack needs a workspace fixture object';
  }
  for (const [path, content] of Object.entries(pack.workspaceFixture)) {
    if (safeRelPath(path) === null) return `workspace fixture path "${path}" is not a safe relative path`;
    if (typeof content !== 'string') return `workspace fixture file "${path}" must be text content`;
  }
  if (!Array.isArray(pack.tests) || pack.tests.length === 0) return 'task pack needs at least one test';
  const seen = new Set<string>();
  for (const t of pack.tests) {
    if (!t || typeof t.id !== 'string' || t.id.trim() === '') return 'each Arena test needs an id';
    if (seen.has(t.id)) return `duplicate Arena test id "${t.id}"`;
    seen.add(t.id);
    if (safeRelPath(t.path) === null) return `Arena test "${t.id}" needs a safe relative path`;
    if (t.contains !== undefined && typeof t.contains !== 'string') return `Arena test "${t.id}" contains must be text`;
  }
  return null;
}

/**
 * Pin a task pack by id/version/digest. The digest covers the whole pack
 * canonically (prompt, context, tests, rubric, fixture), so two candidates
 * provably received the identical bytes when their recorded digests match.
 * Throws on an invalid pack — callers that must not throw use `run()`, which
 * validates first and refuses with `invalid-pack`.
 */
export function pinArenaTaskPack(pack: ArenaTaskPack): PinnedArenaPack {
  const problem = validatePack(pack);
  if (problem) throw new Error(`invalid Arena task pack: ${problem}`);
  const body = canonical({
    id: pack.id,
    version: pack.version,
    prompt: pack.prompt,
    contextBundle: pack.contextBundle,
    rubricRef: pack.rubricRef,
    workspaceFixture: pack.workspaceFixture,
    tests: pack.tests,
  });
  return { id: pack.id, version: pack.version, digest: sha256Hex(body) };
}

/** Per-model workspace copy handed to the runner: writes stay inside it. */
export interface ArenaWorkspace {
  write(path: string, content: string): boolean;
  read(path: string): string | null;
  listFiles(): string[];
}

/** What the injected runner receives: the identical pack bytes per model. */
export interface ArenaRunnerInput {
  modelKey: string;
  provider: string;
  model: string;
  prompt: string;
  contextBundle: string;
  packDigest: string;
  /** This model's isolated workspace copy, seeded from the fixture. */
  workspace: ArenaWorkspace;
}

/** Runner output. Figures appear only where the seam exposes them. */
export interface ArenaRunnerOutput {
  text: string;
  latencyMs?: number | undefined;
  tokens?: { input?: number | undefined; output?: number | undefined } | undefined;
  reviewFindings?: readonly { origin: string; text: string }[] | undefined;
  /** Set when the output cannot be judged by the task tests. */
  inconclusiveReason?: string | undefined;
}

export type ArenaRunner = (input: ArenaRunnerInput) => Promise<ArenaRunnerOutput>;

/** Remaining-free-quota snapshot shown before any run (design D7). */
export interface ArenaQuotaSnapshot {
  remainingFreeQuota: number | null;
  estimatedCost: number | null;
  unit: string;
}

/** Injected quota source; `null` (or any null figure) is unknown = fail closed. */
export type ArenaQuotaProvider = () => ArenaQuotaSnapshot | null;

export type ArenaQuotaVerdict = 'allowed' | 'refused';
export type ArenaQuotaRefusalReason = 'quota-insufficient' | 'quota-unknown';

export interface ArenaQuotaPreview {
  verdict: ArenaQuotaVerdict;
  snapshot: ArenaQuotaSnapshot | null;
  reason?: ArenaQuotaRefusalReason | undefined;
  detail: string;
}

export type ArenaRunStatus = 'completed' | 'inconclusive' | 'unavailable';
export type ArenaTestStatus = 'passed' | 'failed' | 'inconclusive';

export interface ArenaTestResult {
  id: string;
  path: string;
  status: ArenaTestStatus;
  detail: string;
}

export interface ArenaReviewFinding {
  origin: string;
  text: string;
}

/** One model's run record under the one-sample report. */
export interface ArenaRunRecord {
  modelKey: string;
  provider: string;
  model: string;
  /** True when this run used an in-repo fake fixture, not a real provider. */
  fixture: boolean;
  status: ArenaRunStatus;
  reason?: string | undefined;
  promptDigest: string;
  contextDigest: string;
  packDigest: string;
  testResults: ArenaTestResult[];
  reviewFindings: ArenaReviewFinding[];
  latencyMs: number | 'not reported';
  tokens: { input: number | 'not reported'; output: number | 'not reported' };
  filesWritten: string[];
  /** Runner output after the shared redactor (ADR-033). */
  outputText: string;
  eligibility: { eligible: true; reasons: [] };
}

/** The honest one-sample report: per-model actuals, never a ranking. */
export interface ArenaReport {
  label: typeof ARENA_ONE_SAMPLE_LABEL;
  pinnedPack: PinnedArenaPack;
  runs: ArenaRunRecord[];
  samplesPerModel: 1;
  /** Always `null`: one sample declares no winner (design D6). */
  winner: null;
  /** True when quota exhaustion paused the AI step mid-session (AC-20). */
  pausedAtCheckpoint: boolean;
  /** Deterministic work stays available behind a quota pause (AC-20). */
  deterministicWorkAvailable: true;
  quotaShownBeforeRun: ArenaQuotaSnapshot;
}

export type ArenaRefusalReason =
  | 'invalid-pack'
  | 'invalid-input'
  | 'unknown-model'
  | 'ineligible-model'
  | 'fewer-than-two-eligible'
  | 'over-cap'
  | 'concurrent-run'
  | 'no-runner'
  | ArenaQuotaRefusalReason;

export type ArenaOutcome =
  | { status: 'ran'; report: ArenaReport }
  | { status: 'refused'; reason: ArenaRefusalReason; detail: string; reasons?: Reason[] };

export interface ArenaPreview {
  pinnedPack: PinnedArenaPack | null;
  candidates: Array<{ key: string; provider: string; model: string; eligible: boolean; reasons: Reason[] }>;
  quota: ArenaQuotaPreview;
  caps: { maxModelsPerSession: number; maxRunsPerSession: number; runsUsed: number };
}

export interface ModelArenaOptions {
  candidates: readonly Candidate[];
  eligibility: EligibilityContext;
  /** Injected runner seam. Absent ⇒ `run()` refuses honestly (no invented run). */
  runner?: ArenaRunner | undefined;
  /** Remaining-free-quota source. Absent ⇒ unknown ⇒ refuse (fail closed, D7). */
  quotaProvider?: ArenaQuotaProvider | undefined;
  /** Keys of in-repo fake-model fixtures; their runs are labelled `fixture`. */
  fixtureKeys?: readonly string[];
  /** Shared redactor seam; defaults to the one ADR-033 redactor. */
  redactor?: Redactor | undefined;
}

export interface ModelArena {
  preview(pack: ArenaTaskPack): ArenaPreview;
  previewQuota(): ArenaQuotaPreview;
  run(input: { pack: ArenaTaskPack; modelKeys: readonly string[] }): Promise<ArenaOutcome>;
}

function quotaVerdict(snapshot: ArenaQuotaSnapshot | null): ArenaQuotaPreview {
  if (snapshot === null || !Number.isFinite(snapshot.remainingFreeQuota) || !Number.isFinite(snapshot.estimatedCost)) {
    return {
      verdict: 'refused',
      snapshot: snapshot ?? null,
      reason: 'quota-unknown',
      detail: 'remaining free quota is unknown (no estimate); the run is refused before any call — unknown fails closed',
    };
  }
  if ((snapshot.remainingFreeQuota as number) < (snapshot.estimatedCost as number)) {
    return {
      verdict: 'refused',
      snapshot,
      reason: 'quota-insufficient',
      detail: `remaining free quota ${snapshot.remainingFreeQuota} ${snapshot.unit} is insufficient for the estimated cost ${snapshot.estimatedCost} ${snapshot.unit}; the run is refused before any call, no paid fallback`,
    };
  }
  return {
    verdict: 'allowed',
    snapshot,
    detail: `remaining free quota ${snapshot.remainingFreeQuota} ${snapshot.unit} covers the estimated cost ${snapshot.estimatedCost} ${snapshot.unit}`,
  };
}

function quotaExhaustedMessage(err: unknown): string | null {
  const text = err instanceof Error ? err.message : typeof err === 'string' ? err : String(err);
  return /quota/i.test(text) ? text : null;
}

function makeWorkspace(fixture: Readonly<Record<string, string>>): ArenaWorkspace & { files: Map<string, string> } {
  const files = new Map(Object.entries(fixture));
  return {
    files,
    write(path, content) {
      const rel = safeRelPath(path);
      if (rel === null || typeof content !== 'string') return false;
      files.set(rel, content);
      return true;
    },
    read(path) {
      const rel = safeRelPath(path);
      return rel === null ? null : files.get(rel) ?? null;
    },
    listFiles() {
      return [...files.keys()].sort();
    },
  };
}

function judgeTests(pack: ArenaTaskPack, workspace: { files: Map<string, string> }, inconclusive: boolean): ArenaTestResult[] {
  if (inconclusive) {
    return pack.tests.map((t) => ({
      id: t.id,
      path: t.path,
      status: 'inconclusive' as const,
      detail: 'output could not be judged by the task tests',
    }));
  }
  return pack.tests.map((t) => {
    const content = workspace.files.get(t.path);
    if (content === undefined) {
      return { id: t.id, path: t.path, status: 'failed' as const, detail: 'expected file was not written' };
    }
    if (t.contains !== undefined && !content.includes(t.contains)) {
      return { id: t.id, path: t.path, status: 'failed' as const, detail: 'file does not contain the expected text' };
    }
    return { id: t.id, path: t.path, status: 'passed' as const, detail: 'contains expected text' };
  });
}

/**
 * Create the Model Arena over injected catalogue candidates and an injected
 * runner. Free-only by construction: a `budget` spend policy is refused at
 * construction (`approvedUnknown` can never admit a model here), mirroring
 * the model-choice surface (D3). Caps and the quota fence are enforced
 * before any runner call; refusals always make zero calls.
 */
export function createModelArena(options: ModelArenaOptions): ModelArena {
  const ctx = options.eligibility;
  if (ctx?.policy?.spend !== 'free-only') {
    throw new Error(
      'model arena is free-only by construction: refusing a non-free-only spend policy (unknown price must fail closed, AC-40)',
    );
  }
  const byKey = new Map<string, Candidate>();
  for (const candidate of options.candidates) {
    const key = `${candidate.provider}/${candidate.model}`;
    if (byKey.has(key)) {
      throw new Error(`duplicate model-arena candidate "${key}"; refusing fail-closed`);
    }
    byKey.set(key, candidate);
  }
  const redactor = options.redactor ?? createRedactor();
  const fixtures = new Set(options.fixtureKeys ?? []);
  let runsUsed = 0;
  let inProgress = false;

  function quota() {
    return quotaVerdict(options.quotaProvider ? options.quotaProvider() : null);
  }

  function preview(pack: ArenaTaskPack): ArenaPreview {
    const pinned = validatePack(pack) === null ? pinArenaTaskPack(pack) : null;
    return {
      pinnedPack: pinned,
      candidates: options.candidates.map((c) => {
        const verdict = eligible(c, ctx);
        return {
          key: `${c.provider}/${c.model}`,
          provider: c.provider,
          model: c.model,
          eligible: verdict.eligible,
          reasons: [...verdict.reasons],
        };
      }),
      quota: quota(),
      caps: {
        maxModelsPerSession: ARENA_MAX_MODELS_PER_SESSION,
        maxRunsPerSession: ARENA_MAX_RUNS_PER_SESSION,
        runsUsed,
      },
    };
  }

  return {
    preview,
    previewQuota: quota,

    async run(input): Promise<ArenaOutcome> {
      const pack = input?.pack;
      const packProblem = validatePack(pack);
      if (packProblem) {
        return { status: 'refused', reason: 'invalid-pack', detail: `invalid Arena task pack: ${packProblem}; no call was made` };
      }
      const requested = input.modelKeys;
      if (!Array.isArray(requested) || requested.some((k) => typeof k !== 'string' || k.trim() === '')) {
        return { status: 'refused', reason: 'invalid-input', detail: 'Arena run needs a list of model keys; no call was made' };
      }
      const distinctKeys = [...new Set(requested)];
      const unknownKey = distinctKeys.find((k) => !byKey.has(k));
      if (unknownKey !== undefined) {
        return {
          status: 'refused',
          reason: 'unknown-model',
          detail: `no catalogue candidate "${unknownKey}" is listed for this Arena; no call was made`,
        };
      }
      // Eligibility gate: every requested key must pass `eligible()` under
      // free-only — re-checked at run time through the settled seam.
      for (const key of distinctKeys) {
        const candidate = byKey.get(key);
        if (!candidate) continue; // unreachable: unknown keys refused above
        const verdict = eligible(candidate, ctx);
        if (!verdict.eligible) {
          return {
            status: 'refused',
            reason: 'ineligible-model',
            detail: `${key} is not eligible under free-only policy: ${verdict.reasons.join(', ')}; forcing it is refused with no call and no override`,
            reasons: [...verdict.reasons],
          };
        }
      }
      if (distinctKeys.length < 2) {
        return {
          status: 'refused',
          reason: 'fewer-than-two-eligible',
          detail: `the Arena compares at least two distinct eligible models; ${distinctKeys.length} eligible model(s) requested — no paid fallback is attempted and no run starts`,
        };
      }
      if (distinctKeys.length > ARENA_MAX_MODELS_PER_SESSION) {
        return {
          status: 'refused',
          reason: 'over-cap',
          detail: `requested ${distinctKeys.length} models exceeds the fixed per-session cap of ${ARENA_MAX_MODELS_PER_SESSION} models; refused with zero calls`,
        };
      }
      if (runsUsed + distinctKeys.length > ARENA_MAX_RUNS_PER_SESSION) {
        return {
          status: 'refused',
          reason: 'over-cap',
          detail: `requested run would exceed the fixed per-session cap of ${ARENA_MAX_RUNS_PER_SESSION} runs (${runsUsed} already used); refused with zero calls`,
        };
      }
      if (inProgress) {
        return {
          status: 'refused',
          reason: 'concurrent-run',
          detail: 'an Arena run is already in progress; calls are sequential only — the concurrent request is refused naming the cap, with zero extra calls',
        };
      }
      // Quota fence (D7): shown and checked before any call; unknown fails closed.
      const quotaPreview = quota();
      if (quotaPreview.verdict === 'refused') {
        return { status: 'refused', reason: quotaPreview.reason ?? 'quota-unknown', detail: quotaPreview.detail };
      }
      if (!options.runner) {
        return {
          status: 'refused',
          reason: 'no-runner',
          detail: 'no model runner seam is configured; the Arena refuses honestly instead of inventing a run',
        };
      }

      const pinned = pinArenaTaskPack(pack);
      const promptDigest = sha256Hex(pack.prompt);
      const contextDigest = sha256Hex(pack.contextBundle);
      const fixtureKeys = Object.keys(pack.workspaceFixture).sort();
      const records: ArenaRunRecord[] = [];
      let paused = false;
      inProgress = true;
      try {
        for (const key of distinctKeys) {
          if (paused) {
            const candidate = byKey.get(key);
            records.push({
              modelKey: key,
              provider: candidate?.provider ?? '',
              model: candidate?.model ?? '',
              fixture: fixtures.has(key),
              status: 'unavailable',
              reason: 'not run: quota exhaustion paused the AI step at its checkpoint (AC-20)',
              promptDigest,
              contextDigest,
              packDigest: pinned.digest,
              testResults: pack.tests.map((t) => ({ id: t.id, path: t.path, status: 'inconclusive' as const, detail: 'not run: the AI step is paused' })),
              reviewFindings: [],
              latencyMs: 'not reported',
              tokens: { input: 'not reported', output: 'not reported' },
              filesWritten: [],
              outputText: '',
              eligibility: { eligible: true, reasons: [] },
            });
            continue;
          }
          const candidate = byKey.get(key);
          if (!candidate) continue; // unreachable
          const workspace = makeWorkspace(pack.workspaceFixture);
          runsUsed += 1;
          let output: ArenaRunnerOutput;
          try {
            output = await options.runner({
              modelKey: key,
              provider: candidate.provider,
              model: candidate.model,
              prompt: pack.prompt,
              contextBundle: pack.contextBundle,
              packDigest: pinned.digest,
              workspace,
            });
          } catch (err) {
            const quotaMsg = quotaExhaustedMessage(err);
            const raw = err instanceof Error ? err.message : String(err);
            if (quotaMsg) paused = true;
            const redactedReason = redactor.redact(quotaMsg ?? raw);
            records.push({
              modelKey: key,
              provider: candidate.provider,
              model: candidate.model,
              fixture: fixtures.has(key),
              status: 'unavailable',
              reason: redactor.redact(
                quotaMsg
                  ? `unavailable: quota exhausted (${redactedReason}); the AI step is paused at its checkpoint, deterministic work continues, no paid fallback attempted`
                  : `unavailable: runner error (${redactedReason})`,
              ),
              promptDigest,
              contextDigest,
              packDigest: pinned.digest,
              testResults: pack.tests.map((t) => ({ id: t.id, path: t.path, status: 'inconclusive' as const, detail: 'run unavailable' })),
              reviewFindings: [],
              latencyMs: 'not reported',
              tokens: { input: 'not reported', output: 'not reported' },
              filesWritten: workspace.listFiles().filter((f) => !fixtureKeys.includes(f)).sort(),
              outputText: '',
              eligibility: { eligible: true, reasons: [] },
            });
            continue;
          }
          const inconclusive = typeof output.inconclusiveReason === 'string' && output.inconclusiveReason.trim() !== '';
          const writtenNow = workspace.listFiles().filter((f) => !fixtureKeys.includes(f)).sort();
          // A file the fixture already had but the runner rewrote counts too.
          const rewritten = fixtureKeys.filter((f) => {
            const before = (pack.workspaceFixture as Record<string, string>)[f];
            return workspace.read(f) !== before;
          });
          records.push({
            modelKey: key,
            provider: candidate.provider,
            model: candidate.model,
            fixture: fixtures.has(key),
            status: inconclusive ? 'inconclusive' : 'completed',
            reason: inconclusive ? redactor.redact(output.inconclusiveReason as string) : undefined,
            promptDigest,
            contextDigest,
            packDigest: pinned.digest,
            testResults: judgeTests(pack, workspace, inconclusive),
            reviewFindings: (output.reviewFindings ?? []).map((f) => ({
              origin: String(f.origin),
              text: redactor.redact(String(f.text)),
            })),
            latencyMs: typeof output.latencyMs === 'number' && Number.isFinite(output.latencyMs) ? output.latencyMs : 'not reported',
            tokens: {
              input: typeof output.tokens?.input === 'number' ? output.tokens.input : 'not reported',
              output: typeof output.tokens?.output === 'number' ? output.tokens.output : 'not reported',
            },
            filesWritten: [...new Set([...writtenNow, ...rewritten])].sort(),
            outputText: redactor.redact(String(output.text ?? '')),
            eligibility: { eligible: true, reasons: [] },
          });
        }
      } finally {
        inProgress = false;
      }

      return {
        status: 'ran',
        report: {
          label: ARENA_ONE_SAMPLE_LABEL,
          pinnedPack: pinned,
          runs: records,
          samplesPerModel: 1,
          winner: null,
          pausedAtCheckpoint: paused,
          deterministicWorkAvailable: true,
          quotaShownBeforeRun: quotaPreview.snapshot as ArenaQuotaSnapshot,
        },
      };
    },
  };
}

/**
 * Plain presentation of an Arena report: the standing one-sample label,
 * per-model test results, origin-labelled findings, and figures only where
 * exposed (`not reported` otherwise). Declares no winner and ranks nothing.
 */
export function presentArenaReport(report: ArenaReport): string[] {
  const lines: string[] = [
    `Model Arena — ${report.label}.`,
    `Pinned pack ${report.pinnedPack.id}@${report.pinnedPack.version} digest ${report.pinnedPack.digest}; ${report.samplesPerModel} sample per model; no ranking, no winner.`,
    `Quota shown before the run: ${report.quotaShownBeforeRun.remainingFreeQuota} ${report.quotaShownBeforeRun.unit} remaining (estimated cost ${report.quotaShownBeforeRun.estimatedCost}).`,
  ];
  if (report.pausedAtCheckpoint) {
    lines.push('AI step paused at its checkpoint (quota exhaustion); deterministic work remains available; no paid fallback attempted.');
  }
  for (const run of report.runs) {
    const fixture = run.fixture ? ' (fake fixture)' : '';
    const statusText = run.status === 'completed' ? 'completed' : run.status === 'inconclusive' ? `inconclusive: ${run.reason ?? 'could not be judged'}` : `unavailable: ${run.reason ?? 'not run'}`;
    lines.push(`- ${run.modelKey}${fixture} — ${statusText}; eligibility eligible (free-only); prompt ${run.promptDigest.slice(0, 12)}…, context ${run.contextDigest.slice(0, 12)}…`);
    for (const t of run.testResults) {
      lines.push(`  - test ${t.id} (${t.path}): ${t.status} — ${t.detail}`);
    }
    for (const f of run.reviewFindings) {
      lines.push(`  - review [origin: ${f.origin}]: ${f.text}`);
    }
    lines.push(`  - latency ${run.latencyMs === 'not reported' ? 'not reported' : `${run.latencyMs} ms`}; tokens in ${run.tokens.input}, out ${run.tokens.output} (not reported where the seam exposes nothing)`);
    if (run.filesWritten.length > 0) lines.push(`  - files written in its workspace copy: ${run.filesWritten.join(', ')}`);
  }
  lines.push('One sample is never a benchmark: repeated runs would be separate labelled samples, never aggregated statistics.');
  return lines;
}

// --- Counting fake for tests (the settled no-real-provider path) ---

export interface CountingArenaRunner {
  run: ArenaRunner;
  calls: Array<{
    modelKey: string;
    provider: string;
    model: string;
    prompt: string;
    contextBundle: string;
    packDigest: string;
    filesAtEntry: string[];
  }>;
}

/**
 * The counting Arena runner tests use in place of a real provider: every
 * invocation is recorded (with the workspace contents at entry, proving
 * isolation) so refusal and identical-run scenarios can prove their claims.
 */
export function createCountingArenaRunner(
  impl: (input: ArenaRunnerInput) => Promise<ArenaRunnerOutput>,
): CountingArenaRunner {
  const calls: CountingArenaRunner['calls'] = [];
  const run: ArenaRunner = async (input) => {
    calls.push({
      modelKey: input.modelKey,
      provider: input.provider,
      model: input.model,
      prompt: input.prompt,
      contextBundle: input.contextBundle,
      packDigest: input.packDigest,
      filesAtEntry: input.workspace.listFiles(),
    });
    return impl(input);
  };
  return { run, calls };
}
