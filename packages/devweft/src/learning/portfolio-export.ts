// Portfolio local export (learning-assessment-portfolio task 3.1,
// DW-023/DW-022; ADR-022/026/035; design D5; QA-16): a local Markdown+JSON
// bundle of learner-selected artefacts only, written into a caller-chosen
// local folder after a pre-write review/redaction step over the shared
// redactor (ADR-033). Two block kinds, deliberately asymmetric (spec):
// a detected secret blocks by default and can NEVER be overridden — the
// whole requested export is refused and nothing is written; private source
// (caller-marked, or a content-refused name such as a real `.env` / key
// file) blocks that item by default, is listed excluded in the manifest,
// and MAY be included by an explicit per-item override recorded in the
// manifest with its reason and timestamp. Unselected artefacts are never
// read here: the caller hands in exactly the selected items' content.
// Attribution entries are copied field-stably from task 2.3
// (`toExportManifestEntry`). No network anywhere in this path (ADR-035).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRedactor } from '../log/index.ts';
import { isSecretName, normaliseRelPath } from '../projectfiles/index.ts';
import type { RubricLevel } from './assessment.ts';
import { toExportManifestEntry } from './attribution.ts';
import type { ArtefactAttribution, ExportManifestAttribution } from './attribution.ts';

/** One learner-selected artefact handed to the export (content already read
 *  by the caller — unselected files are never touched by this module). */
export interface PortfolioExportItem {
  /** Artefact id / bundle-relative path; must stay inside the export folder. */
  id: string;
  content: string;
  /** Caller marks this as private source: blocked unless overridden. */
  markedPrivate?: boolean | null;
  /** Rubric level the learner recorded for it, when any (copied to manifest). */
  level?: RubricLevel | null;
  /** Task 2.3 attribution, copied field-stably into the manifest when given. */
  attribution?: ArtefactAttribution | null;
}

/** One review hit: where it is and what kind, never the matched value. */
export interface PortfolioReviewFinding {
  kind: string;
  line: number;
}

/** Why an item is blocked: a detected secret, or private source. */
export type PortfolioBlockKind = 'secret' | 'private-source';

/** The pre-write review verdict for one selected item. */
export interface PortfolioReviewItem {
  id: string;
  verdict: 'clean' | 'blocked';
  blockKind: PortfolioBlockKind | null;
  /** Secrets are never overridable; private source is, per item. */
  overridable: boolean;
  reason: string | null;
  findings: PortfolioReviewFinding[];
}

/** The review of a whole selection, before any file is written. */
export interface PortfolioReview {
  items: PortfolioReviewItem[];
}

/** A learner's explicit per-item override of a private-source block. */
export interface PortfolioOverrideInput {
  id: string;
  reason: string;
}

/** An override as recorded in the export manifest. */
export interface PortfolioOverrideRecord {
  id: string;
  reason: string;
  /** ISO timestamp from the injected clock. */
  at: string;
  findings: PortfolioReviewFinding[];
}

export interface PortfolioManifestIncluded {
  id: string;
  level: RubricLevel | null;
  overridden: boolean;
}

export interface PortfolioManifestExcluded {
  id: string;
  reason: string;
  blockKind: PortfolioBlockKind;
  findings: PortfolioReviewFinding[];
}

/** The self-describing local export manifest (JSON twin of portfolio.md). */
export interface PortfolioExportManifest {
  kind: 'devweft-portfolio-export';
  version: 1;
  exportedAt: string;
  included: PortfolioManifestIncluded[];
  excluded: PortfolioManifestExcluded[];
  overrides: PortfolioOverrideRecord[];
  attributions: ExportManifestAttribution[];
}

/** Why an export refused — closed set, stable for callers. */
export type PortfolioExportRefusalReason =
  | 'invalid-input'
  | 'empty-selection'
  | 'blocked-items'
  | 'write-failed';

/** Outcome of an export: the manifest, or a refusal with the review shown. */
export type PortfolioExportOutcome =
  | { status: 'ok'; folder: string; manifest: PortfolioExportManifest; review: PortfolioReview }
  | {
      status: 'refused';
      reason: PortfolioExportRefusalReason;
      detail: string;
      review: PortfolioReview;
    };

export interface ExportPortfolioInput {
  /** Caller-chosen local folder the bundle is written into. */
  folder: string;
  items: readonly PortfolioExportItem[];
  overrides?: readonly PortfolioOverrideInput[] | null;
}

export interface PortfolioExporterOptions {
  /** Exact secret values registered with the shared redactor (ADR-033). */
  secrets?: readonly string[] | null;
  /** ISO clock for override/manifest timestamps; injected in tests. */
  clock?: () => string;
}

/** The portfolio exporter port. */
export interface PortfolioExporter {
  exportPortfolio(input: ExportPortfolioInput): PortfolioExportOutcome;
}

export const PORTFOLIO_EXPORT_KIND = 'devweft-portfolio-export' as const;
export const PORTFOLIO_EXPORT_VERSION = 1 as const;

const MARKDOWN_NAME = 'portfolio.md';
const MANIFEST_NAME = 'manifest.json';
const EXCLUDED_REASON_NOT_OVERRIDDEN = 'private-source-not-overridden';

const MARKER_RE = /\[REDACTED:([a-z-]+)\]:?\]?/g;

function kindsOnLine(line: string): string[] {
  const kinds: string[] = [];
  for (const match of line.matchAll(MARKER_RE)) {
    if (match[1]) kinds.push(match[1]);
  }
  return kinds;
}

/**
 * Scan one item's content with the shared redactor. Findings name kind and
 * line only — the matched value never appears in any output. Multi-line
 * shapes (private-key blocks) report the line their redacted marker lands
 * on, which is the block's first line when nothing before it collapsed.
 */
function secretFindings(content: string, secrets: readonly string[]): PortfolioReviewFinding[] {
  const redactor = createRedactor();
  for (const secret of secrets) redactor.registerSecret(secret);
  const redacted = redactor.redact(content);
  if (redacted === content) return [];
  const findings: PortfolioReviewFinding[] = [];
  const lines = redacted.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    for (const kind of new Set(kindsOnLine(lines[i] as string))) {
      findings.push({ kind, line: i + 1 });
    }
  }
  return findings;
}

function reviewItem(item: PortfolioExportItem, secrets: readonly string[]): PortfolioReviewItem {
  const findings = secretFindings(item.content, secrets);
  if (findings.length > 0) {
    const kinds = [...new Set(findings.map((f) => f.kind))].join(', ');
    return {
      id: item.id,
      verdict: 'blocked',
      blockKind: 'secret',
      overridable: false,
      reason: `contains a detected secret (${kinds}); secrets are never exported`,
      findings,
    };
  }
  // Private source by name uses the stricter secret-name catalogue
  // (projectfiles `isSecretName`): a real `.env`, key or credential file
  // blocks by default on its name alone, before content is considered.
  // Inert templates (`.env.example` and kin, the `isContentRefusedName`
  // exemption) do not block by name.
  const base = (item.id.split('/').pop() ?? item.id).toLowerCase();
  const isTemplate =
    base.endsWith('.example') || base.endsWith('.sample') || base.endsWith('.template') || base.endsWith('.dist');
  const privateSource =
    item.markedPrivate === true || (isSecretName(item.id) && !isTemplate);
  if (privateSource) {
    return {
      id: item.id,
      verdict: 'blocked',
      blockKind: 'private-source',
      overridable: true,
      reason: 'private source: excluded unless explicitly overridden per item',
      findings: [],
    };
  }
  return { id: item.id, verdict: 'clean', blockKind: null, overridable: true, reason: null, findings: [] };
}

/**
 * Run the pre-write review over a selection (design D5): every item is
 * scanned by the shared redactor (registered secrets + built-in token
 * shapes, ADR-033); private-source items block by default. This function
 * reads nothing and writes nothing.
 */
export function reviewPortfolioSelection(
  items: readonly PortfolioExportItem[],
  options: PortfolioExporterOptions = {},
): PortfolioReview {
  const secrets = options.secrets ?? [];
  return { items: items.map((item) => reviewItem(item, secrets)) };
}

function refused(
  reason: PortfolioExportRefusalReason,
  detail: string,
  review: PortfolioReview,
): PortfolioExportOutcome {
  return { status: 'refused', reason, detail, review };
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function validItemId(id: unknown): string | null {
  if (typeof id !== 'string') return null;
  const normalised = normaliseRelPath(id);
  if (normalised === null) return null;
  if (normalised === MARKDOWN_NAME || normalised === MANIFEST_NAME) return null;
  return normalised;
}

function renderMarkdown(manifest: PortfolioExportManifest, contents: ReadonlyMap<string, string>): string {
  const sections: string[] = [`# Portfolio export\n\nExported at ${manifest.exportedAt}`];
  for (const included of manifest.included) {
    const note = included.overridden ? '\n\n_Included by explicit per-item override._' : '';
    sections.push(`## ${included.id}${note}\n\n${contents.get(included.id) ?? ''}`);
  }
  if (manifest.excluded.length > 0) {
    const lines = manifest.excluded.map((e) => `- ${e.id} — ${e.reason}`);
    sections.push(`## Excluded items\n\n${lines.join('\n')}`);
  }
  if (manifest.overrides.length > 0) {
    const lines = manifest.overrides.map((o) => `- ${o.id} at ${o.at}: ${o.reason}`);
    sections.push(`## Overrides\n\n${lines.join('\n')}`);
  }
  return `${sections.join('\n\n')}\n`;
}

/** Create the portfolio exporter over injected secrets/clock seams. */
export function createPortfolioExporter(options: PortfolioExporterOptions = {}): PortfolioExporter {
  const secrets = options.secrets ?? [];
  const clock = options.clock ?? (() => new Date().toISOString());

  function exportPortfolio(input: ExportPortfolioInput): PortfolioExportOutcome {
    const emptyReview: PortfolioReview = { items: [] };
    if (!input || typeof input !== 'object') {
      return refused('invalid-input', 'export needs a folder and items', emptyReview);
    }
    if (typeof input.folder !== 'string' || input.folder.trim() === '') {
      return refused('invalid-input', 'export needs a caller-chosen local folder', emptyReview);
    }
    if (!Array.isArray(input.items)) {
      return refused('invalid-input', 'export needs the selected items as an array', emptyReview);
    }
    if (input.items.length === 0) {
      return refused('empty-selection', 'export refused: no artefacts selected', emptyReview);
    }

    const seen = new Set<string>();
    for (const item of input.items) {
      const id = validItemId(item?.id);
      if (id === null) {
        return refused(
          'invalid-input',
          `export refused: artefact id "${String(item?.id)}" is not a bundle-relative path`,
          emptyReview,
        );
      }
      if (seen.has(id)) {
        return refused('invalid-input', `export refused: duplicate artefact id "${id}"`, emptyReview);
      }
      seen.add(id);
      if (typeof item.content !== 'string') {
        return refused('invalid-input', `export refused: artefact "${id}" has no readable content`, emptyReview);
      }
    }

    const review = reviewPortfolioSelection(input.items, { secrets });
    const byId = new Map(review.items.map((item) => [item.id, item]));

    // Overrides are validated against the review: a typo must fail closed,
    // and a secret can never be overridden (spec: detected secret SHALL
    // never be exported) — attempting it refuses the whole export.
    const overrideById = new Map<string, PortfolioOverrideInput>();
    for (const override of input.overrides ?? []) {
      if (!override || typeof override.id !== 'string' || typeof override.reason !== 'string' || override.reason.trim() === '') {
        return refused('invalid-input', 'export refused: every override needs an id and a reason', review);
      }
      const reviewed = byId.get(override.id);
      if (!reviewed) {
        return refused('invalid-input', `export refused: override names unselected item "${override.id}"`, review);
      }
      if (overrideById.has(override.id)) {
        return refused('invalid-input', `export refused: duplicate override for "${override.id}"`, review);
      }
      if (!reviewed.overridable) {
        return refused(
          'blocked-items',
          `export refused: "${override.id}" contains a detected secret and secrets can never be overridden; nothing written`,
          review,
        );
      }
      if (reviewed.blockKind !== 'private-source') {
        return refused('invalid-input', `export refused: override for "${override.id}" names an item that is not blocked`, review);
      }
      overrideById.set(override.id, override);
    }

    // Any remaining detected secret blocks the export itself (QA-16):
    // nothing is written while a secret-bearing item is selected.
    const secretBlocked = review.items.filter((i) => i.blockKind === 'secret');
    if (secretBlocked.length > 0) {
      const names = secretBlocked.map((i) => i.id).join(', ');
      return refused(
        'blocked-items',
        `export blocked by default: detected secret in ${names}; nothing written`,
        review,
      );
    }

    const at = clock();
    const included: PortfolioManifestIncluded[] = [];
    const excluded: PortfolioManifestExcluded[] = [];
    const overrideRecords: PortfolioOverrideRecord[] = [];
    const attributions: ExportManifestAttribution[] = [];
    const contents = new Map<string, string>();
    for (const item of input.items) {
      const reviewed = byId.get(item.id) as PortfolioReviewItem;
      const override = overrideById.get(item.id);
      if (reviewed.blockKind === 'private-source' && !override) {
        excluded.push({
          id: item.id,
          reason: EXCLUDED_REASON_NOT_OVERRIDDEN,
          blockKind: 'private-source',
          findings: reviewed.findings,
        });
        continue;
      }
      included.push({ id: item.id, level: item.level ?? null, overridden: Boolean(override) });
      contents.set(item.id, item.content);
      if (override) {
        overrideRecords.push({
          id: item.id,
          reason: override.reason,
          at,
          findings: reviewed.findings,
        });
      }
      if (item.attribution) attributions.push(toExportManifestEntry(item.attribution));
    }
    if (included.length === 0) {
      return refused(
        'blocked-items',
        'export blocked by default: every selected item is blocked private source and none was overridden; nothing written',
        review,
      );
    }

    const manifest: PortfolioExportManifest = {
      kind: PORTFOLIO_EXPORT_KIND,
      version: PORTFOLIO_EXPORT_VERSION,
      exportedAt: at,
      included,
      excluded,
      overrides: overrideRecords,
      attributions,
    };

    // Pre-write review is complete; only now does anything touch disk, and
    // only into the caller-chosen folder, only the selected artefacts.
    try {
      mkdirSync(input.folder, { recursive: true });
      for (const entry of included) {
        const dest = join(input.folder, entry.id);
        mkdirSync(dirname(dest), { recursive: true });
        writeFileSync(dest, contents.get(entry.id) ?? '', 'utf8');
      }
      writeFileSync(join(input.folder, MARKDOWN_NAME), renderMarkdown(manifest, contents), 'utf8');
      writeFileSync(join(input.folder, MANIFEST_NAME), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    } catch (err) {
      return refused('write-failed', `export failed while writing into ${input.folder}: ${errText(err)}`, review);
    }

    return { status: 'ok', folder: input.folder, manifest, review };
  }

  return { exportPortfolio };
}
