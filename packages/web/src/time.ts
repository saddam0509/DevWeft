// Human time (M9-01 correction 1): relative ages everywhere ("12 min
// ago") with the absolute time carried in a tooltip — never a raw ISO
// string as the visible text. Pure functions over epoch ms / Date so
// `test/time.test.ts` drives them install-free with a fixed `now`.

/** Parse an ISO-8601 string (or epoch ms) to epoch ms; null when unparseable. */
function toEpochMs(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  // Epoch ms first: Date.parse("1794300000000") would read the digits
  // as a year, so numbers must never go through string parsing.
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function plural(n: number, unit: string): string {
  return `${n} ${unit}${n === 1 ? '' : 's'} ago`;
}

/**
 * Relative age of `value` as seen at `now` (epoch ms, defaults to the
 * current time). Buckets: seconds (<60 s, "just now" under 5 s),
 * minutes, hours, days, then a compact date. Future stamps read
 * "just now" rather than a negative duration.
 */
export function relativeTime(value: string | number | null | undefined, now: number = Date.now()): string {
  const epoch = toEpochMs(value);
  if (epoch === null) return 'unknown';
  const diffMs = now - epoch;
  if (diffMs < 5000) return 'just now';
  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 60) return plural(seconds, 'second');
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return plural(minutes, 'min');
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return plural(hours, 'hour');
  const days = Math.floor(hours / 24);
  if (days < 30) return plural(days, 'day');
  const date = new Date(epoch);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${days} days ago · ${date.getUTCDate()} ${months[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/**
 * Absolute stamp for the tooltip (`title`/`aria-label`): full date and
 * time in UTC, e.g. "11 Dec 2026, 09:12 UTC". Empty string when the
 * value does not parse (the caller then omits the tooltip).
 */
export function absoluteTime(value: string | number | null | undefined): string {
  const epoch = toEpochMs(value);
  if (epoch === null) return '';
  const date = new Date(epoch);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${date.getUTCDate()} ${months[date.getUTCMonth()]} ${date.getUTCFullYear()}, ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())} UTC`;
}

/** Compact elapsed timer for a running agent ("12:34", mm:ss; h:mm:ss past an hour). */
export function elapsedLabel(startedAt: string | number | null | undefined, now: number = Date.now()): string {
  const epoch = toEpochMs(startedAt);
  if (epoch === null) return '—';
  const total = Math.max(0, Math.floor((now - epoch) / 1000));
  const pad = (n: number): string => String(n).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

/**
 * A `<time>`-ready relative stamp: the visible relative text plus the
 * absolute tooltip. `iso` is the machine value (`dateTime` attribute).
 */
export function timeStamp(
  value: string | number | null | undefined,
  now: number = Date.now(),
): { relative: string; absolute: string; iso: string } {
  const epoch = toEpochMs(value);
  return {
    relative: relativeTime(value, now),
    absolute: absoluteTime(value),
    iso: epoch === null ? '' : new Date(epoch).toISOString(),
  };
}
