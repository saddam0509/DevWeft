// Glossary lookup beside the settled translation overlay loader
// (learning-retention-and-knowledge task 3.3, DW-026/DW-021; EDU-22; AC-30;
// ADR-013/025/041; design D5). The retention-level contract over the settled
// locale mechanism (locale-overlays.ts, R-Q04f): `bn`/`en` first, further
// locales are overlays keyed by stable id — never a duplicate base pack —
// ids/rubric identical across locales, fallback labelled. This module adds
// ONLY the glossary: each technical term maps to its rendering in the chosen
// locale while the ORIGINAL term is always shown alongside (learners must
// still read English documentation and code identifiers); a term with no
// glossary entry shows the original only, labelled — never an invented
// translation. Entries are inert text data: validated, bounded, no code, no
// model call, no network. Lookup composes over `resolveLocaleView` output;
// it never reimplements overlay resolution or fallback labelling.
import { isPlainObject, isStableId, type PrimitiveIssue } from './primitives.ts';
import {
  LOCALIZED_LABEL,
  type LocaleView,
  type ResolvedLocalePrimitive,
} from './locale-overlays.ts';

/** Visible label for a term shown in its original form because the chosen
 *  locale has no glossary entry for it (design D5: never an invented
 *  translation). */
export const GLOSSARY_ORIGINAL_ONLY_LABEL = 'original term only (no glossary entry)' as const;

// Pack-manifest language-tag grammar, restated as in locale-overlays.ts so the
// learning runtime does not invert its layering.
const LANGUAGE_TAG_RE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
const MAX_GLOSSARY_ENTRIES = 1024;
const MAX_LOCALE_TAG = 64;
const MAX_TERM_CHARS = 128;
const MAX_LOCALIZED_CHARS = 256;

export interface GlossaryEntry {
  /** Original technical term, always shown alongside its rendering. */
  term: string;
  /** Rendering of the term in the glossary's locale (inert text). */
  localized: string;
}

export interface GlossaryPack {
  schemaVersion: 1;
  /** Namespaced id of the base pack this glossary serves (overlay `baseId`). */
  baseId: string;
  /** Language tag of these renderings (e.g. `bn`). */
  locale: string;
  entries: GlossaryEntry[];
}

export type GlossaryPackValidation =
  | { ok: true; glossary: GlossaryPack }
  | { ok: false; issues: PrimitiveIssue[] };

function refusal(issues: PrimitiveIssue[], path: string, reason: string): void {
  issues.push({ path, reason });
}

/**
 * Validate parsed glossary JSON as data (design D5). Entries pair an original
 * technical term with its localized rendering; terms are unique
 * case-insensitively, entries carry no other fields (executable-shaped fields
 * refuse as unknown), and every value is bounded inert text.
 */
export function validateGlossaryPack(input: unknown): GlossaryPackValidation {
  const issues: PrimitiveIssue[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, issues: [{ path: '$', reason: 'glossary must be a JSON object' }] };
  }
  for (const key of Object.keys(input)) {
    if (!['schemaVersion', 'baseId', 'locale', 'entries'].includes(key)) {
      refusal(issues, key, `unknown field "${key}"`);
    }
  }
  if (input['schemaVersion'] !== 1) {
    refusal(issues, 'schemaVersion', `unsupported glossary schemaVersion ${JSON.stringify(input['schemaVersion'])} (this validator reads 1)`);
  }
  const baseId = input['baseId'];
  if (!isStableId(baseId)) {
    refusal(issues, 'baseId', 'baseId must be the namespaced id of the base pack this glossary serves');
  }
  const locale = input['locale'];
  if (typeof locale !== 'string' || locale.length > MAX_LOCALE_TAG || !LANGUAGE_TAG_RE.test(locale)) {
    refusal(issues, 'locale', 'locale must be a language tag (e.g. "bn", "en-US")');
  }
  const rawEntries = input['entries'];
  if (!Array.isArray(rawEntries)) {
    refusal(issues, 'entries', 'entries must be an array of { term, localized } pairs');
    return { ok: false, issues };
  }
  if (rawEntries.length > MAX_GLOSSARY_ENTRIES) {
    refusal(issues, 'entries', `entries exceeds the cap ${MAX_GLOSSARY_ENTRIES}`);
    return { ok: false, issues };
  }
  const seen = new Set<string>();
  const entries: GlossaryEntry[] = [];
  rawEntries.forEach((raw, i) => {
    const where = `entries[${i}]`;
    if (!isPlainObject(raw)) {
      refusal(issues, where, 'glossary entry must be an object');
      return;
    }
    for (const key of Object.keys(raw)) {
      if (!['term', 'localized'].includes(key)) refusal(issues, `${where}.${key}`, `unknown field "${key}"`);
    }
    const term = raw['term'];
    const localized = raw['localized'];
    let valid = true;
    if (typeof term !== 'string' || term.trim() === '' || term.length > MAX_TERM_CHARS) {
      refusal(issues, `${where}.term`, `term must be a bounded non-empty string (at most ${MAX_TERM_CHARS} chars)`);
      valid = false;
    }
    if (typeof localized !== 'string' || localized.trim() === '' || localized.length > MAX_LOCALIZED_CHARS) {
      refusal(issues, `${where}.localized`, `localized must be a bounded non-empty string (at most ${MAX_LOCALIZED_CHARS} chars)`);
      valid = false;
    }
    if (!valid) return;
    const key = (term as string).trim().toLowerCase();
    if (seen.has(key)) {
      refusal(issues, `${where}.term`, `duplicate glossary entry for term "${term}"`);
      return;
    }
    seen.add(key);
    entries.push({ term: (term as string).trim(), localized: (localized as string).trim() });
  });
  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, glossary: { schemaVersion: 1, baseId: baseId as string, locale: locale as string, entries } };
}

/** Where a resolved term's rendering came from — closed set, stable for callers. */
export type GlossaryTermSource = 'glossary' | 'original-only' | 'original';

export interface ResolvedGlossaryTerm {
  /** The original technical term — always present in every outcome. */
  term: string;
  /** Localized rendering, or `null` when the original is shown alone. */
  localized: string | null;
  source: GlossaryTermSource;
  /** Visible label: `localized` for a glossary hit in a non-base locale,
   *  the original-only label for a labelled miss, `null` at the base locale. */
  label: string | null;
  /** Display text: contains the original term always, plus the localized
   *  rendering when one exists (`<localized> (<term>)`). */
  display: string;
}

/**
 * Look one term up in `glossary` for display `locale` (design D5). At the
 * base locale (the pack's own language, `baseLocale`, default `en`) the
 * original shows unlabelled. In any other locale a glossary hit shows the
 * localized form with the original always alongside; a miss — or a locale
 * with no glossary — shows the original only, labelled, never invented.
 */
export function lookupGlossaryTerm(
  glossary: GlossaryPack | null,
  locale: string,
  term: string,
  baseLocale = 'en',
): ResolvedGlossaryTerm {
  const original = term.trim();
  if (locale === baseLocale) {
    return { term: original, localized: null, source: 'original', label: null, display: original };
  }
  const entry = glossary !== null && glossary.locale === locale
    ? glossary.entries.find((e) => e.term.toLowerCase() === original.toLowerCase())
    : undefined;
  if (entry !== undefined) {
    return {
      term: entry.term,
      localized: entry.localized,
      source: 'glossary',
      label: LOCALIZED_LABEL,
      display: `${entry.localized} (${entry.term})`,
    };
  }
  return {
    term: original,
    localized: null,
    source: 'original-only',
    label: GLOSSARY_ORIGINAL_ONLY_LABEL,
    display: original,
  };
}

export interface GlossaryTermView {
  terms: ResolvedGlossaryTerm[];
  /** Original terms with no glossary entry in this locale, de-duplicated in
   *  first-seen order. Empty at the base locale (nothing is "missing"). */
  unlistedTerms: string[];
}

/** Bulk form of `lookupGlossaryTerm`: every term resolved in order, with the
 *  unlisted originals named once (never hidden, mirroring the overlay view's
 *  `missingTranslationIds`). */
export function lookupGlossaryTerms(
  glossary: GlossaryPack | null,
  locale: string,
  terms: readonly string[],
  baseLocale = 'en',
): GlossaryTermView {
  const resolved = terms.map((t) => lookupGlossaryTerm(glossary, locale, t, baseLocale));
  const unlistedTerms: string[] = [];
  for (const r of resolved) {
    if (r.source === 'original-only' && !unlistedTerms.includes(r.term)) unlistedTerms.push(r.term);
  }
  return { terms: resolved, unlistedTerms };
}

export interface ResolvedLocalePrimitiveWithGlossary extends ResolvedLocalePrimitive {
  glossary: ResolvedGlossaryTerm[];
}

export interface LocaleViewWithGlossary extends Omit<LocaleView, 'primitives'> {
  primitives: ResolvedLocalePrimitiveWithGlossary[];
  /** Every term shown original-only across the view, de-duplicated in order. */
  unlistedTerms: string[];
}

/**
 * Annotate a settled `resolveLocaleView` result with glossary help for the
 * terms each primitive uses (design D5 + settled AC-30 overlay mechanism):
 * ids, sources, labels and bodies pass through unchanged — the glossary only
 * adds term renderings beside the originals, and a primitive absent from
 * `termsByPrimitiveId` gets an empty glossary list. Pure: installs nothing,
 * mutates nothing, and never duplicates the base pack.
 */
export function glossaryForLocaleView(
  view: LocaleView,
  glossary: GlossaryPack | null,
  termsByPrimitiveId: Readonly<Record<string, readonly string[]>>,
  baseLocale = 'en',
): LocaleViewWithGlossary {
  const unlistedTerms: string[] = [];
  const primitives = view.primitives.map((primitive) => {
    const { terms, unlistedTerms: miss } = lookupGlossaryTerms(
      glossary, view.locale, termsByPrimitiveId[primitive.id] ?? [], baseLocale,
    );
    for (const t of miss) {
      if (!unlistedTerms.includes(t)) unlistedTerms.push(t);
    }
    return { ...primitive, glossary: terms };
  });
  return { ...view, primitives, unlistedTerms };
}
