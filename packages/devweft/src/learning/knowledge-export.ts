// Markdown knowledge export (learning-retention-and-knowledge task 2.3,
// EDU-18; DW-026/DW-023; AC-31; ADR-022/026/035; design D2/D8): local
// Markdown + the portfolio manifest format for learner-selected personal
// knowledge entries only, through the existing shared redactor path — the
// pre-write review and bundle writer are the learning-assessment-portfolio
// export (`reviewPortfolioSelection` / `createPortfolioExporter`), never a
// second redaction implementation. A detected secret blocks its entry
// (listed with the redaction reason, never overridable, never written and
// the whole export refused with nothing written — the portfolio rule);
// provenance is retained as a header in each entry file and in the
// manifest. No network anywhere in this path (ADR-035).
//
// Selected-only is structural, as in portfolio-export.ts: the caller hands
// in exactly the selected entries (26.1/2.2 store readers resolve ids
// upstream); unselected entries are never read into the bundle here.
// This module cannot know the store entry type — tasks 2.1/2.2 are not in
// this base — so it takes the entry shape design D2 fixes and renders it.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LearningAssistance } from './instances.ts';
import { LEARNING_ASSISTANCE_MODES } from './instances.ts';
import { createPortfolioExporter, reviewPortfolioSelection } from './portfolio-export.ts';
import type {
  PortfolioExporterOptions,
  PortfolioExportItem,
  PortfolioExportOutcome,
  PortfolioReview,
} from './portfolio-export.ts';

/** Entry kinds (design D2 / EDU-18) — the closed set. */
export const KNOWLEDGE_KINDS = ['note', 'decision', 'debugging-history', 'command', 'reference'] as const;

export type KnowledgeKind = (typeof KNOWLEDGE_KINDS)[number];

const KIND_SET: ReadonlySet<string> = new Set(KNOWLEDGE_KINDS);
const ASSISTANCE_SET: ReadonlySet<string> = new Set(LEARNING_ASSISTANCE_MODES);

/** Provenance carried by every knowledge entry (design D2): origin,
 *  project/primitive/instance/evidence links, assistance mode, timestamps. */
export interface KnowledgeEntryProvenance {
  origin: string;
  assistanceMode: LearningAssistance;
  projectRef: string;
  instanceRef?: string | null;
  primitiveRef?: string | null;
  evidenceRef?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** One learner knowledge entry as design D2 fixes it (store row shape). */
export interface KnowledgeEntryInput {
  id: string;
  kind: KnowledgeKind;
  title: string;
  body: string;
  provenance: KnowledgeEntryProvenance;
}

/** Normalised provenance as copied into the export manifest. */
export interface KnowledgeManifestProvenance {
  id: string;
  kind: KnowledgeKind;
  origin: string;
  assistanceMode: string;
  projectRef: string;
  instanceRef: string | null;
  primitiveRef: string | null;
  evidenceRef: string | null;
  createdAt: string;
  updatedAt: string;
}

/** A selected entry prepared for the shared export path. `provenance` is
 *  `null` when the entry failed validation, so the export refuses it
 *  fail-closed before anything is written. */
export interface KnowledgeExportItem {
  /** Bundle-relative file id: `<entryId>.md`. */
  id: string;
  /** Entry Markdown: title, provenance header, body. */
  content: string;
  kind: KnowledgeKind | null;
  provenance: KnowledgeEntryProvenance | null;
}

/** The knowledge manifest: the portfolio manifest format plus provenance. */
export interface KnowledgeExportManifest {
  kind: typeof KNOWLEDGE_EXPORT_KIND;
  version: typeof KNOWLEDGE_EXPORT_VERSION;
  exportedAt: string;
  included: Array<{ id: string; overridden: boolean }>;
  excluded: Array<{
    id: string;
    reason: string;
    blockKind: string;
    findings: Array<{ kind: string; line: number }>;
  }>;
  overrides: Array<{ id: string; reason: string; at: string; findings: Array<{ kind: string; line: number }> }>;
  provenance: KnowledgeManifestProvenance[];
}

export type KnowledgeExportRefusalReason = 'invalid-input' | 'empty-selection' | 'blocked-items' | 'write-failed';

/** Outcome of a knowledge export: the manifest, or a refusal with the review. */
export type KnowledgeExportOutcome =
  | { status: 'ok'; folder: string; manifest: KnowledgeExportManifest; review: PortfolioReview }
  | { status: 'refused'; reason: KnowledgeExportRefusalReason; detail: string; review: PortfolioReview };

export interface ExportKnowledgeInput {
  /** Caller-chosen local folder the bundle is written into. */
  folder: string;
  items: readonly KnowledgeExportItem[];
  overrides?: ReadonlyArray<{ id: string; reason: string }> | null;
}

export interface KnowledgeExporterOptions {
  /** Exact secret values registered with the shared redactor (ADR-033). */
  secrets?: readonly string[] | null;
  /** ISO clock for override/manifest timestamps; injected in tests. */
  clock?: () => string;
}

/** The knowledge exporter port. */
export interface KnowledgeExporter {
  exportKnowledge(input: ExportKnowledgeInput): KnowledgeExportOutcome;
}

export const KNOWLEDGE_EXPORT_KIND = 'devweft-knowledge-export' as const;
export const KNOWLEDGE_EXPORT_VERSION = 1 as const;

const FILE_SUFFIX = '.md';

function nonEmpty(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function optionalRef(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

/** Validate + normalise provenance; `null` when any required field is bad. */
function normaliseProvenance(raw: unknown): KnowledgeEntryProvenance | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const origin = nonEmpty(p.origin);
  const assistanceMode = nonEmpty(p.assistanceMode);
  const projectRef = nonEmpty(p.projectRef);
  const createdAt = nonEmpty(p.createdAt);
  const updatedAt = nonEmpty(p.updatedAt);
  if (!origin || !assistanceMode || !ASSISTANCE_SET.has(assistanceMode) || !projectRef || !createdAt || !updatedAt) {
    return null;
  }
  // Optional refs: present-but-malformed fails closed rather than dropping.
  for (const key of ['instanceRef', 'primitiveRef', 'evidenceRef'] as const) {
    const v = p[key];
    if (v !== null && v !== undefined && (typeof v !== 'string' || v.trim() === '')) return null;
  }
  return {
    origin,
    assistanceMode: assistanceMode as LearningAssistance,
    projectRef,
    instanceRef: optionalRef(p.instanceRef),
    primitiveRef: optionalRef(p.primitiveRef),
    evidenceRef: optionalRef(p.evidenceRef),
    createdAt,
    updatedAt,
  };
}

/** Render one entry as Markdown with its provenance header. */
function renderEntryMarkdown(entry: KnowledgeEntryInput, provenance: KnowledgeEntryProvenance): string {
  const lines = [
    `# ${entry.title}`,
    '',
    `- kind: ${entry.kind}`,
    `- origin: ${provenance.origin}`,
    `- assistanceMode: ${provenance.assistanceMode}`,
    `- project: ${provenance.projectRef}`,
  ];
  if (provenance.instanceRef) lines.push(`- instance: ${provenance.instanceRef}`);
  if (provenance.primitiveRef) lines.push(`- primitive: ${provenance.primitiveRef}`);
  if (provenance.evidenceRef) lines.push(`- evidence: ${provenance.evidenceRef}`);
  lines.push(`- createdAt: ${provenance.createdAt}`, `- updatedAt: ${provenance.updatedAt}`, '', entry.body);
  return lines.join('\n');
}

/**
 * Adapt one knowledge entry to the shared portfolio export item. Invalid
 * entries (unknown kind, blank title/body, bad provenance) yield
 * `provenance: null`, which the exporter refuses fail-closed.
 */
export function createKnowledgeExportItem(entry: unknown): KnowledgeExportItem {
  const e = (entry ?? {}) as Partial<KnowledgeEntryInput>;
  const id = typeof e.id === 'string' ? e.id : '';
  const kind = typeof e.kind === 'string' && KIND_SET.has(e.kind) ? (e.kind as KnowledgeKind) : null;
  const provenance = normaliseProvenance(e.provenance);
  const title = nonEmpty(e.title);
  const body = typeof e.body === 'string' ? e.body : null;
  if (!kind || !provenance || !title || body === null) {
    return { id: `${id}${FILE_SUFFIX}`, content: typeof e.body === 'string' ? e.body : '', kind, provenance: null };
  }
  const normalised: KnowledgeEntryInput = { id, kind, title, body, provenance };
  return {
    id: `${id}${FILE_SUFFIX}`,
    content: renderEntryMarkdown(normalised, provenance),
    kind,
    provenance,
  };
}

function toPortfolioItem(item: KnowledgeExportItem): PortfolioExportItem {
  return { id: item.id, content: item.content };
}

function stripSuffix(id: string): string {
  return id.endsWith(FILE_SUFFIX) ? id.slice(0, -FILE_SUFFIX.length) : id;
}

/**
 * Run the shared pre-write review over a knowledge selection (design D8):
 * the portfolio review over the shared redactor, ids mapped back to entry
 * ids. Reads nothing, writes nothing.
 */
export function reviewKnowledgeSelection(
  items: readonly KnowledgeExportItem[],
  options: KnowledgeExporterOptions = {},
): PortfolioReview {
  const review = reviewPortfolioSelection(items.map(toPortfolioItem), options);
  return {
    items: review.items.map((item) => ({ ...item, id: stripSuffix(item.id) })),
  };
}

function refused(reason: KnowledgeExportRefusalReason, detail: string, review: PortfolioReview): KnowledgeExportOutcome {
  return { status: 'refused', reason, detail, review };
}

/** Create the knowledge exporter over the shared portfolio export path. */
export function createKnowledgeExporter(options: KnowledgeExporterOptions = {}): KnowledgeExporter {
  const portfolio = createPortfolioExporter(options);

  function exportKnowledge(input: ExportKnowledgeInput): KnowledgeExportOutcome {
    const emptyReview: PortfolioReview = { items: [] };
    if (!input || typeof input !== 'object') {
      return refused('invalid-input', 'knowledge export needs a folder and selected entries', emptyReview);
    }
    if (typeof input.folder !== 'string' || input.folder.trim() === '') {
      return refused('invalid-input', 'knowledge export needs a caller-chosen local folder', emptyReview);
    }
    if (!Array.isArray(input.items)) {
      return refused('invalid-input', 'knowledge export needs the selected entries as an array', emptyReview);
    }
    if (input.items.length === 0) {
      return refused('empty-selection', 'knowledge export refused: no entries selected', emptyReview);
    }
    // Provenance is mandatory (AC-31): an entry without valid provenance
    // refuses the export before the shared path writes anything.
    for (const item of input.items) {
      if (!item || typeof item !== 'object' || !item.provenance || !item.kind) {
        const name = typeof item?.id === 'string' ? stripSuffix(item.id) : String(item?.id);
        return refused(
          'invalid-input',
          `knowledge export refused: entry "${name}" has no valid provenance`,
          reviewKnowledgeSelection(input.items.filter((i) => i && typeof i === 'object'), options),
        );
      }
    }

    const overrides = (input.overrides ?? []).map((o) => ({ id: `${o.id}${FILE_SUFFIX}`, reason: o.reason }));
    const outcome: PortfolioExportOutcome = portfolio.exportPortfolio({
      folder: input.folder,
      items: input.items.map(toPortfolioItem),
      overrides,
    });
    if (outcome.status === 'refused') {
      return {
        status: 'refused',
        reason: outcome.reason,
        detail: outcome.detail,
        review: { items: outcome.review.items.map((item) => ({ ...item, id: stripSuffix(item.id) })) },
      };
    }

    const provenanceByFileId = new Map<string, KnowledgeManifestProvenance>();
    for (const item of input.items) {
      const p = item.provenance as KnowledgeEntryProvenance;
      provenanceByFileId.set(item.id, {
        id: stripSuffix(item.id),
        kind: item.kind as KnowledgeKind,
        origin: p.origin,
        assistanceMode: p.assistanceMode,
        projectRef: p.projectRef,
        instanceRef: p.instanceRef ?? null,
        primitiveRef: p.primitiveRef ?? null,
        evidenceRef: p.evidenceRef ?? null,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      });
    }
    const manifest: KnowledgeExportManifest = {
      kind: KNOWLEDGE_EXPORT_KIND,
      version: KNOWLEDGE_EXPORT_VERSION,
      exportedAt: outcome.manifest.exportedAt,
      included: outcome.manifest.included.map((i) => ({ id: stripSuffix(i.id), overridden: i.overridden })),
      excluded: outcome.manifest.excluded.map((e) => ({
        id: stripSuffix(e.id),
        reason: e.reason,
        blockKind: e.blockKind,
        findings: e.findings,
      })),
      overrides: outcome.manifest.overrides.map((o) => ({
        id: stripSuffix(o.id),
        reason: o.reason,
        at: o.at,
        findings: o.findings,
      })),
      provenance: outcome.manifest.included
        .map((i) => provenanceByFileId.get(i.id))
        .filter((p): p is KnowledgeManifestProvenance => p !== undefined),
    };
    // Rewrite the on-disk manifest in the knowledge shape (the portfolio
    // writer already wrote its own manifest.json in place), and rename
    // its portfolio.md index to knowledge.md so the bundle is
    // self-describing. The index body is the portfolio renderer's output
    // (already redaction-reviewed); only its heading changes.
    writeFileSync(join(input.folder, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    const portfolioIndex = join(input.folder, 'portfolio.md');
    const knowledgeIndex = join(input.folder, 'knowledge.md');
    const indexText = readFileSync(portfolioIndex, 'utf8').replace('# Portfolio export', '# Knowledge export');
    writeFileSync(knowledgeIndex, indexText, 'utf8');
    rmSync(portfolioIndex, { force: true });

    return { status: 'ok', folder: outcome.folder, manifest, review: outcome.review };
  }

  return { exportKnowledge };
}
