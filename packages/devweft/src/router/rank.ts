// Automatic and manual ordering of free-model router candidates (OpenSpec change free-model-router, task 3.6).
// Pure: injected clock via RankInput.now, no I/O. Shared contracts imported from './types.ts' — never edited.

import type {
  Candidate,
  RankInput,
  RankResult,
  RankedCandidate,
  RankPart,
  RouterModel,
} from './types.ts';
import { RANK_WEIGHTS } from './types.ts';

const MAX_LATENCY_MS = 20_000;

function toolsPart(model: RouterModel, needTools: boolean): number {
  if (model.tools === true || !needTools) return 1;
  if (model.tools === null) return 0.5;
  return 0; // tools === false: excluded before scoring
}

function contextPart(model: RouterModel, minContext: number): number {
  if (model.context === null) return 0.5;
  if (model.context >= minContext * 1.5) return 1;
  return 0.5;
}

function neutral(value: number | null): number {
  return value ?? 0.5;
}

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

export function orderCandidates(input: RankInput): RankResult {
  const { candidates, manualOrder, health, headroom, signals, need, now, catalogueOrder } = input;
  const local = input.localSources ?? new Set<string>();
  const needTools = need.tools;
  const minContext = need.minContext;

  const catalogueIndex = new Map<string, number>();
  catalogueOrder.forEach((source, i) => catalogueIndex.set(source, i));

  const excluded: Array<Candidate & { reason: string }> = [];
  const scored: Array<RouterModel & { score: number; parts: RankPart; manual: boolean }> = [];

  // A usable (not locked, not cooling) candidate with tools === true makes unknown-tools
  // candidates ineligible; a cooling tools model must not empty the list.
  const usable = (m: RouterModel): boolean => {
    const h = health({ source: m.source, model: m.id });
    return h.locked === null && !(h.coolingUntil !== null && h.coolingUntil > now);
  };
  const anyTools = candidates.some((m) => m.tools === true && usable(m));

  for (const model of candidates) {
    const h = health({ source: model.source, model: model.id });

    if (h.locked !== null) {
      excluded.push({ source: model.source, model: model.id, reason: 'locked' });
      continue;
    }
    if (h.coolingUntil !== null && h.coolingUntil > now) {
      excluded.push({ source: model.source, model: model.id, reason: 'cooling' });
      continue;
    }
    if (needTools && model.tools === false) {
      excluded.push({ source: model.source, model: model.id, reason: 'no-tools' });
      continue;
    }
    if (needTools && model.tools === null && anyTools) {
      excluded.push({ source: model.source, model: model.id, reason: 'no-tools' });
      continue;
    }
    if (model.context !== null && model.context < minContext) {
      excluded.push({ source: model.source, model: model.id, reason: 'context' });
      continue;
    }

    const availability = clamp01(h.successRate);
    const headroomPart = clamp01(neutral(headroom(model.source)));
    const sig = signals(model.id);
    const accuracy = clamp01(neutral(sig.accuracy));
    const popularity = clamp01(neutral(sig.popularity));
    const fit = (toolsPart(model, needTools) + contextPart(model, minContext)) / 2;
    const speed = h.latencyMs === null ? 0.5 : 1 - Math.min(h.latencyMs, MAX_LATENCY_MS) / MAX_LATENCY_MS;

    const parts: RankPart = { availability, headroom: headroomPart, accuracy, popularity, fit, speed };
    const score = Math.round(
      (RANK_WEIGHTS.availability * availability +
        RANK_WEIGHTS.headroom * headroomPart +
        RANK_WEIGHTS.accuracy * accuracy +
        RANK_WEIGHTS.popularity * popularity +
        RANK_WEIGHTS.fit * fit +
        RANK_WEIGHTS.speed * speed) *
        1_000_000
    ) / 1_000_000;

    const manual = manualOrder !== null && manualOrder.includes(model.source);
    scored.push({ ...model, score, parts, manual });
  }

  const manualList = manualOrder ?? [];
  const manualIndex = new Map<string, number>();
  manualList.forEach((source, i) => manualIndex.set(source, i));

  scored.sort((a, b) => {
    const aManual = a.manual;
    const bManual = b.manual;
    if (aManual !== bManual) return aManual ? -1 : 1;
    if (aManual && bManual) {
      const ai = manualIndex.get(a.source) ?? Infinity;
      const bi = manualIndex.get(b.source) ?? Infinity;
      if (ai !== bi) return ai - bi;
    }
    // offline-model-integration 1: free cloud first; a local model is the fallback (slow on student machines).
    if (!aManual && local.has(a.source) !== local.has(b.source)) return local.has(a.source) ? 1 : -1;
    if (b.score !== a.score) return b.score - a.score;
    const ac = catalogueIndex.get(a.source) ?? Infinity;
    const bc = catalogueIndex.get(b.source) ?? Infinity;
    if (ac !== bc) return ac - bc;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  const ordered: RankedCandidate[] = scored.map((m) => ({
    source: m.source,
    model: m.id,
    score: m.score,
    parts: m.parts,
    manual: m.manual,
  }));

  return { ordered, excluded };
}

export function explainOrder(result: RankResult): string[] {
  const lines: string[] = [];
  result.ordered.forEach((c, i) => {
    const p = c.parts;
    const manualTag = c.manual ? ' manual' : '';
    lines.push(
      `${i + 1}. ${c.source}/${c.model}  score ${c.score}  (availability ${p.availability.toFixed(2)}, headroom ${p.headroom.toFixed(2)}, accuracy ${p.accuracy.toFixed(2)}, popularity ${p.popularity.toFixed(2)}, fit ${p.fit.toFixed(2)}, speed ${p.speed.toFixed(2)})${manualTag}`
    );
  });
  result.excluded.forEach((c, i) => {
    lines.push(`${result.ordered.length + i + 1}. ${c.source}/${c.model}  reason ${c.reason}`);
  });
  return lines;
}
