// Shared premium primitives (M9-01 correction 1): relative-time
// stamps with absolute tooltips, stat tiles with tweened numbers and
// sparklines, and the empty-state block. Pure presentational pieces —
// the JSX-free view modules (`tasks-view.ts`, `bottom-bar.ts`,
// `project-switcher.ts`) render the same shapes via createElement so
// `node --test` can server-render them; this file serves the `.tsx`
// views (dashboard, shell) where JSX is welcome.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { animate, useReducedMotion } from 'motion/react';
import { relativeTime, absoluteTime } from './time.ts';
import { sparklinePoints, sparklinePointsAttr } from './feed.ts';

/** `<time>` with relative visible text and the absolute tooltip. */
export function RelativeTime({
  value, now, className,
}: {
  value: string | number | null | undefined;
  now?: number;
  className?: string;
}) {
  const absolute = absoluteTime(value);
  const iso = absolute === '' ? undefined : new Date(value as string | number).toISOString();
  return (
    <time dateTime={iso} title={absolute || undefined} aria-label={absolute || undefined} className={className}>
      {relativeTime(value, now)}
    </time>
  );
}

/**
 * Tweened counter: animates from the previous value to the new one
 * with motion's spring; under reduced motion it renders the final
 * value immediately (motion.ts contract).
 */
export function TweenedNumber({ value, className }: { value: number; className?: string }) {
  const reduced = useReducedMotion() ?? false;
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = value;
    if (reduced || from === value) {
      setDisplay(value);
      return undefined;
    }
    const controls = animate(from, value, {
      duration: 0.4,
      ease: 'easeOut',
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    return () => controls.stop();
  }, [value, reduced]);
  return <span className={className}>{display}</span>;
}

export function Sparkline({ values, stroke }: { values: readonly number[]; stroke?: string }) {
  const points = sparklinePoints(values);
  if (points === null) return null;
  return (
    <svg className="sparkline" width="72" height="24" viewBox="0 0 72 24" aria-hidden="true" focusable="false">
      <polyline points={sparklinePointsAttr(points)} fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" stroke={stroke ?? 'currentColor'} />
    </svg>
  );
}

export function StatTile({
  icon, value, label, series, tintClass, onActivate, unknownLabel,
}: {
  icon: ReactNode;
  /** Real count, or null for honest "unknown" (R-H01: never a guessed zero). */
  value: number | null;
  label: string;
  series?: readonly number[];
  tintClass?: string;
  /** When set the tile is a real button drilling into filtered evidence. */
  onActivate?: () => void;
  unknownLabel?: string;
}) {
  // Unknown rendering (correction round 3): the visible dash is SHORT
  // (never a loading-skeleton bar), its parent span carries the word
  // "unknown" in the accessible name, and a visible sublabel repeats
  // that word beside the real label — an unknown value never reads as
  // a number or a blank. Plain text sibling, NOT sr-only: the word
  // must be seen, not only heard.
  const unknownWord = unknownLabel ?? 'unknown';
  const body = (
    <>
      <span className={`stat-icon ${tintClass ?? ''}`} aria-hidden="true">{icon}</span>
      <span className="stat-body">
        <span className="stat-value">
          {value === null
            ? <span className="stat-value-unknown" aria-label={`${label}: ${unknownWord}`}>{unknownLabel ?? '—'} <span className="stat-unknown-word">{unknownWord}</span></span>
            : <TweenedNumber value={value} />}
        </span>
        <span className="stat-label">{label}</span>
      </span>
      {series && series.length > 0 ? <Sparkline values={series} /> : null}
    </>
  );
  if (onActivate) {
    return (
      <button type="button" className="stat-tile stat-tile-button" onClick={onActivate}>
        {body}
      </button>
    );
  }
  return <div className="stat-tile">{body}</div>;
}

/**
 * Icon + one helpful sentence + optional CLI hint + optional action
 * (correction 3: empty states are contextual — they name the project
 * and show how to create the first item, never a generic panel).
 */
export function EmptyState({
  icon, message, hint, actionLabel, onAction,
}: {
  icon: ReactNode;
  message: string;
  hint?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="empty-state" role="status">
      <span className="empty-icon" aria-hidden="true">{icon}</span>
      <p>{message}</p>
      {hint ? <p className="empty-hint"><code>{hint}</code></p> : null}
      {actionLabel && onAction ? (
        <button type="button" className="btn btn-primary" onClick={onAction}>{actionLabel}</button>
      ) : null}
    </div>
  );
}
