// Model catalogue view-model (R-N04, DW-005/DW-021; ADR-021): pure row
// building over `GET /v1/models` + `GET /v1/overlay`, with price class
// and eligibility mirroring the pure server rules in
// `packages/devweft/src/models/index.ts` (`priceClass`, `eligible`).
// The server stays authoritative for role assignment; the catalogue
// check here is the worker role under free-only spend, labelled as
// such. Missing or partial cost is `unknown` — rendered as paid,
// never free (ADR-021).

/** One catalogue model as `GET /v1/models` returns it. */
export interface CatalogueModelView {
  provider: string;
  model: string;
  /** models.dev-shaped entry (cost, limit, tool_call, reasoning, …). */
  entry: Record<string, unknown>;
  /** Reviewed-overlay access class covering this model, or null. */
  overlayAccess: string | null;
  /** Reviewed-overlay training statement; null when unstated. */
  overlayTrains: boolean | null;
  /** Where the row came from (`snapshot` today). */
  source: string;
}

/** One stored overlay row as `GET /v1/overlay` returns it. */
export interface OverlayRowView {
  provider: string;
  model: string | null;
  access: string;
  trainsOnPrompts?: boolean | undefined;
  verifiedBy?: string | undefined;
  source: string;
}

export type PriceClass = 'free' | 'paid' | 'unknown';

/** Cost slice of a catalogue entry. */
interface EntryCost {
  input?: unknown;
  output?: unknown;
}

function entryCost(entry: Record<string, unknown>): EntryCost | undefined {
  const cost = entry.cost;
  return typeof cost === 'object' && cost !== null && !Array.isArray(cost)
    ? (cost as EntryCost)
    : undefined;
}

function entryContext(entry: Record<string, unknown>): number {
  const limit = entry.limit;
  if (typeof limit === 'object' && limit !== null && !Array.isArray(limit)) {
    const ctx = (limit as { context?: unknown }).context;
    return typeof ctx === 'number' && Number.isFinite(ctx) ? ctx : 0;
  }
  return 0;
}

/**
 * Price class of one model — the server's `priceClass` rule: `local`
 * access is free even with no price data; both costs stated and zero
 * is free; any positive stated cost is paid; missing or partial cost
 * is `unknown`.
 */
export function priceClassOf(view: CatalogueModelView): PriceClass {
  if (view.overlayAccess === 'local') return 'free';
  const cost = entryCost(view.entry);
  if (cost === undefined || typeof cost.input !== 'number' || typeof cost.output !== 'number') return 'unknown';
  return cost.input === 0 && cost.output === 0 ? 'free' : 'paid';
}

/** Price-class label: unknown price reads as paid (ADR-021). */
export function priceClassLabel(price: PriceClass): string {
  if (price === 'unknown') return 'paid (unknown price)';
  return price;
}

const AUTHORISED_ACCESS = new Set(['local', 'api-key', 'free-tier', 'subscription-cli']);

/**
 * Eligibility reasons for the catalogue check (worker role, free-only
 * spend, minContext 0, no training consent recorded): mirrors the
 * server's `eligible()` reason order for the facts the catalogue and
 * overlay carry. Empty = eligible.
 */
export function eligibleReasons(view: CatalogueModelView): string[] {
  const reasons: string[] = [];
  const access = view.overlayAccess ?? undefined;
  if (!AUTHORISED_ACCESS.has(access ?? '')) reasons.push('access-unverified');
  const price = priceClassOf(view);
  if (price === 'paid') reasons.push('spend-paid');
  else if (price === 'unknown') reasons.push('spend-unknown');
  if (view.entry.tool_call !== true) reasons.push('no-tool-calls');
  if (entryContext(view.entry) < 0) reasons.push('context-too-small');
  // Unstated training on a free tier counts as may-train (server rule).
  const mayTrain = view.overlayTrains ?? access === 'free-tier';
  if (mayTrain) reasons.push('training-consent-missing');
  return reasons;
}

/** One rendered catalogue row. */
export interface CatalogueRow {
  provider: string;
  model: string;
  priceClass: PriceClass;
  eligible: boolean;
  reasons: string[];
  toolSupport: 'yes' | 'no' | 'unknown';
  source: string;
  access: string | null;
}

/** Build one catalogue row from a model view. */
export function catalogueRow(view: CatalogueModelView): CatalogueRow {
  const reasons = eligibleReasons(view);
  const tool = view.entry.tool_call;
  return {
    provider: view.provider,
    model: view.model,
    priceClass: priceClassOf(view),
    eligible: reasons.length === 0,
    reasons,
    toolSupport: tool === true ? 'yes' : tool === false ? 'no' : 'unknown',
    source: view.source,
    access: view.overlayAccess,
  };
}

/** Build all catalogue rows (order preserved). */
export function catalogueRows(views: readonly CatalogueModelView[]): CatalogueRow[] {
  return views.map(catalogueRow);
}

export interface CatalogueFilter {
  freeOnly: boolean;
  eligibleOnly: boolean;
}

/** Apply the catalogue filters (free-only excludes unknown price). */
export function filterCatalogueRows(rows: readonly CatalogueRow[], filter: CatalogueFilter): CatalogueRow[] {
  return rows.filter((r) => {
    if (filter.freeOnly && r.priceClass !== 'free') return false;
    if (filter.eligibleOnly && !r.eligible) return false;
    return true;
  });
}

/**
 * Join catalogue models with reviewed-overlay rows: a per-model row
 * beats a provider-wide one (the loader's own precedence). Overlay
 * rows with no catalogue model are kept as their own rows so reviewed
 * entries never silently disappear.
 */
export function withOverlayAccess(
  models: readonly { provider: string; model: string; entry: Record<string, unknown> }[],
  overlay: readonly OverlayRowView[],
): CatalogueModelView[] {
  const byKey = new Map<string, OverlayRowView>();
  for (const row of overlay) {
    if (row.model !== null) byKey.set(`${row.provider}/${row.model}`, row);
  }
  const providerWide = new Map<string, OverlayRowView>();
  for (const row of overlay) {
    if (row.model === null && !providerWide.has(row.provider)) providerWide.set(row.provider, row);
  }
  const covered = new Set<string>();
  const views: CatalogueModelView[] = models.map((m) => {
    const exact = byKey.get(`${m.provider}/${m.model}`);
    const wide = exact ?? providerWide.get(m.provider);
    if (wide) covered.add(`${wide.provider}/${wide.model ?? ''}`);
    return {
      provider: m.provider,
      model: m.model,
      entry: m.entry,
      overlayAccess: wide?.access ?? null,
      overlayTrains: wide?.trainsOnPrompts ?? null,
      source: 'snapshot',
    };
  });
  for (const row of overlay) {
    const key = `${row.provider}/${row.model ?? ''}`;
    if (covered.has(key)) continue;
    // Provider-wide rows already applied to ≥1 model are covered; a
    // provider-wide row with no models still surfaces once, keyed by
    // provider with an empty model label — the view shows it plainly.
    covered.add(key);
    views.push({
      provider: row.provider,
      model: row.model ?? '',
      entry: {},
      overlayAccess: row.access,
      overlayTrains: row.trainsOnPrompts ?? null,
      source: `overlay (${row.source})`,
    });
  }
  return views;
}

// --- Reviewed overlay entry form (ADR-041 decision 3; M9-05) ----------

/** Access classes the overlay loader authorises (overlay.ts). */
export const OVERLAY_ACCESS_CLASSES = ['local', 'api-key', 'free-tier', 'subscription-cli'] as const;

export interface OverlayFormInput {
  provider: string;
  model: string;
  access: string;
  toolCall: boolean;
  trainsOnPrompts: boolean;
  costInput: string;
  costOutput: string;
  context: string;
  evidence: string;
}

export type OverlayFormIssues = Partial<Record<keyof OverlayFormInput, string>>;

function parseCostField(raw: string): number | undefined | 'invalid' {
  const trimmed = raw.trim();
  if (trimmed === '') return undefined;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? n : 'invalid';
}

/**
 * Validate the overlay form with the loader's entry rules
 * (`validateOverlayEntry`): provider/model/access/evidence non-empty,
 * access in the authorised set, costs finite ≥ 0, context a positive
 * integer. Returns per-field issues (empty object = valid) so the
 * form shows them inline before any request is sent.
 */
export function validateOverlayForm(form: OverlayFormInput): OverlayFormIssues {
  const issues: OverlayFormIssues = {};
  if (form.provider.trim() === '') issues.provider = 'Provider is required.';
  if (form.model.trim() === '') issues.model = 'Model is required.';
  if (!(OVERLAY_ACCESS_CLASSES as readonly string[]).includes(form.access)) {
    issues.access = `Access must be one of: ${OVERLAY_ACCESS_CLASSES.join(', ')}.`;
  }
  if (parseCostField(form.costInput) === 'invalid') issues.costInput = 'Cost must be a finite number ≥ 0 (blank = unstated).';
  if (parseCostField(form.costOutput) === 'invalid') issues.costOutput = 'Cost must be a finite number ≥ 0 (blank = unstated).';
  const ctxRaw = form.context.trim();
  if (ctxRaw !== '') {
    const ctx = Number(ctxRaw);
    if (!Number.isInteger(ctx) || ctx <= 0) issues.context = 'Context must be a positive integer.';
  }
  if (form.evidence.trim() === '') issues.evidence = 'Evidence is required — it is stored with the entry.';
  return issues;
}

/**
 * The exact POST body for `POST /v1/overlay/entries` (mirrors the
 * `devweft overlay add` CLI): the entry mirrors the loader shape and
 * the confirmation attests the evidence was reviewed. The server
 * re-stamps reviewedBy/reviewedAt from the confirmation and its clock.
 */
export function overlayEntryBody(form: OverlayFormInput): {
  entry: Record<string, unknown>;
  confirmation: { reviewedBy: string; acknowledged: boolean; evidence: string };
} {
  const entry: Record<string, unknown> = {
    provider: form.provider.trim(),
    model: form.model.trim(),
    access: form.access,
    toolCall: form.toolCall === true,
    trainsOnPrompts: form.trainsOnPrompts === true,
    reviewedBy: 'owner',
    reviewedAt: new Date().toISOString(),
    evidence: form.evidence.trim(),
  };
  const costInput = parseCostField(form.costInput);
  const costOutput = parseCostField(form.costOutput);
  if (costInput !== undefined || costOutput !== undefined) {
    entry.cost = {
      ...(costInput !== undefined ? { input: costInput } : {}),
      ...(costOutput !== undefined ? { output: costOutput } : {}),
    };
  }
  const ctxRaw = form.context.trim();
  if (ctxRaw !== '') {
    const ctx = Number(ctxRaw);
    if (Number.isInteger(ctx) && ctx > 0) entry.limit = { context: ctx };
  }
  return {
    entry,
    confirmation: { reviewedBy: 'owner', acknowledged: true, evidence: form.evidence.trim() },
  };
}

/** The scheduler's own verdict for one allowed runner (`GET /v1/model-verdicts`). */
export interface ModelVerdictView {
  provider: string;
  model: string;
  eligible: boolean;
  reasons: string[];
  toolCall?: boolean;
}

/** The scheduler's verdict replaces the catalogue-only check for the models it covers (U13). */
export function withVerdicts(rows: readonly CatalogueRow[], verdicts: readonly ModelVerdictView[]): CatalogueRow[] {
  const byKey = new Map(verdicts.map((v) => [`${v.provider}/${v.model}`, v] as const));
  return rows.map((row) => {
    const v = byKey.get(`${row.provider}/${row.model}`);
    if (!v) return row;
    return { ...row, eligible: v.eligible, reasons: [...v.reasons], ...(v.toolCall === true ? { toolCall: true } : {}) };
  });
}
