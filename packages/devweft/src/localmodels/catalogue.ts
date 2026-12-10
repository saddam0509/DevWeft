// Catalogue-derived local-model candidate data (DW-018, ADR-021): runtime
// compatibility, tool-call support, context limit, size and licence read from
// provider-catalogue data through the public `models/` and `catalogue/` ports
// only. Catalogue entries are untrusted JSON: only the defined camelCase leaf
// fields are read, wrong-typed or absent values are unknown — never support.
// The download offer is a pure value: it never downloads anything.
import type { Candidate, ModelEntry } from '../models/index.ts';
import type { CatalogueSnapshotRow } from '../store/index.ts';
import { estimateFit } from './fit.ts';
import type { FitEstimate, FitInput } from './fit.ts';

/** Tool-call support as stated by catalogue data; absence is unknown, never supported. */
export type ToolSupport = 'supported' | 'unsupported' | 'unknown';

/** A local-model candidate enriched with catalogue data and the fit inputs. */
export interface LocalCandidateView {
  provider: string;
  model: string;
  /** Runtime compatibility from catalogue data, or 'unknown' when unstated. */
  runtime: string;
  toolSupport: ToolSupport;
  /** Context limit in tokens from the catalogue entry, when stated as a number. */
  contextTokens?: number;
  /** Download size in MB from catalogue data, when stated. */
  downloadSizeMb?: number;
  /** Licence from catalogue data, or 'unknown' when unstated. */
  licence: string;
  fitInput: FitInput;
  /** The eligibility candidate, when the caller supplied one. */
  candidate?: Candidate;
}

/** What builds a {@link LocalCandidateView}: catalogue row, candidate, or both. */
export interface LocalModelCandidateInput {
  provider: string;
  model: string;
  /** Catalogue entry fields (models.dev-shaped). */
  entry?: ModelEntry | undefined;
  /** Stored catalogue snapshot row for this provider/model (catalogue/ port). */
  snapshotRow?: CatalogueSnapshotRow;
  /** Existing eligibility candidate; its entry wins over the snapshot row. */
  candidate?: Candidate;
  fitInput: FitInput;
}

function finiteNumber(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined;
}

function nonEmptyString(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim().length > 0 ? v : undefined;
}

function entryOf(input: LocalModelCandidateInput): Record<string, unknown> {
  if (input.candidate) return input.candidate.entry as Record<string, unknown>;
  if (input.entry) return input.entry as Record<string, unknown>;
  if (input.snapshotRow) return input.snapshotRow.entry as Record<string, unknown>;
  return {};
}

/**
 * Build the display view for one local-model candidate from catalogue data.
 * Missing or wrong-typed values are shown as unknown, never as supported;
 * snake_case lookalikes are not read.
 */
export function buildLocalCandidate(input: LocalModelCandidateInput): LocalCandidateView {
  const entry = entryOf(input);
  const tool = entry['tool_call'];
  const toolSupport: ToolSupport = tool === true ? 'supported' : tool === false ? 'unsupported' : 'unknown';
  const limit = entry['limit'];
  const context = limit && typeof limit === 'object' ? finiteNumber((limit as Record<string, unknown>)['context']) : undefined;
  const licence = nonEmptyString(entry['licence']) ?? nonEmptyString(entry['license']) ?? 'unknown';
  const view: LocalCandidateView = {
    provider: input.provider,
    model: input.model,
    runtime: nonEmptyString(entry['runtime']) ?? 'unknown',
    toolSupport,
    licence,
    fitInput: input.fitInput,
  };
  if (context !== undefined) view.contextTokens = context;
  const downloadSizeMb = finiteNumber(entry['downloadSizeMb']);
  if (downloadSizeMb !== undefined) view.downloadSizeMb = downloadSizeMb;
  if (input.candidate) view.candidate = input.candidate;
  return view;
}

/**
 * Weights-only download size in MB: the weights estimate plus 4% per-file
 * overhead. The KV cache is deliberately excluded — it is computed at run
 * time, never downloaded.
 */
export function weightsDownloadSizeMb(fitInput: FitInput): number {
  const weightsMb = (fitInput.paramsB * 1e9 * fitInput.quantBits) / 8 / 1e6;
  return weightsMb * 1.04;
}

/** A model download offer: size and licence shown, approval always required. */
export interface LocalModelDownloadOffer {
  kind: 'model-download';
  provider: string;
  model: string;
  /** Download size in MB, or undefined when neither catalogue nor weights state it. */
  sizeMb?: number;
  sizeSource: 'catalogue' | 'weights-estimate' | 'unknown';
  /** Licence from catalogue data, or 'unknown' when unstated. */
  licence: string;
  /** Always true: downloading needs user approval (DW-018, DW-016). */
  needsApproval: true;
}

/**
 * Build the download offer for a candidate. Pure value construction: this
 * function performs no I/O and downloads nothing, whichever answer the user
 * gives later. Size prefers catalogue data, falls back to the weights-only
 * download size, and is otherwise unknown — never invented.
 */
export function downloadOffer(view: LocalCandidateView): LocalModelDownloadOffer {
  const offer: LocalModelDownloadOffer = {
    kind: 'model-download',
    provider: view.provider,
    model: view.model,
    sizeSource: 'unknown',
    licence: view.licence,
    needsApproval: true,
  };
  if (view.downloadSizeMb !== undefined) {
    offer.sizeMb = view.downloadSizeMb;
    offer.sizeSource = 'catalogue';
  } else if (Number.isFinite(view.fitInput.paramsB) && view.fitInput.paramsB > 0 && Number.isFinite(view.fitInput.quantBits) && view.fitInput.quantBits > 0) {
    offer.sizeMb = weightsDownloadSizeMb(view.fitInput);
    offer.sizeSource = 'weights-estimate';
  }
  return offer;
}

/** Estimate the fit for a candidate against a device profile. */
export function estimateCandidateFit(view: LocalCandidateView, profile: Parameters<typeof estimateFit>[1]): FitEstimate {
  return estimateFit(view.fitInput, profile);
}
