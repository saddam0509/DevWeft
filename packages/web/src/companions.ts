// Design companions view-model (R-P01j, DW-025; ADR-021/028; brief
// QA-06/QA-07; change design-companions task 4.1): pure helpers over the
// read-only `GET /v1/design-companions*` seam (tasks 3.0–3.2). The panel
// joins the catalogue with per-companion probe verdicts, labels unknown
// cost as paid (ADR-021), names the eligible-route refusal with its
// alternatives (QA-07), and always offers the manual route (QA-06).
// This module fetches nothing and launches nothing — the API client in
// api.ts owns the GETs; launch and MCP connection stay behind their
// existing explicit-action / specialist gates server-side.

import { tildePath } from './settings.ts';

/** One catalogue row as `GET /v1/design-companions` returns it. */
export interface CompanionCatalogueRow {
  id: string;
  name: string;
  licence: string;
  costClass: string;
  role: string;
  isDefault: boolean;
  mayBePaid: boolean;
  label: string;
  builtIn: boolean;
}

/** One probe evidence entry as `GET /v1/design-companions/:id/detect` returns it. */
export interface CompanionEvidenceView {
  kind: string;
  target: string;
  detail: string;
}

/** One detection as the detect route returns it. Verdict stays a string:
 *  unknown server values render verbatim, never guessed into a state. */
export interface CompanionDetectionView {
  companionId: string;
  verdict: string;
  evidence: CompanionEvidenceView[];
  version?: string | undefined;
  smokeTest?: { ok: boolean; detail: string } | undefined;
}

/** Owner-run install guidance as the guidance route returns it (task 2.3). */
export interface CompanionGuidanceView {
  companionId: string;
  title: string;
  steps: string[];
  licenceLine: string;
  sourceUrl: string;
  warnings: string[];
}

/** Display names for the bundled catalogue (route-refusal copy only). */
const COMPANION_NAMES: Record<string, string> = {
  opendesign: 'OpenDesign',
  excalidraw: 'Excalidraw',
  penpot: 'Penpot',
  'open-codesign': 'Open CoDesign',
  pencil: 'Pencil.dev',
  mermaid: 'Mermaid',
};

/** Free companions named as eligible alternatives (QA-07; mirrors the
 *  server gate's listDesignCompanions free set — display text only). */
const FREE_COMPANION_NAMES = ['OpenDesign', 'Excalidraw', 'Penpot', 'Open CoDesign'];

/** Companions whose catalogue entry declares an MCP server (task 3.2). */
const MCP_COMPANION_IDS: ReadonlySet<string> = new Set(['penpot', 'pencil']);

/** The MCP note shown for a companion with a catalogue MCP declaration. */
export const COMPANION_MCP_NOTE = 'MCP via the specialist approval gate, per task — off by default';

/** Importable manual-route extensions (mirrors companions/manual.ts). */
export const MANUAL_IMPORT_FORMATS: readonly string[] = [
  '.bmp', '.excalidraw', '.gif', '.jpeg', '.jpg', '.mermaid', '.mmd',
  '.pen', '.penpot', '.png', '.svg', '.webp',
];

/** Honest cost line: unknown price reads "may be paid" (ADR-021). */
export function companionCostLine(row: Pick<CompanionCatalogueRow, 'licence' | 'costClass' | 'mayBePaid'>): string {
  if (row.mayBePaid || row.costClass === 'paid' || row.costClass === 'unknown') {
    return row.licence.toLowerCase() === 'proprietary'
      ? 'proprietary · may be paid'
      : `${row.licence} · may be paid`;
  }
  switch (row.costClass) {
    case 'free-local':
      return `${row.licence} · free, local`;
    case 'free-byok':
      return `${row.licence} · bring your own model`;
    default:
      return `${row.licence} · free`;
  }
}

function shortEvidence(detail: string): string {
  return detail.replace(/^(unknown|not-found|found):\s*/i, '');
}

/** One-line probe verdict for display. Absent detection reads "Not checked
 *  yet" — the panel never guesses a verdict it has not fetched. */
export function companionVerdictLine(
  row: Pick<CompanionCatalogueRow, 'builtIn'>,
  detection: CompanionDetectionView | undefined,
): string {
  if (row.builtIn) return 'Built in';
  if (detection === undefined) return 'Not checked yet';
  switch (detection.verdict) {
    case 'found': {
      const v = detection.version;
      return v !== undefined && v !== '' ? `Found · ${v.startsWith('v') ? v : `v${v}`}` : 'Found';
    }
    case 'not-found':
      return 'Not found';
    case 'unknown': {
      const first = detection.evidence[0]?.detail;
      return first !== undefined && first !== '' ? `Unknown — ${shortEvidence(first)}` : 'Unknown';
    }
    default:
      return detection.verdict;
  }
}

/** Evidence text joined for display (targets + details, inert text). */
export function companionEvidenceText(detection: CompanionDetectionView | undefined): string {
  if (detection === undefined || detection.evidence.length === 0) return '';
  return detection.evidence.map((e) => tildePath(`${e.target} — ${e.detail}`)).join('; ');
}

/** The one reason worth showing beside the verdict; the rest stays on demand. */
export function companionReason(detection: CompanionDetectionView | undefined): string {
  if (detection === undefined || detection.verdict === 'unknown') return '';
  if (detection.verdict === 'found') {
    const hit = detection.evidence.find((e) => /^found:/i.test(e.detail));
    return hit === undefined ? '' : tildePath(shortEvidence(hit.detail));
  }
  const refused = detection.evidence.find((e) => /connection refused/i.test(e.detail));
  if (refused !== undefined) return `nothing listening on ${refused.target.replace(/^https?:\/\//, '')}`;
  const first = detection.evidence[0];
  return first === undefined ? '' : tildePath(`${shortEvidence(first.detail)} (${first.target})`);
}

/** One catalogue row joined with its probe state for the panel. */
export interface CompanionSummaryRow {
  row: CompanionCatalogueRow;
  id: string;
  name: string;
  detection: CompanionDetectionView | undefined;
  verdictLine: string;
  evidenceText: string;
}

/** Join catalogue rows (already in server order) with probe detections. */
export function companionsSummary(
  rows: readonly CompanionCatalogueRow[],
  detections: Record<string, CompanionDetectionView>,
): CompanionSummaryRow[] {
  return rows.map((row) => {
    const detection = detections[row.id];
    return {
      row,
      id: row.id,
      name: row.name,
      detection,
      verdictLine: companionVerdictLine(row, detection),
      evidenceText: companionEvidenceText(detection),
    };
  });
}

/**
 * Launch / MCP capability derived from catalogue + detection only (the
 * panel is read-only: it displays state, it never launches or connects).
 * Launch is offered only for an explicitly-actionable companion — detected
 * (found or unknown, never conclusively not-found) and not built in; the
 * server gate still decides at launch time (task 3.1). MCP state mirrors
 * the catalogue declarations gated by the specialist gate (task 3.2).
 */
export function companionCapabilities(
  row: CompanionCatalogueRow,
  detection: CompanionDetectionView | undefined,
): { canLaunch: boolean; hasMcp: boolean; mcpNote: string | null } {
  const hasMcp = MCP_COMPANION_IDS.has(row.id);
  const canLaunch = !row.builtIn && detection !== undefined && detection.verdict !== 'not-found';
  return { canLaunch, hasMcp, mcpNote: hasMcp ? COMPANION_MCP_NOTE : null };
}

/**
 * Eligible-route refusal copy (QA-07): a may-be-paid companion's model
 * route is refused before dispatch, with the eligible alternatives named.
 * A free companion carries no refusal (`null`).
 */
export function routeRefusalCopy(input: {
  id: string;
  name?: string | undefined;
  mayBePaid: boolean;
}): { title: string; detail: string; alternatives: string[] } | null {
  if (!input.mayBePaid) return null;
  const name = input.name ?? COMPANION_NAMES[input.id] ?? input.id;
  const alternatives = [
    ...FREE_COMPANION_NAMES.filter((n) => n !== name).map((n) => `Use ${n}, a free companion`),
    'Use Mermaid, the built-in free diagram route',
    'Import exported design files (PNG, SVG, .excalidraw, .penpot) manually',
  ];
  return {
    title: `${name} may be paid`,
    detail:
      'The model route is unknown or unverifiable, so dispatch is refused before any request is sent. ' +
      'Unknown cost counts as paid (ADR-021); a paid route needs explicit permission in config.',
    alternatives: [...new Set(alternatives)],
  };
}

/**
 * What the manual route offers (QA-06): import of exported files plus
 * Mermaid, always. With no companion found the status says so plainly
 * ("No companion found"); Mermaid stays offered either way.
 */
export function manualRouteCopy(detections: readonly CompanionDetectionView[]): {
  status: string;
  message: string;
  importFormats: readonly string[];
  mermaid: { id: string; name: string; available: true; alwaysOffered: true };
} {
  const anyFound = detections.some((d) => d.verdict === 'found');
  return {
    status: anyFound ? 'Manual route available' : 'No companion found',
    message: anyFound
      ? 'You can also import exported design files (PNG, SVG, .excalidraw, .penpot) or use Mermaid diagrams.'
      : 'No design companion found. Import exported design files (PNG, SVG, .excalidraw, .penpot) or use Mermaid diagrams — no install is started.',
    importFormats: MANUAL_IMPORT_FORMATS,
    mermaid: { id: 'mermaid', name: 'Mermaid', available: true, alwaysOffered: true },
  };
}
