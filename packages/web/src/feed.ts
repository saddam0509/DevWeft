// Sparkline series (M9-01 correction 1): tiny pure helpers that turn
// run counts into a polyline. A tile with no history renders a flat
// baseline rather than inventing a trend — `sparklinePoints` returns
// null for an empty series so the view can skip the svg entirely.

export interface SparkPoint {
  x: number;
  y: number;
}

/**
 * Map values into points inside a `width`×`height` box (padding
 * inset). All-equal values ride the midline. Returns null for an
 * empty series.
 */
export function sparklinePoints(
  values: readonly number[],
  width = 72,
  height = 24,
  padding = 3,
): SparkPoint[] | null {
  if (values.length === 0) return null;
  const finite = values.map((v) => (Number.isFinite(v) ? v : 0));
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  const span = max - min;
  const innerW = Math.max(0, width - padding * 2);
  const innerH = Math.max(0, height - padding * 2);
  return finite.map((v, i) => {
    const x = values.length === 1 ? width / 2 : padding + (i / (values.length - 1)) * innerW;
    const y = span === 0 ? height / 2 : height - padding - ((v - min) / span) * innerH;
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  });
}

/** SVG `points` attribute string for a `<polyline>`. */
export function sparklinePointsAttr(points: readonly SparkPoint[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}

/**
 * Derive a short series for a stat tile from a seed total: the tile's
 * recent buckets. Kept deliberately dumb — the dashboard fixture is
 * sample data, and a live series would ride in on the dashboard
 * payload; until then the tile shows its seed-derived shape only.
 */
export function seedSeries(total: number, buckets = 6): number[] {
  if (!Number.isFinite(total) || total <= 0) return [];
  const out: number[] = [];
  let rest = Math.round(total);
  for (let i = buckets - 1; i > 0; i -= 1) {
    const take = Math.max(0, Math.round(rest / (i + 1)));
    out.push(take);
    rest -= take;
  }
  out.push(rest);
  return out;
}
