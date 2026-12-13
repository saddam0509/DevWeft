// Sparkline series (M9-01 correction 1): tiny pure helpers that turn
// a REAL run-count series into a polyline. A tile with no series
// renders nothing — `sparklinePoints` returns null for an empty
// series so the view can skip the svg entirely. R-H01: nothing is
// ever derived from a tile total to fake a trend (see bottom).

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

// R-H01 / MM-14: the Overview no longer derives a tile series from the
// tile total (`seedSeries` deleted — a fabricated trend is worse than
// none; DESIGN §06 "No fabricated values"). `sparklinePoints` stays
// mechanical: callers pass a REAL endpoint series or nothing.
