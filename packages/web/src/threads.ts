// Measured thread geometry (M9-01 correction 1 + 2): an agent card
// in the Live agents grid connects to its own card in the board's
// Running or Review column. Pure math over element rects (relative
// to one shared container) so `test/threads.test.ts` can drive it
// install-free; the view measures with getBoundingClientRect and
// feeds the rects in.
//
// Correction 2: at rest NO line is drawn — each pair carries only a
// small matching colour dot (see `pairDotIndex`). The single curved
// thread appears for the hovered/focused pair only, routed through
// the empty lane between the Live agents panel and the board so it
// never crosses card text. The dash flows while the agent runs
// (stylesheet keyframes), which this module does not animate.
//
// The rule that matters: a thread exists only when BOTH ends are
// measured and visible. An unmeasured or hidden end yields no path
// at all — never a dangling line.

export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ThreadEnd {
  /** Task id the end belongs to (the join key). */
  taskId: string;
  rect: RectLike;
  /** False when the element is not rendered/visible (display:none, offscreen column, phone layout). */
  visible: boolean;
}

export interface ThreadPath {
  taskId: string;
  /** SVG path `d` in container-local coordinates. */
  d: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

const MIN_WIDTH = 4;
const MIN_HEIGHT = 4;

function usable(rect: RectLike | undefined): boolean {
  return rect !== undefined && rect.width >= MIN_WIDTH && rect.height >= MIN_HEIGHT;
}

/** Bottom-centre anchor of an agent card. */
export function bottomCentre(rect: RectLike): { x: number; y: number } {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height };
}

/** Top-centre anchor of a board card. */
export function topCentre(rect: RectLike): { x: number; y: number } {
  return { x: rect.left + rect.width / 2, y: rect.top };
}

/**
 * Orthogonal route from `from` down into `to`, routed through
 * `laneY` (the empty strip between the Live agents panel and the
 * board): vertical drop at `from.x`, horizontal run along the lane,
 * vertical descent at `to.x`, with quadratic corners (radius ≤14 px)
 * so it reads as one curved thread. The horizontal run stays ON the
 * lane and the verticals pass only through panel padding — the path
 * can never cut diagonally across card text. `laneY` is clamped
 * between the two anchors; without one the lane is their midpoint.
 * When the anchors share an x, the route is a plain vertical.
 */
export function threadPathD(
  from: { x: number; y: number },
  to: { x: number; y: number },
  laneY?: number,
): string {
  const round = (n: number): number => Math.round(n * 10) / 10;
  const lo = Math.min(from.y, to.y);
  const hi = Math.max(from.y, to.y);
  const lane = laneY === undefined || !Number.isFinite(laneY)
    ? (from.y + to.y) / 2
    : Math.min(Math.max(laneY, lo), hi);
  const parts: string[] = [`M ${round(from.x)} ${round(from.y)}`];
  const sameX = Math.abs(to.x - from.x) < 1;
  if (sameX || lane === from.y || lane === to.y) {
    // No horizontal run needed (or possible): verticals only. When the
    // lane coincides with one anchor, hop horizontally at that anchor
    // then descend/ascend — still orthogonal, still in the strip.
    if (!sameX && lane === from.y) {
      parts.push(`L ${round(to.x)} ${round(from.y)}`, `L ${round(to.x)} ${round(to.y)}`);
    } else if (!sameX && lane === to.y) {
      parts.push(`L ${round(from.x)} ${round(to.y)}`, `L ${round(to.x)} ${round(to.y)}`);
    } else {
      parts.push(`L ${round(to.x)} ${round(to.y)}`);
    }
    return parts.join(' ');
  }
  const dirToLane = Math.sign(lane - from.y);
  const dirToTarget = Math.sign(to.y - lane);
  const r1 = Math.min(14, Math.abs(lane - from.y) / 2);
  const r2 = Math.min(14, Math.abs(to.y - lane) / 2);
  const corner1Y = lane - dirToLane * r1;
  const corner1EndX = from.x + Math.sign(to.x - from.x) * r1;
  const corner2StartX = to.x - Math.sign(to.x - from.x) * r2;
  const corner2EndY = lane + dirToTarget * r2;
  parts.push(
    `L ${round(from.x)} ${round(corner1Y)}`,
    `Q ${round(from.x)} ${round(lane)}, ${round(corner1EndX)} ${round(lane)}`,
    `L ${round(corner2StartX)} ${round(lane)}`,
    `Q ${round(to.x)} ${round(lane)}, ${round(to.x)} ${round(corner2EndY)}`,
    `L ${round(to.x)} ${round(to.y)}`,
  );
  return parts.join(' ');
}

/** Number of pair-dot colours (CSS `.thread-dot-0..5` mirror this). */
export const PAIR_DOT_COUNT = 6;

/**
 * Deterministic dot colour index for a task id: the same index on the
 * agent card and its board card, so the pair reads as linked at rest
 * without any line. Stable across renders (string hash, no randomness).
 */
export function pairDotIndex(taskId: string): number {
  let hash = 0;
  for (let i = 0; i < taskId.length; i += 1) {
    hash = (hash * 31 + taskId.charCodeAt(i)) >>> 0;
  }
  return hash % PAIR_DOT_COUNT;
}

export interface BuildThreadsInput {
  /** Agent-card ends (Live agents grid), keyed by task id. */
  agents: readonly ThreadEnd[];
  /** Board-card ends (Running/Review columns), keyed by task id. */
  board: readonly ThreadEnd[];
  /**
   * Correction 2: the task whose card is hovered/focused. Only this
   * pair draws a thread; null/undefined (rest state) draws nothing —
   * the pair dots carry the linkage instead.
   */
  focusTaskId?: string | null;
  /** Lane y (container coords) the curve runs along; see threadPathD. */
  laneY?: number;
}

/**
 * Join the focused agent end to its board end by task id. The pair
 * must have both ends present, visible and measurably sized; every
 * other case (no focus, hidden end, missing card) yields no path.
 */
export function buildThreadPaths(input: BuildThreadsInput): ThreadPath[] {
  if (!input.focusTaskId) return [];
  const agent = input.agents.find((end) => end.taskId === input.focusTaskId);
  const target = input.board.find((end) => end.taskId === input.focusTaskId);
  if (!agent || !agent.visible || !usable(agent.rect)) return [];
  if (!target || !target.visible || !usable(target.rect)) return [];
  const from = bottomCentre(agent.rect);
  const to = topCentre(target.rect);
  return [{ taskId: agent.taskId, d: threadPathD(from, to, input.laneY), from, to }];
}

/** Is a rect fully inside a viewport of the given size (with margin)? */
export function rectInViewport(rect: RectLike, viewportWidth: number, viewportHeight: number, margin = 0): boolean {
  return (
    rect.width >= MIN_WIDTH
    && rect.height >= MIN_HEIGHT
    && rect.left >= -margin
    && rect.top >= -margin
    && rect.left + rect.width <= viewportWidth + margin
    && rect.top + rect.height <= viewportHeight + margin
  );
}
