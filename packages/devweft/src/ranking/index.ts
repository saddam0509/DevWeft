// Merit ranking port (DW-008, ADR-021): pure, deterministic ordering of the
// candidates `eligible()` already accepted. No I/O, no network, no model
// calls, no clock reads — every input arrives in `ctx` or on the candidate,
// so identical inputs always give the identical ranking. Ranking never makes
// an ineligible candidate eligible: `rank()` re-filters through `eligible()`
// (imported here via the models port) before scoring anything.

import { eligible } from '../models/index.ts';
import type { Candidate, EligibilityContext } from '../models/index.ts';

/** The five declared ranking inputs, in canonical order. */
export type MeritInput = 'capability' | 'catalogue' | 'passRate' | 'preference' | 'headroom';

/** Per-input weighted contributions of one ranked candidate. Each is `weight × value` with the value in `[0, 1]`; they sum to `score`. */
export interface Contributions {
  capability: number;
  catalogue: number;
  passRate: number;
  preference: number;
  headroom: number;
}

/** Optional per-input weight multipliers. Omitted inputs weigh 1 (equal defaults). */
export type MeritWeights = Partial<Record<MeritInput, number>>;

/**
 * Everything `rank()` needs beyond the candidate pool. Extends the
 * eligibility context (so the same `ctx` drives the filter), plus the ranking
 * inputs the living `merit-ranking` spec declares. `passRates` and `headroom`
 * are keyed by `provider/model`; a missing key is neutral (0.5), never zero.
 */
export interface RankContext extends EligibilityContext {
  requiredCapabilities: readonly string[];
  preferenceOrder: readonly string[];
  passRates: Readonly<Record<string, number>>;
  headroom: Readonly<Record<string, number>>;
  weights?: MeritWeights;
}

/** One candidate in ranked order, with its score decomposed for `explain()`. */
export interface RankedCandidate {
  candidate: Candidate;
  key: string;
  score: number;
  contributions: Contributions;
  /** 0-based position in `preferenceOrder`, or `Infinity` when unlisted. */
  preferenceIndex: number;
}

/** Stored-input explanation of one ranked candidate: its contributions plus the tie-break comparisons that decided its position. */
export interface RankExplanation {
  key: string;
  candidate: Candidate;
  score: number;
  contributions: Contributions;
  preferenceIndex: number;
  /** Ordered deciding comparisons: `score`, then `preference`, `key`, `candidateId` — the first step separating this entry from a tied neighbour. */
  tieBreak: string[];
}

/** Neutral value for the recorded-outcome inputs when no history is supplied. Never zero. */
const NEUTRAL = 0.5;

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}

function weightOf(ctx: RankContext, input: MeritInput): number {
  return ctx.weights?.[input] ?? 1;
}

function meetsCapability(candidate: Candidate, ctx: RankContext, name: string): boolean {
  const entry = candidate.entry;
  if (name === 'tool-calls') return entry?.tool_call === true;
  if (name === 'reasoning') return entry?.reasoning === true;
  if (name === 'context') return (entry?.limit?.context ?? 0) >= ctx.minContext;
  const tags = entry?.capabilities;
  return Array.isArray(tags) && tags.includes(name);
}

function capabilityValue(candidate: Candidate, ctx: RankContext): number {
  const required = ctx.requiredCapabilities;
  if (required.length === 0) return 1;
  let met = 0;
  for (const name of required) if (meetsCapability(candidate, ctx, name)) met += 1;
  return met / required.length;
}

function catalogueValue(candidate: Candidate, ctx: RankContext): number {
  const entry = candidate.entry;
  // Saturating headroom: exactly at the minimum scores 0.5, double scores 2/3,
  // and the value keeps rising towards 1 instead of flat-lining at the minimum.
  const ratio = (entry?.limit?.context ?? 0) / Math.max(ctx.minContext, 1);
  const contextRatio = ratio / (ratio + 1);
  const toolCalls = ctx.role === 'worker' ? (entry?.tool_call === true ? 1 : 0) : NEUTRAL;
  const reasoning = ctx.requireReasoning === true ? (entry?.reasoning === true ? 1 : NEUTRAL) : 1;
  return (contextRatio + toolCalls + reasoning) / 3;
}

function preferenceValue(index: number, listedCount: number): number {
  if (index === Infinity) return 0;
  // Index 0 scores 1; later listed candidates decrease linearly but stay above the unlisted 0.
  return listedCount <= 1 ? 1 : 1 - index / (2 * listedCount);
}

function candidateId(candidate: Candidate): string {
  return candidate.account?.id ?? `${candidate.provider}/${candidate.model}`;
}

/**
 * Order the eligible subset of `candidates`, best first.
 *
 * Score is the sum of the five weighted declared-input contributions
 * (capability fit, catalogue headroom, review pass rate, user preference,
 * account headroom). Ties break canonically: preference index ascending,
 * then `provider/model` key ascending, then candidate id ascending — a total
 * order, so the result is identical for any input permutation.
 */
export function rank(candidates: readonly Candidate[], ctx: RankContext): RankedCandidate[] {
  const eligiblePool = candidates.filter((c) => eligible(c, ctx).eligible);
  const listedCount = ctx.preferenceOrder.filter((k) => eligiblePool.some((c) => `${c.provider}/${c.model}` === k)).length;

  const scored: RankedCandidate[] = eligiblePool.map((candidate) => {
    const key = `${candidate.provider}/${candidate.model}`;
    const found = ctx.preferenceOrder.indexOf(key);
    const preferenceIndex = found === -1 ? Infinity : found;
    const contributions: Contributions = {
      capability: weightOf(ctx, 'capability') * clamp01(capabilityValue(candidate, ctx)),
      catalogue: weightOf(ctx, 'catalogue') * clamp01(catalogueValue(candidate, ctx)),
      passRate: weightOf(ctx, 'passRate') * clamp01(ctx.passRates[key] ?? NEUTRAL),
      preference: weightOf(ctx, 'preference') * clamp01(preferenceValue(preferenceIndex, listedCount)),
      headroom: weightOf(ctx, 'headroom') * clamp01(ctx.headroom[key] ?? NEUTRAL),
    };
    const score = contributions.capability + contributions.catalogue + contributions.passRate + contributions.preference + contributions.headroom;
    return { candidate, key, score, contributions, preferenceIndex };
  });

  scored.sort((a, b) => {
    if (a.score !== b.score) return b.score - a.score;
    if (a.preferenceIndex !== b.preferenceIndex) return a.preferenceIndex < b.preferenceIndex ? -1 : 1;
    if (a.key !== b.key) return a.key < b.key ? -1 : 1;
    const ida = candidateId(a.candidate);
    const idb = candidateId(b.candidate);
    if (ida !== idb) return ida < idb ? -1 : 1;
    return 0;
  });
  return scored;
}

function decidingStep(a: RankedCandidate, b: RankedCandidate): string {
  if (a.score !== b.score) return 'score';
  if (a.preferenceIndex !== b.preferenceIndex) return 'preference';
  if (a.key !== b.key) return 'key';
  return 'candidateId';
}

/**
 * Explain one ranked candidate from stored inputs only — no model or network
 * call. `tieBreak` names the first canonical comparison that separated this
 * entry from a tied neighbour (`score` when score alone decided it).
 */
export function explain(entry: RankedCandidate, ranking: readonly RankedCandidate[]): RankExplanation {
  const at = ranking.indexOf(entry);
  const neighbours = [at > 0 ? ranking[at - 1] : undefined, at === -1 || at === ranking.length - 1 ? undefined : ranking[at + 1]].filter(
    (n): n is RankedCandidate => n !== undefined,
  );
  let step = 'score';
  for (const n of neighbours) {
    const s = decidingStep(entry, n);
    if (s !== 'score') {
      step = s;
      break;
    }
    step = s;
  }
  return {
    key: entry.key,
    candidate: entry.candidate,
    score: entry.score,
    contributions: entry.contributions,
    preferenceIndex: entry.preferenceIndex,
    tieBreak: [step],
  };
}
