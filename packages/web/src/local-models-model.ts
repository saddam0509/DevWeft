// Settings › Local models model (R-N05, DW-018; ADR-021/023/019): pure
// parsing of `GET /v1/local-models` rows. A model is recommended only
// when it fits this device AND is eligible — the client re-derives that
// from fit + reasons instead of trusting the server flag blindly, so a
// does-not-fit or ineligible row can never render as recommended.
export type LocalFit = 'fits-gpu' | 'fits-cpu-slow' | 'does-not-fit' | 'unknown';

export interface LocalModelRowView {
  provider: string;
  model: string;
  fit: LocalFit;
  requiredMb: number | null;
  quantBits: number | null;
  contextTokens: number | null;
  toolSupport: 'supported' | 'unsupported' | 'unknown';
  recommended: boolean;
  reasons: readonly string[];
  offerSizeMb: number | null;
  licence: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function finiteNumberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** Parse a `GET /v1/local-models` body; null when malformed. */
export function parseLocalModels(value: unknown): readonly LocalModelRowView[] | null {
  if (!isRecord(value)) return null;
  if (!Array.isArray(value.recommendations)) return null;
  const rows: LocalModelRowView[] = [];
  for (const r of value.recommendations) {
    if (!isRecord(r)) return null;
    if (typeof r.provider !== 'string' || r.provider === '') return null;
    if (typeof r.model !== 'string' || r.model === '') return null;
    const fit: LocalFit =
      r.fit === 'fits-gpu' || r.fit === 'fits-cpu-slow' || r.fit === 'does-not-fit' ? r.fit : 'unknown';
    const toolSupport: LocalModelRowView['toolSupport'] =
      r.toolSupport === 'supported' || r.toolSupport === 'unsupported' ? r.toolSupport : 'unknown';
    const offer = isRecord(r.offer) ? r.offer : null;
    rows.push({
      provider: r.provider,
      model: r.model,
      fit,
      requiredMb: finiteNumberOrNull(r.requiredMb),
      quantBits: finiteNumberOrNull(r.quantBits),
      contextTokens: finiteNumberOrNull(r.contextTokens),
      toolSupport,
      recommended: r.recommended === true,
      reasons: Array.isArray(r.reasons) ? r.reasons.filter((x): x is string => typeof x === 'string') : [],
      offerSizeMb: offer !== null ? finiteNumberOrNull(offer.sizeMb) : null,
      licence: offer !== null && typeof offer.licence === 'string' ? offer.licence : 'unknown',
    });
  }
  return rows;
}

/**
 * Recommended only when the fit is not does-not-fit/unknown AND there are
 * no eligibility reasons — fit never bypasses eligibility (ADR-021).
 */
export function isRecommended(row: LocalModelRowView): boolean {
  return row.fit !== 'does-not-fit' && row.fit !== 'unknown' && row.reasons.length === 0;
}

function formatInt(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

/** One-line "why" for a row: fit, required memory, and ineligibility reasons. */
export function whyLine(row: LocalModelRowView): string {
  const parts: string[] = [];
  if (row.fit === 'fits-gpu') parts.push('fits this device on GPU');
  else if (row.fit === 'fits-cpu-slow') parts.push('fits this device on CPU (slow)');
  else if (row.fit === 'does-not-fit') parts.push('does not fit this device');
  else parts.push('fit unknown');
  if (row.requiredMb !== null) parts.push(`needs ${formatInt(row.requiredMb)} MB`);
  if (row.reasons.length > 0) parts.push(`not eligible: ${row.reasons.join(', ')}`);
  return parts.join(' · ');
}

/** Fit cell word — never colour alone. */
export function fitWord(row: LocalModelRowView): string {
  switch (row.fit) {
    case 'fits-gpu': return 'Fits GPU';
    case 'fits-cpu-slow': return 'Fits CPU (slow)';
    case 'does-not-fit': return 'Does not fit';
    default: return 'Unknown';
  }
}

/** R-N05 review correction 4: shown when no local-access model remains. */
export const LOCAL_MODELS_NONE_FOUND =
  'No local models found. Install one with your local server (for example Ollama or LM Studio), then it appears here.';

export const LOCAL_MODELS_INSTALL_NOTE =
  'DevWeft never installs automatically. Downloading a model needs your explicit owner approval first.';

export const LOCAL_MODELS_INSTALL_HOW =
  'To install a model yourself, use your local server, for example `ollama pull <model>` (Ollama) or download weights in LM Studio, then approve the provider/model in the reviewed overlay if you want DevWeft to use it.';
