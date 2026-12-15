// AI-engineering surface presentation
// (learning-ai-engineering task 5.2, DW-026/DW-025/DW-023/DW-022; EDU-09/
// EDU-10; AC-28/AC-40; ADR-041; design D2/D3/D6): the one canonical surface
// view-model both surfaces consume — the Web UI Learn area and the TUI
// mission view, inside the existing Learn/mission seams (no new surface or
// route family). This module fetches nothing, steps nothing and calls no
// model: it derives presentation from settled records (the constrained-brief
// verdict, the claim/review verdicts, the model-choice view and the Arena
// report), so viewing advances nothing.
//
// Honest labelling (design D6): the Arena segment carries the standing
// `ARENA_ONE_SAMPLE_LABEL` verbatim and `fake fixture` exactly where a run
// record's `fixture` flag is true — fixture evidence never reads as real
// provider evidence. Claim/code verification state is always in words
// (verified only on recorded evidence / host check outcomes; a confident
// summary verifies nothing) and eligibility reasons are the catalogue's
// canonical reasons, verbatim. Brief completeness comes from
// `validateConstrainedBrief` — named gaps, never a bare incomplete mark.
// State is always in words, never colour alone; every stop is
// keyboard-reachable; reduced motion collapses animation to instant.
import { validateConstrainedBrief } from './constrained-brief.ts';
import type { ConstrainedBriefInput } from './constrained-brief.ts';
import type { ClaimVerification, AiCodeReview } from './claim-review.ts';
import type { ModelChoiceView } from './model-choice.ts';
import type { ArenaReport } from './model-arena.ts';
import { ARENA_ONE_SAMPLE_LABEL } from './model-arena.ts';

/** The fixture label an Arena run carries exactly when its record flags it. */
export const AI_ENGINEERING_SURFACE_FIXTURE_LABEL = 'fake fixture' as const;

/** One settled exercise record shape the surface reads. */
export interface AiEngineeringSurfaceExercise {
  /** Constrained-brief input to validate for completeness (pure). */
  brief?: ConstrainedBriefInput | null;
  /** Settled claim verification, when the claim exercise ran. */
  claim?: ClaimVerification | null;
  /** Settled AI-code review, when the review ran. */
  review?: AiCodeReview | null;
}

/** One keyboard stop on an AI-engineering surface. */
export interface AiEngineeringSurfaceStop {
  stopId: string;
  label: string;
  textEquivalent: string;
  keyboardReachable: true;
  stateLabel: string;
}

/** Brief completeness: every canonical element named, state in words. */
export interface AiEngineeringBriefView {
  complete: boolean;
  /** Per-element state in words (`recorded` / `missing` / `invalid` detail). */
  elements: Array<{ element: string; stateLabel: string; detail: string }>;
  /** Named gaps to fill before any worker action; empty exactly when complete. */
  gaps: string[];
  label: string;
}

/** Claim/code verification state, in words; a summary never verifies. */
export interface AiEngineeringVerificationView {
  claimState: string;
  claimDetail: string;
  codeState: string;
  codeDetail: string;
}

/** One Arena run as the surface presents it (one-sample, labelled). */
export interface AiEngineeringArenaRunView {
  modelKey: string;
  fixture: boolean;
  fixtureLabel: string;
  status: string;
  testResults: Array<{ id: string; status: string; detail: string }>;
  latencyLabel: string;
  tokensLabel: string;
}

/** The canonical AI-engineering surface view-model (task 5.2). */
export interface AiEngineeringSurfaceView {
  /** Standing one-sample label for the Arena comparison (verbatim). */
  arenaLabel: typeof ARENA_ONE_SAMPLE_LABEL;
  reducedMotion: boolean;
  motionDurationMs: number;
  focusOrder: string[];
  stops: AiEngineeringSurfaceStop[];
  brief: AiEngineeringBriefView;
  verification: AiEngineeringVerificationView;
  /** Eligibility verdicts with canonical reasons verbatim (model choice). */
  eligibility: Array<{ key: string; eligible: boolean; verdictLabel: string }>;
  /** Arena comparison lines: per-model actuals, declared no winner. */
  arenaLines: string[];
  arenaRuns: AiEngineeringArenaRunView[];
  announce: string;
  announceStopId: string;
}

function cleanText(v: unknown): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 400) : '';
}

type BriefElementName =
  | 'goal' | 'filesAllowed' | 'permissions' | 'spendBound'
  | 'acceptanceChecks' | 'generationLimits' | 'assistanceLevel';

const ELEMENT_LABELS: Record<BriefElementName, string> = {
  goal: 'Goal',
  filesAllowed: 'Files allowed',
  permissions: 'Permissions',
  spendBound: 'Spend bound',
  acceptanceChecks: 'Acceptance checks',
  generationLimits: 'Generation limits',
  assistanceLevel: 'Assistance level',
};

const ELEMENT_ORDER = Object.keys(ELEMENT_LABELS) as BriefElementName[];

/**
 * Brief completeness for the surface: the canonical seven elements in
 * display order, each `recorded` or named missing/invalid by the settled
 * validator. Pure: validates a copy of the input, dispatches nothing.
 */
export function aiEngineeringBriefView(input: ConstrainedBriefInput | null | undefined): AiEngineeringBriefView {
  const validation = validateConstrainedBrief(input ?? {});
  const byElement = new Map<string, { kind: string; detail: string }>();
  if (validation.status === 'incomplete') {
    for (const gap of validation.gaps) byElement.set(gap.element, { kind: gap.kind, detail: gap.detail });
  }
  const elements = ELEMENT_ORDER.map((element) => {
    const gap = byElement.get(element);
    return {
      element,
      stateLabel: gap ? `${ELEMENT_LABELS[element]} (${gap.kind})` : `${ELEMENT_LABELS[element]} (recorded)`,
      detail: gap ? gap.detail : `${ELEMENT_LABELS[element]} recorded`,
    };
  });
  const gaps = validation.status === 'complete'
    ? []
    : validation.gaps.map((g) => `${ELEMENT_LABELS[g.element as BriefElementName] ?? g.element}: ${g.detail}`);
  return Object.freeze({
    complete: validation.status === 'complete',
    elements: Object.freeze(elements) as AiEngineeringBriefView['elements'],
    gaps: Object.freeze(gaps) as string[],
    label: validation.status === 'complete'
      ? 'Brief complete: every element named; dispatchable after review'
      : `Brief incomplete: ${validation.gaps.length} gap(s) named — nothing is dispatched until each is filled`,
  });
}

function claimStateOf(exercise: AiEngineeringSurfaceExercise): { state: string; detail: string } {
  const claim = exercise.claim;
  if (!claim) {
    return {
      state: 'Not verified — no claim verdict recorded',
      detail: 'a claim with no linked evidence verifies nothing',
    };
  }
  if (claim.verdict === 'refuted') {
    return {
      state: `Refuted — check "${cleanText(claim.check.check)}" recorded ${claim.check.status}`,
      detail: cleanText(claim.detail),
    };
  }
  if (claim.verdict === 'confirmed') {
    return {
      state: `Confirmed — check "${cleanText(claim.check.check)}" recorded ${claim.check.status}`,
      detail: cleanText(claim.detail),
    };
  }
  return {
    state: 'Inconclusive — not verified',
    detail: cleanText(claim.detail),
  };
}

function codeStateOf(exercise: AiEngineeringSurfaceExercise): { state: string; detail: string } {
  const review = exercise.review;
  if (!review) {
    return {
      state: 'Not verified — no AI-code review recorded',
      detail: 'AI-generated code verifies only on host check results; a confident summary verifies nothing',
    };
  }
  if (review.verified) {
    return {
      state: 'Verified — host checks passed',
      detail: cleanText(review.detail),
    };
  }
  const failing = review.checks.filter((c) => c.status !== 'passed');
  const names = failing.map((c) => `${cleanText(c.check)} ${c.status}`).join('; ');
  return {
    state: names ? `Not verified — ${names}` : 'Not verified — no host check outcome recorded',
    detail: cleanText(review.detail),
  };
}

function arenaRunView(run: ArenaReport['runs'][number]): AiEngineeringArenaRunView {
  return {
    modelKey: cleanText(run.modelKey) || 'model',
    fixture: run.fixture === true,
    fixtureLabel: run.fixture === true ? AI_ENGINEERING_SURFACE_FIXTURE_LABEL : '',
    status: run.status,
    testResults: run.testResults.map((t) => ({
      id: cleanText(t.id),
      status: t.status,
      detail: cleanText(t.detail),
    })),
    latencyLabel: run.latencyMs === 'not reported' ? 'latency not reported' : `latency ${run.latencyMs} ms`,
    tokensLabel: `tokens in ${run.tokens.input}, out ${run.tokens.output}`,
  };
}

/**
 * Build the AI-engineering surface view over settled records: brief
 * completeness with named gaps, claim/code verification state in words,
 * eligibility reasons verbatim, and the Arena comparison under its standing
 * one-sample label. Pure: mutates nothing, calls nothing.
 */
export function aiEngineeringSurfaceView(
  exercise: AiEngineeringSurfaceExercise,
  options?: {
    modelChoice?: ModelChoiceView | null;
    arenaReport?: ArenaReport | null;
    reducedMotion?: boolean | undefined;
  },
): AiEngineeringSurfaceView {
  const reducedMotion = options?.reducedMotion === true;
  const brief = aiEngineeringBriefView(exercise?.brief ?? null);
  const claimState = claimStateOf(exercise ?? {});
  const codeState = codeStateOf(exercise ?? {});

  const eligibility = (options?.modelChoice?.candidates ?? []).map((c) => ({
    key: cleanText(c.key),
    eligible: c.eligible === true,
    verdictLabel: c.eligible === true ? 'eligible' : `ineligible: ${(c.reasons ?? []).join(', ')}`,
  }));

  const report = options?.arenaReport ?? null;
  const arenaRuns = report ? report.runs.map(arenaRunView) : [];
  const arenaLines: string[] = [];
  if (report) {
    arenaLines.push(`Model Arena — ${ARENA_ONE_SAMPLE_LABEL}. Pinned pack ${cleanText(report.pinnedPack.id)}@${cleanText(report.pinnedPack.version)}; no ranking, no winner.`);
    for (const run of arenaRuns) {
      const fixture = run.fixture ? ` (${AI_ENGINEERING_SURFACE_FIXTURE_LABEL})` : '';
      arenaLines.push(`- ${run.modelKey}${fixture} — ${run.status}; ${run.testResults.map((t) => `${t.id} ${t.status}`).join(', ') || 'no tests judged'}`);
    }
    arenaLines.push('One sample is never a benchmark: repeated runs would be separate labelled samples, never aggregated statistics.');
  }

  const stops: AiEngineeringSurfaceStop[] = [];
  const stop = (stopId: string, label: string, textEquivalent: string, stateLabel: string): void => {
    stops.push({ stopId, label, textEquivalent, keyboardReachable: true, stateLabel });
  };

  stop(
    'brief',
    'Constrained brief',
    `Brief completeness: ${brief.label}. ${brief.elements.map((e) => e.stateLabel).join('; ')}.`,
    brief.complete ? 'Brief complete' : 'Brief incomplete — gaps named',
  );
  stop(
    'claim-verification',
    'Claim verification',
    `Fabricated-claim check: ${claimState.state}. ${claimState.detail}`,
    claimState.state,
  );
  stop(
    'code-verification',
    'AI-code verification',
    `AI-code review: ${codeState.state}. ${codeState.detail}`,
    codeState.state,
  );
  stop(
    'eligibility',
    'Model eligibility',
    eligibility.length > 0
      ? `Eligibility verdicts (catalogue reasons verbatim): ${eligibility.map((e) => `${e.key} ${e.verdictLabel}`).join('; ')}.`
      : 'No model-choice candidates recorded.',
    eligibility.some((e) => e.eligible) ? 'Some models eligible' : 'No eligible model recorded',
  );
  stop(
    'arena',
    'Model Arena comparison',
    arenaLines.length > 0
      ? arenaLines.join(' ')
      : `Model Arena — ${ARENA_ONE_SAMPLE_LABEL}. No Arena report recorded.`,
    report ? `${ARENA_ONE_SAMPLE_LABEL} — no winner declared` : 'No Arena report recorded',
  );

  const announce = [
    `AI engineering exercise: ${brief.label}.`,
    `Claim: ${claimState.state}.`,
    `AI code: ${codeState.state}.`,
    eligibility.length > 0
      ? `Eligibility: ${eligibility.map((e) => `${e.key} ${e.verdictLabel}`).join('; ')}.`
      : 'Eligibility: no candidates recorded.',
    report
      ? `Arena: ${ARENA_ONE_SAMPLE_LABEL}; fixture runs labelled ${AI_ENGINEERING_SURFACE_FIXTURE_LABEL} where flagged; no winner declared.`
      : 'Arena: no report recorded.',
    'Fixture evidence never reads as real provider evidence.',
  ].join(' ');

  return Object.freeze({
    arenaLabel: ARENA_ONE_SAMPLE_LABEL,
    reducedMotion,
    motionDurationMs: reducedMotion ? 0 : 240,
    focusOrder: Object.freeze(stops.map((s) => s.stopId)) as string[],
    stops: Object.freeze(stops) as AiEngineeringSurfaceStop[],
    brief,
    verification: Object.freeze({
      claimState: claimState.state,
      claimDetail: claimState.detail,
      codeState: codeState.state,
      codeDetail: codeState.detail,
    }),
    eligibility: Object.freeze(eligibility) as AiEngineeringSurfaceView['eligibility'],
    arenaLines: Object.freeze(arenaLines) as string[],
    arenaRuns: Object.freeze(arenaRuns) as AiEngineeringArenaRunView[],
    announce,
    announceStopId: 'arena',
  });
}

/**
 * Non-TTY / TUI plain lines for the AI-engineering surface (task 5.2): the
 * same brief completeness, verification state, eligibility reasons and
 * one-sample Arena comparison the Web surface announces. No ANSI escapes.
 */
export function aiEngineeringPlainLines(
  exercise: AiEngineeringSurfaceExercise,
  options?: {
    modelChoice?: ModelChoiceView | null;
    arenaReport?: ArenaReport | null;
    reducedMotion?: boolean | undefined;
  },
): string[] {
  const view = aiEngineeringSurfaceView(exercise, options ?? {});
  const out: string[] = [
    `▸ AI engineering — ${view.brief.label}`,
  ];
  for (const s of view.stops) {
    const marker = s.stopId === view.announceStopId ? '▸' : '·';
    out.push(`${marker} ${s.stopId}: ${s.textEquivalent} [${s.stateLabel}]`);
  }
  out.push(`state: ${view.announceStopId === 'arena' ? view.arenaLabel : view.stops[0]?.stateLabel ?? ''}`);
  return out;
}
