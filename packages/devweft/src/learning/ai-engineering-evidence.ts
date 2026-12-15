// AI-engineering evidence wiring + OA-33 inheritance check
// (learning-ai-engineering tasks 5.1/5.3, DW-026/DW-025/DW-022/DW-021;
// EDU-09/EDU-10; AC-28/AC-40; ADR-026/041; design D6/D7): exercise and Arena
// evidence flow into the EvidenceStore and the R-P06 assessment view as
// simulated/fixture evidence with learner/AI/tool attribution — the 5.1 half
// of the section-5 wiring, composed over the lab-evidence precedent
// (`lab-evidence.ts`) without extending any settled seam.
//
// Composition over settled seams, extending none of them:
// - `claim-review.ts`: claim verifications (verdicts over recorded evidence,
//   never claim text) and AI-code reviews (verified only on host check
//   outcomes) read here — never restated.
// - `model-arena.ts`: the settled Arena report (per-run `fixture` flag, the
//   standing one-sample label, `winner: null`) is copied verbatim; no run is
//   invented or re-judged here.
// - the EvidenceStore (`evidence/evidence.ts`, ADR-026): wired artefacts are
//   ordinary content-hashed evidence rows; the assessment cap rule
//   (`assessment.ts`) is untouched — this wiring only supplies evidence
//   hashes, and the assessment seam enforces its own caps.
// - contribution attribution (`attribution.ts`, R-P06): learner / AI / tool
//   parts are attributed from provenance records only; unknown provenance
//   stays `unattributed`, never guessed as learner work.
// - OA-33 runtime admission (`runtime-admission.ts`, R-N19): the exercise-pack
//   inheritance check reuses `admitOa33Runtime` / `classifyPlaygroundRuntimeReference`
//   — one OA-33 grouping, no drift. Group B is detect-only (never installed,
//   bundled or fetched), Group D is refused by name before any probe, and
//   Group A is admitted only behind the R-N19 licence gate.
//
// Honest labels come from provenance, never from guessing: claim/review
// evidence carries the standing simulated-exercise origin label; an Arena
// entry carries `fake fixture` exactly when its run record's `fixture` flag
// is true, so fixture/simulated evidence can never read as real provider
// evidence. Viewing an exercise record (the `view*` derivation) records no
// progress evidence: it is pure over the settled records. Recording is
// evidence-backed only — a claim verification with no recorded evidence hash
// records nothing and names the missing link.
//
// The EvidenceStore is task-scoped (`record(taskId, attempt, …)`), so wired
// evidence records under a reserved task id derived from the exercise/review
// id or Arena session id (the `lab-evidence` precedent); the caller (serve)
// owns the task row. Outcomes of the recording port are values, never throws.
import { createHash } from 'node:crypto';
import type { EvidenceStore } from '../evidence/index.ts';
import type { Store } from '../store/index.ts';
import { attributeArtefact } from './attribution.ts';
import type { ArtefactAttribution, ProvenancePart } from './attribution.ts';
import { createLearningAssessments } from './assessment.ts';
import type { RubricLevel } from './assessment.ts';
import type { ClaimVerification, ClaimReviewExercises, AiCodeReview } from './claim-review.ts';
import type { ArenaReport } from './model-arena.ts';
import { ARENA_ONE_SAMPLE_LABEL } from './model-arena.ts';
import { classifyPlaygroundRuntimeReference } from './playground-runtime.ts';
import { admitOa33Runtime, OA33_GROUP_D_RUNTIMES } from './runtime-admission.ts';
import type { Oa33RuntimeDeps, Oa33RuntimeOutcome } from './runtime-admission.ts';

/** Standing origin label carried by every wired AI-engineering entry. */
export const AI_ENGINEERING_EVIDENCE_ORIGIN_LABEL = 'simulated exercise evidence' as const;

/** Per-run label for Arena runs over an in-repo fake fixture (provenance only). */
export const AI_ENGINEERING_FIXTURE_LABEL = 'fake fixture' as const;

/** Prefix of the reserved EvidenceStore task id wired rows record under. */
export const AI_ENGINEERING_EVIDENCE_TASK_ID_PREFIX = 'ai-engineering-evidence:' as const;

/** Why an AI-engineering evidence operation refused — closed set, stable for callers. */
export type AiEngineeringEvidenceRefusalReason =
  | 'invalid-input'
  | 'evidence-required'
  | 'duplicate-evidence'
  | 'evidence-refused'
  | 'assessment-refused';

/** Outcome of an AI-engineering evidence operation: a value, or an honest refusal. */
export type AiEngineeringEvidenceOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: AiEngineeringEvidenceRefusalReason; detail: string };

/** Which exercise part one recorded entry evidences. */
export type AiEngineeringEvidencePart = 'claim' | 'code-review' | 'arena-run';

/** One wired evidence entry: what it evidences, its provenance label, its hash. */
export interface AiEngineeringEvidenceEntry {
  part: AiEngineeringEvidencePart;
  /** Provenance label the entry's text carries (recorded labels, verbatim). */
  provenanceLabel: string;
  /** The EvidenceStore content hash of the recorded artefact. */
  sha256: string;
  /** The recorded artefact text (the exact bytes hashed and stored). */
  text: string;
}

/** The assessment record this wiring links the evidence hashes into. */
export interface AiEngineeringEvidenceAssessmentInput {
  assessmentId: string;
  competencyId: string;
  criterionId: string;
  level: RubricLevel;
  explainBackRef?: string | null;
  learnerAuthoredChange?: boolean;
  /** Judged product-check status; `failed` caps at not-evidenced (settled seam). */
  productCheckStatus?: 'passed' | 'failed' | 'unsupported' | null;
  gapReason?: string | null;
}

/** The result of wiring one exercise verdict / Arena report into both stores. */
export interface WiredAiEngineeringEvidence {
  /** The exercise/review/session id the evidence was wired under. */
  subjectId: string;
  /** Standing origin label: simulated exercise evidence. */
  originLabel: typeof AI_ENGINEERING_EVIDENCE_ORIGIN_LABEL;
  /** Every recorded entry, in evidence order. */
  entries: AiEngineeringEvidenceEntry[];
  /** The EvidenceStore hash of every entry, in the same order. */
  evidenceHashes: string[];
  /** The R-P06 assessment id the hashes were linked into. */
  assessmentId: string;
  /** R-P06 attribution: learner / AI / tool kept disjoint (provenance only). */
  attributions: ArtefactAttribution[];
  /** Text alternative naming the origin and the no-real-provider rule. */
  textAlternative: string;
}

/** The pure view of one exercise's wired/unwired evidence (viewing advances nothing). */
export interface AiEngineeringEvidenceView {
  subjectId: string;
  originLabel: typeof AI_ENGINEERING_EVIDENCE_ORIGIN_LABEL;
  /** True exactly when the settled record rests on recorded evidence. */
  ready: boolean;
  /** What would be recorded, named in words (never hashes of unwritten rows). */
  wouldRecord: string[];
  /** Named evidence still missing; empty exactly when `ready`. */
  missingEvidence: string[];
  textAlternative: string;
}

export interface RecordClaimEvidenceInput {
  verification: ClaimVerification;
  /** The recorded evidence hash the verdict rests on (verification already gated it). */
  evidenceHash: string;
  assessment: AiEngineeringEvidenceAssessmentInput;
  /** Provenance parts for attribution (R-P06). Defaults to the verdict itself. */
  parts?: readonly ProvenancePart[] | undefined;
}

export interface RecordCodeReviewEvidenceInput {
  review: AiCodeReview;
  assessment: AiEngineeringEvidenceAssessmentInput;
  /** Provenance parts overriding the review's own attribution parts. */
  parts?: readonly ProvenancePart[] | undefined;
}

export interface RecordArenaEvidenceInput {
  sessionId: string;
  report: ArenaReport;
  assessment: AiEngineeringEvidenceAssessmentInput;
  /** Provenance parts for the run artefact (R-P06). */
  parts?: readonly ProvenancePart[] | undefined;
}

export interface AiEngineeringEvidenceOptions {
  /** Settled EvidenceStore port (ADR-026); artefacts record through it. */
  evidence: EvidenceStore;
  /** Open store (ADR-017) the R-P06 assessment record is stored in. */
  store: Store;
  /**
   * Settled claim-review port, read for attribution context only. The wiring
   * derives its entries from the settled records handed in, over the ports'
   * own shapes — it never re-verifies a claim or re-runs a host check.
   */
  claimReviews?: ClaimReviewExercises | null;
  /** Evidence attempt number for wired rows; default 0 (lab precedent). */
  evidenceAttempt?: number;
}

/** The AI-engineering evidence port the learning runtime consumes. Outcomes are values. */
export interface AiEngineeringEvidence {
  /**
   * Pure derivation over a settled claim verification: what wired evidence
   * exists/would be recorded, labelled, with missing evidence named.
   * Writes nothing — no EvidenceStore row, no assessment, no progress.
   */
  viewClaimEvidence(verification: ClaimVerification): AiEngineeringEvidenceOutcome<AiEngineeringEvidenceView>;
  /** Record one claim verification's evidence and link it into an R-P06
   *  assessment record. A verification with no recorded evidence hash
   *  refuses naming the missing link and records nothing. */
  recordClaimEvidence(input: RecordClaimEvidenceInput): AiEngineeringEvidenceOutcome<WiredAiEngineeringEvidence>;
  /** Record one AI-code review's evidence (verified only where host checks
   *  passed; an unverified review stays named unverified in evidence) and
   *  link it into an assessment record, carrying the review's own
   *  product-check verdict into the settled cap rule. */
  recordCodeReviewEvidence(input: RecordCodeReviewEvidenceInput): AiEngineeringEvidenceOutcome<WiredAiEngineeringEvidence>;
  /** Record one Arena report's per-run entries (the standing one-sample
   *  label copied verbatim; `fake fixture` exactly where the run record's
   *  fixture flag is true) and link them into an assessment record. */
  recordArenaEvidence(input: RecordArenaEvidenceInput): AiEngineeringEvidenceOutcome<WiredAiEngineeringEvidence>;
}

const DETAIL_MAX = 2000;
const HASH_RE = /^[0-9a-f]{64}$/;

function ok<T>(value: T): AiEngineeringEvidenceOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: AiEngineeringEvidenceRefusalReason, detail: string): AiEngineeringEvidenceOutcome<T> {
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

/** The no-real-provider sentence every wired entry and view carries verbatim. */
const NEVER_REAL = 'this is simulated exercise evidence from the in-repo exercise, never real provider evidence';

function claimText(verification: ClaimVerification): string {
  return [
    `AI-engineering claim exercise evidence — ${verification.exerciseId}`,
    `origin: ${AI_ENGINEERING_EVIDENCE_ORIGIN_LABEL}`,
    `claim: ${verification.claim.claimText}`,
    `check: ${verification.check.check} recorded ${verification.check.status}${verification.check.reason ? ` (${verification.check.reason})` : ''}`,
    `verdict: ${verification.verdict} — ${verification.detail}`,
    `evidence: ${verification.refutedByEvidence ?? 'none linked'}`,
    NEVER_REAL,
  ].join('\n');
}

function reviewProductStatus(review: AiCodeReview): 'passed' | 'failed' | 'unsupported' | null {
  if (review.checks.length === 0) return null;
  return review.checks.every((c) => c.status === 'passed') ? 'passed' : 'failed';
}

function reviewText(review: AiCodeReview): string {
  const checks = review.checks.length > 0
    ? review.checks.map((c) => `${c.check} ${c.status}${c.reason ? ` (${c.reason})` : ''}`).join('; ')
    : 'no host check outcome recorded';
  return [
    `AI-engineering code review evidence — ${review.reviewId}`,
    `origin: ${AI_ENGINEERING_EVIDENCE_ORIGIN_LABEL}`,
    `status: ${review.verified ? 'verified — host checks passed' : 'unverified'}`,
    `checks: ${checks}`,
    `detail: ${review.detail}`,
    'the confident summary verifies nothing; only recorded host check results verify',
    NEVER_REAL,
  ].join('\n');
}

function arenaRunText(sessionId: string, report: ArenaReport, run: ArenaReport['runs'][number]): string {
  const tests = run.testResults.map((t) => `${t.id} ${t.status}`).join(', ') || 'no tests judged';
  return [
    `Model Arena run evidence — session ${sessionId} — ${run.modelKey}`,
    `origin: ${AI_ENGINEERING_EVIDENCE_ORIGIN_LABEL}${run.fixture ? ` (${AI_ENGINEERING_FIXTURE_LABEL})` : ''}`,
    `report label: ${ARENA_ONE_SAMPLE_LABEL}`,
    `pack: ${report.pinnedPack.id}@${report.pinnedPack.version} digest ${report.pinnedPack.digest}`,
    `status: ${run.status}${run.reason ? ` — ${run.reason}` : ''}`,
    `tests: ${tests}`,
    run.fixture
      ? 'this run used an in-repo fake fixture, not a real provider; it never reads as real provider evidence'
      : NEVER_REAL,
  ].join('\n');
}

/**
 * Attribute one artefact from provenance parts through the settled R-P06
 * attribution (`attribution.ts`): learner / AI / tool kept apart, unknown
 * provenance `unattributed` — never guessed as learner work.
 */
export function aiEngineeringAttributions(
  artefactId: string,
  parts: readonly ProvenancePart[],
): ArtefactAttribution[] {
  return [attributeArtefact(artefactId, parts)];
}

/** Create the AI-engineering evidence port over the settled seams. */
export function createAiEngineeringEvidence(options: AiEngineeringEvidenceOptions): AiEngineeringEvidence {
  if (!options?.evidence || !options?.store) {
    throw new Error('createAiEngineeringEvidence: evidence and store are required');
  }
  const evidence = options.evidence;
  const store = options.store;
  const assessments = createLearningAssessments(store, { evidence });
  const evidenceAttempt = options.evidenceAttempt ?? 0;

  function taskIdFor(subjectId: string): string {
    return `${AI_ENGINEERING_EVIDENCE_TASK_ID_PREFIX}${subjectId}`;
  }

  function partsFor(subjectId: string, parts: readonly ProvenancePart[] | undefined): ProvenancePart[] {
    if (parts && parts.length > 0) return [...parts];
    return [{ source: `settled exercise record ${subjectId}`, tool: 'ai-engineering-exercise' }];
  }

  /** Record entries into the EvidenceStore and link them into one assessment. */
  function wire(
    subjectId: string,
    part: AiEngineeringEvidencePart,
    texts: readonly string[],
    assessment: AiEngineeringEvidenceAssessmentInput,
    parts: readonly ProvenancePart[],
    engine: string,
  ): AiEngineeringEvidenceOutcome<WiredAiEngineeringEvidence> {
    if (!assessment || typeof assessment !== 'object') {
      return refused('invalid-input', 'wiring needs an assessment input');
    }
    for (const field of ['assessmentId', 'competencyId', 'criterionId'] as const) {
      if (!nonEmpty(assessment[field])) return refused('invalid-input', `wiring needs a non-empty ${field}`);
    }
    if (texts.length === 0) {
      return refused('evidence-required', 'the exercise record evidences no entries; nothing is recorded');
    }
    // Duplicate wiring refuses BEFORE any write (lab precedent): the same
    // text set already recorded under this subject task is wired evidence,
    // and wiring it again would mint a second assessment over the same proof.
    const prepared = texts.map((text) => truncate(text));
    const plannedHashes = prepared.map(
      (text) => createHash('sha256').update(text, 'utf8').digest('hex'),
    );
    const already = store
      .listEvidenceForAttempt(taskIdFor(subjectId), evidenceAttempt)
      .map((row) => row.sha256);
    if (plannedHashes.every((hash) => already.includes(hash))) {
      return refused(
        'duplicate-evidence',
        `AI-engineering evidence for "${subjectId}" is already wired (${plannedHashes.join(', ')}); refusing to wire it again`,
      );
    }

    const recorded: AiEngineeringEvidenceEntry[] = [];
    try {
      for (const text of prepared) {
        const row = evidence.record({
          taskId: taskIdFor(subjectId),
          attempt: evidenceAttempt,
          kind: 'log',
          content: Buffer.from(text, 'utf8'),
          engine,
        });
        recorded.push({
          part,
          provenanceLabel: AI_ENGINEERING_EVIDENCE_ORIGIN_LABEL,
          sha256: row.sha256,
          text,
        });
      }
    } catch (err) {
      return refused('evidence-refused', `recording AI-engineering evidence failed: ${errText(err)}; no assessment is linked`);
    }

    const hashes = recorded.map((r) => r.sha256);
    const assessed = assessments.record({
      assessmentId: assessment.assessmentId,
      competencyId: assessment.competencyId,
      criterionId: assessment.criterionId,
      level: assessment.level,
      evidenceHashes: hashes,
      explainBackRef: assessment.explainBackRef ?? null,
      learnerAuthoredChange: assessment.learnerAuthoredChange ?? false,
      productCheckStatus: assessment.productCheckStatus ?? null,
      gapReason: assessment.gapReason ?? null,
    });
    if (assessed.status !== 'ok') {
      return refused(
        'assessment-refused',
        `evidence recorded (${hashes.join(', ')}) but the assessment link refused (${assessed.reason}: ${assessed.detail}); the R-P06 cap rule stands — fix the assessment input and retry with a new assessment id`,
      );
    }

    const attributions = aiEngineeringAttributions(subjectId, parts);
    return ok(Object.freeze({
      subjectId,
      originLabel: AI_ENGINEERING_EVIDENCE_ORIGIN_LABEL,
      entries: Object.freeze(recorded) as AiEngineeringEvidenceEntry[],
      evidenceHashes: Object.freeze(hashes) as string[],
      assessmentId: assessment.assessmentId,
      attributions: Object.freeze(attributions) as ArtefactAttribution[],
      textAlternative:
        `AI-engineering evidence wired for ${subjectId}: origin ${AI_ENGINEERING_EVIDENCE_ORIGIN_LABEL} with learner/AI/tool attribution kept separate; ` +
        'every entry is simulated exercise evidence and fixture runs are labelled fake fixture — fixture evidence never reads as real provider evidence',
    }) as WiredAiEngineeringEvidence);
  }

  function viewOf(subjectId: string, ready: boolean, missing: string[], wouldRecord: string[]): AiEngineeringEvidenceView {
    return Object.freeze({
      subjectId,
      originLabel: AI_ENGINEERING_EVIDENCE_ORIGIN_LABEL,
      ready,
      wouldRecord: Object.freeze([...wouldRecord]) as string[],
      missingEvidence: Object.freeze([...missing]) as string[],
      textAlternative:
        `AI-engineering evidence for ${subjectId}: origin ${AI_ENGINEERING_EVIDENCE_ORIGIN_LABEL}; ` +
        (ready
          ? 'settled exercise evidence is listed as simulated; viewing advances nothing; fixture evidence never reads as real provider evidence'
          : `not yet backed by recorded evidence — missing evidence: ${missing.join(', ') || 'recorded evidence'}; viewing advances nothing`),
    });
  }

  function claimLinkOk(verification: ClaimVerification, evidenceHash: string): boolean {
    return HASH_RE.test(evidenceHash) && verification.refutedByEvidence === evidenceHash;
  }

  function viewClaimEvidence(verification: ClaimVerification): AiEngineeringEvidenceOutcome<AiEngineeringEvidenceView> {
    if (!verification || typeof verification !== 'object' || !nonEmpty(verification.exerciseId)) {
      return refused('invalid-input', 'viewClaimEvidence needs a settled claim verification');
    }
    const linked = nonEmpty(verification.refutedByEvidence) && HASH_RE.test(verification.refutedByEvidence);
    const text = claimText(verification);
    return ok(viewOf(
      verification.exerciseId,
      linked,
      linked ? [] : ['linked recorded evidence hash'],
      [`claim: ${text.split('\n')[0]}`],
    ));
  }

  function recordClaimEvidence(input: RecordClaimEvidenceInput): AiEngineeringEvidenceOutcome<WiredAiEngineeringEvidence> {
    if (!input || typeof input !== 'object' || !input.verification || !nonEmpty(input.verification.exerciseId)) {
      return refused('invalid-input', 'recordClaimEvidence needs a settled claim verification');
    }
    const verification = input.verification;
    const evidenceHash = typeof input.evidenceHash === 'string' ? input.evidenceHash : '';
    if (!claimLinkOk(verification, evidenceHash)) {
      return refused(
        'evidence-required',
        `claim verification "${verification.exerciseId}" has no linked recorded evidence hash, so no exercise evidence is recorded; missing evidence: linked recorded evidence hash`,
      );
    }
    const productCheckStatus = verification.check.status === 'failed' ? 'failed' : null;
    return wire(
      verification.exerciseId,
      'claim',
      [claimText(verification)],
      { ...(input.assessment ?? ({} as AiEngineeringEvidenceAssessmentInput)), productCheckStatus: input.assessment?.productCheckStatus ?? productCheckStatus },
      partsFor(verification.exerciseId, input.parts),
      'ai-engineering-evidence',
    );
  }

  function recordCodeReviewEvidence(input: RecordCodeReviewEvidenceInput): AiEngineeringEvidenceOutcome<WiredAiEngineeringEvidence> {
    if (!input || typeof input !== 'object' || !input.review || !nonEmpty(input.review.reviewId)) {
      return refused('invalid-input', 'recordCodeReviewEvidence needs a settled AI-code review');
    }
    const review = input.review;
    const productCheckStatus = reviewProductStatus(review);
    const parts = input.parts && input.parts.length > 0
      ? [...input.parts]
      : review.attribution
        ? [
            ...review.attribution.learner.map((p) => ({ source: p.source, actor: p.actor ?? undefined })),
            ...review.attribution.aiGenerated.map((p) => ({ source: p.source, modelId: p.modelId ?? undefined })),
            ...review.attribution.toolResult.map((p) => ({ source: p.source, tool: p.tool ?? p.engine ?? undefined })),
            ...review.attribution.unattributed.map((p) => ({ source: p.source })),
          ]
        : partsFor(review.reviewId, input.parts);
    return wire(
      review.reviewId,
      'code-review',
      [reviewText(review)],
      { ...(input.assessment ?? ({} as AiEngineeringEvidenceAssessmentInput)), productCheckStatus: input.assessment?.productCheckStatus ?? productCheckStatus },
      parts,
      'ai-engineering-evidence',
    );
  }

  function recordArenaEvidence(input: RecordArenaEvidenceInput): AiEngineeringEvidenceOutcome<WiredAiEngineeringEvidence> {
    if (!input || typeof input !== 'object' || !nonEmpty(input.sessionId)) {
      return refused('invalid-input', 'recordArenaEvidence needs a session id');
    }
    if (!input.report || typeof input.report !== 'object' || !Array.isArray(input.report.runs) || input.report.runs.length === 0) {
      return refused('evidence-required', 'recordArenaEvidence needs a settled Arena report with at least one run; nothing is recorded');
    }
    const texts = input.report.runs.map((run) => arenaRunText(input.sessionId, input.report, run));
    return wire(
      input.sessionId,
      'arena-run',
      texts,
      input.assessment,
      partsFor(input.sessionId, input.parts),
      'ai-engineering-arena',
    );
  }

  return { viewClaimEvidence, recordClaimEvidence, recordCodeReviewEvidence, recordArenaEvidence };
}

// --- OA-33 inheritance check for exercise packs (task 5.3) ------------------

/** One exercise pack's runtime references, as the inheritance check reads them. */
export interface AiEngineeringExercisePackInput {
  packId: string;
  /** Runtime names the pack references (OA-33 names, e.g. `sandpack`). */
  runtimeReferences: readonly string[];
  /** Whether a selected profile needs a Group A pack (gate admission input). */
  profileNeedsRuntime?: boolean | undefined;
}

/** Outcome of the exercise-pack OA-33 inheritance check. */
export type AiEngineeringPackCheckOutcome =
  | { status: 'ok'; packId: string; decisions: Oa33RuntimeOutcome[] }
  | { status: 'refused'; reason: string; group: 'A' | 'B' | 'C' | 'D' | 'unknown'; runtime: string | null; detail: string };

/**
 * Check one exercise pack against OA-33 before any of its content runs
 * (task 5.3): Group D references are refused by name before any probe, gate
 * or fetch (nothing is sent); Group B references are detect-only (DevWeft
 * installs/bundles/fetches nothing); Group A packs are admitted only behind
 * the R-N19 licence gate when a profile needs them. Classification and
 * admission ride the settled `admitOa33Runtime` seam — one OA-33 grouping,
 * no drift. Evaluation order is deliberate: Group D first across the whole
 * pack, so a mixed pack refuses before anything is probed.
 */
export async function checkAiEngineeringExercisePack(
  pack: AiEngineeringExercisePackInput,
  deps: Oa33RuntimeDeps = {},
): Promise<AiEngineeringPackCheckOutcome> {
  if (!pack || typeof pack !== 'object' || !nonEmpty(pack.packId) || !Array.isArray(pack.runtimeReferences)) {
    return {
      status: 'refused',
      reason: 'invalid-pack',
      group: 'unknown',
      runtime: null,
      detail: 'exercise-pack OA-33 check needs a packId and a runtimeReferences list; refusing fail-closed',
    };
  }
  const references = pack.runtimeReferences.filter((r) => typeof r === 'string' && r.trim() !== '');

  // First pass — pure classification only (no seam runs): a pack mentioning
  // a Group D hosted service is refused by name before any probe, gate or
  // fetch for any reference, so nothing is fetched, probed or sent.
  for (const reference of references) {
    const classified = classifyPlaygroundRuntimeReference(reference);
    if (classified.group === 'D') {
      return {
        status: 'refused',
        reason: 'refused-group-d',
        group: 'D',
        runtime: classified.runtime !== '' ? classified.runtime : reference,
        detail:
          `exercise pack "${pack.packId}" references runtime "${reference}" (OA-33 Group D hosted service: ` +
          `${OA33_GROUP_D_RUNTIMES.join(', ')}); refused by name — nothing is sent to any third party, ` +
          'and no learner code or data leaves the machine',
      };
    }
  }

  const decisions: Oa33RuntimeOutcome[] = [];
  for (const reference of references) {
    const decision = await admitOa33Runtime(
      { labId: pack.packId, runtime: reference, profileNeedsRuntime: pack.profileNeedsRuntime === true },
      deps,
    );
    if (decision.status === 'refused') {
      return {
        status: 'refused',
        reason: decision.reason,
        group: decision.group,
        runtime: decision.runtime,
        detail: `exercise pack "${pack.packId}" is refused: ${decision.detail}`,
      };
    }
    decisions.push(decision);
  }
  return { status: 'ok', packId: pack.packId, decisions };
}
