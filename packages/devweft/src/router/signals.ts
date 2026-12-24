// Free-model router signals (OpenSpec change free-model-router, task 3.9).
// Pure: loads the bundled snapshot `router/signals.snapshot.json` and normalises
// model names for lookup. No I/O at load time — the snapshot is passed in.
// Imported contract: `ModelSignals` from ./types.ts (never edited).

import type { ModelSignals } from './types.ts';

export interface SignalsSnapshot {
  date: string;
  sources: Array<{ name: string; url: string; licence: string }>;
  models: Record<string, { accuracy?: number; popularity?: number }>;
}

/** Provider-prefix-stripped, tag-free normalised model name for signal lookup. */
export function normaliseModelName(id: string): string {
  let name = id.toLowerCase();
  // Drop provider prefix before the last '/'.
  const lastSlash = name.lastIndexOf('/');
  if (lastSlash >= 0) name = name.slice(lastSlash + 1);
  // Drop ':free' suffix.
  if (name.endsWith(':free')) name = name.slice(0, -5);
  // Drop trailing date/version tags: -2026-05-01, -20260501, -latest, -preview.
  name = name.replace(/(?:-\d{4}-\d{2}-\d{2}|-\d{8}|-(?:latest|preview))$/, '');
  // Collapse '_' to '-'.
  name = name.replace(/_/g, '-');
  return name;
}

/** Build a lookup from a snapshot; clamps each value to 0..1; missing → nulls. */
export function loadSignals(snapshot: SignalsSnapshot): (model: string) => ModelSignals {
  const models = snapshot.models ?? {};
  return (model: string): ModelSignals => {
    const key = normaliseModelName(model);
    const entry = models[key];
    if (!entry || typeof entry !== 'object') return { accuracy: null, popularity: null };
    const e = entry as { accuracy?: unknown; popularity?: unknown };
    return {
      accuracy: clampNumber(e.accuracy),
      popularity: clampNumber(e.popularity),
    };
  };
}

function clampNumber(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}
