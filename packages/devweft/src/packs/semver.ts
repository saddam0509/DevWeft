// Pack semver and bounded ranges (R-Q01c task 1.3; DW-026; ADR-028):
// strict `x.y.z` versions and the design D4 range grammar (`>=`, `>`, `<=`,
// `<`, `=`, `==`, bare exact, `^`) as pure functions, plus the core-range
// check against the host VERSION. Malformed input fails closed (null /
// false / refusal) — never a throw, never an unbounded regex. Satisfaction
// here is the single source used by the resolver (task 2.1) later.

import { VERSION } from '../index.ts';

export { VERSION };

export interface PackVersion {
  major: number;
  minor: number;
  patch: number;
}

export type PackRangeOp = '>=' | '>' | '<=' | '<' | '=' | '==';

export interface PackRangeComparator {
  op: PackRangeOp | '^';
  version: PackVersion;
}

export type PackRange = PackRangeComparator[];

export type CoreCompatibilityCheck =
  | { ok: true; declaredRange: string; hostVersion: string }
  | { ok: false; declaredRange: string; hostVersion: string; reason: string };

// Same bounds as the manifest validator (design D6): ranges stay short and
// carry at most 8 comparators, so hostile input cannot force unbounded work.
const MAX_RANGE_CHARS = 512;
const MAX_RANGE_COMPARATORS = 8;

const VERSION_RE = /^(\d+)\.(\d+)\.(\d+)$/;
const COMPARATOR_RE = /^(>=|<=|>|<|==|=|\^)?(\d+)\.(\d+)\.(\d+)$/;

function component(raw: string): number | null {
  // Strict semver: no leading zeros (except the value 0 itself), and the
  // component must round-trip through a safe integer.
  if (raw.length > 1 && raw.startsWith('0')) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/**
 * Parse a strict `x.y.z` version. Surrounding whitespace is tolerated;
 * anything else (prefix `v`, prerelease/build suffixes, missing or extra
 * components, leading zeros, non-strings) is malformed and returns null.
 */
export function parsePackVersion(input: unknown): PackVersion | null {
  if (typeof input !== 'string') return null;
  const match = VERSION_RE.exec(input.trim());
  if (!match) return null;
  const major = component(match[1] as string);
  const minor = component(match[2] as string);
  const patch = component(match[3] as string);
  if (major === null || minor === null || patch === null) return null;
  return { major, minor, patch };
}

export function isPackVersion(input: unknown): boolean {
  return parsePackVersion(input) !== null;
}

function toTuple(input: string | PackVersion): PackVersion | null {
  return typeof input === 'string' ? parsePackVersion(input) : input;
}

/**
 * Compare two versions (-1/0/1 by major, then minor, then patch), or null
 * when either side is malformed. Accepts strings or parsed tuples.
 */
export function comparePackVersions(
  a: string | PackVersion,
  b: string | PackVersion,
): number | null {
  const left = toTuple(a);
  const right = toTuple(b);
  if (left === null || right === null) return null;
  if (left.major !== right.major) return left.major < right.major ? -1 : 1;
  if (left.minor !== right.minor) return left.minor < right.minor ? -1 : 1;
  if (left.patch !== right.patch) return left.patch < right.patch ? -1 : 1;
  return 0;
}

/**
 * Parse a bounded range (design D4): whitespace-separated comparators, each
 * an optional `>=`/`>`/`<=`/`<`/`=`/`==`/`^` prefix on a strict `x.y.z`
 * version (bare exact is `=`). At most 8 comparators and 512 characters.
 * Returns null for any malformed input — fail closed.
 */
export function parsePackRange(input: unknown): PackRange | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (trimmed === '' || input.length > MAX_RANGE_CHARS) return null;
  const tokens = trimmed.split(/\s+/);
  if (tokens.length > MAX_RANGE_COMPARATORS) return null;
  const comparators: PackRangeComparator[] = [];
  for (const token of tokens) {
    const match = COMPARATOR_RE.exec(token);
    if (!match) return null;
    const major = component(match[2] as string);
    const minor = component(match[3] as string);
    const patch = component(match[4] as string);
    if (major === null || minor === null || patch === null) return null;
    const op = (match[1] ?? '=') as PackRangeComparator['op'];
    comparators.push({ op, version: { major, minor, patch } });
  }
  return comparators;
}

export function isPackRange(input: unknown): boolean {
  return parsePackRange(input) !== null;
}

function caretUpperBound(base: PackVersion): PackVersion {
  // Caret = compatible within the leftmost non-zero component:
  // ^1.2.3 <2.0.0, ^0.2.3 <0.3.0, ^0.0.3 <0.0.4, ^0.0.0 <0.0.1.
  if (base.major > 0) return { major: base.major + 1, minor: 0, patch: 0 };
  if (base.minor > 0) return { major: 0, minor: base.minor + 1, patch: 0 };
  return { major: 0, minor: 0, patch: base.patch + 1 };
}

function satisfiesComparator(version: PackVersion, comparator: PackRangeComparator): boolean {
  const cmp = comparePackVersions(version, comparator.version);
  if (cmp === null) return false;
  switch (comparator.op) {
    case '>=':
      return cmp >= 0;
    case '>':
      return cmp > 0;
    case '<=':
      return cmp <= 0;
    case '<':
      return cmp < 0;
    case '=':
    case '==':
      return cmp === 0;
    case '^': {
      if (cmp < 0) return false;
      return comparePackVersions(version, caretUpperBound(comparator.version)) === -1;
    }
    default:
      return false;
  }
}

/**
 * Whether `version` satisfies every comparator in `range`. Malformed
 * version or range input fails closed (false).
 */
export function packVersionInRange(
  version: string | PackVersion,
  range: string | PackRange,
): boolean {
  const parsedVersion = typeof version === 'string' ? parsePackVersion(version) : version;
  const parsedRange = typeof range === 'string' ? parsePackRange(range) : range;
  if (parsedVersion === null || parsedVersion === undefined) return false;
  if (parsedRange === null || parsedRange === undefined || parsedRange.length === 0) return false;
  return parsedRange.every((c) => satisfiesComparator(parsedVersion, c));
}

/**
 * Check a manifest `compatibility.core` range against the host core version
 * (design D4; AC-05 host-exclusion arm). Defaults to the shipped VERSION;
 * an explicit host version may be injected for tests. A range that excludes
 * the host — or that cannot be parsed — is refused naming both the declared
 * range and the host version.
 */
export function checkCoreCompatibility(
  declaredRange: unknown,
  hostVersion: string = VERSION,
): CoreCompatibilityCheck {
  const declared = typeof declaredRange === 'string' ? declaredRange.trim() : String(declaredRange);
  const host = parsePackVersion(hostVersion);
  if (host === null) {
    return {
      ok: false,
      declaredRange: declared,
      hostVersion: String(hostVersion),
      reason: `host core version "${String(hostVersion)}" is not strict semver "x.y.z"; refusing pack core range "${declared}"`,
    };
  }
  const parsed = parsePackRange(declaredRange);
  if (parsed === null) {
    return {
      ok: false,
      declaredRange: declared,
      hostVersion,
      reason: `pack core range "${declared}" is unparseable for host core ${hostVersion} (bounded grammar: ">=a.b.c <d.e.f", "^a.b.c", exact)`,
    };
  }
  if (!packVersionInRange(host, parsed)) {
    return {
      ok: false,
      declaredRange: declared,
      hostVersion,
      reason: `pack requires core "${declared}" but host core is ${hostVersion}; pack refused, not activated`,
    };
  }
  return { ok: true, declaredRange: declared, hostVersion };
}
