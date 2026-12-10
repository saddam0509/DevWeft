// Local model memory-fit estimate (DW-018, ADR-021, ADR-023): weights plus KV
// cache plus a stated runtime overhead, classified against free VRAM then free
// RAM from an injectable probe. Pure and deterministic: no I/O, no network, no
// GPU tool is executed by this module. Formula and defaults from the archived
// device-local-models design; values that cannot be read stay unknown.
import { freemem } from 'node:os';

/** Conservative KV-cache default when the per-token size is unknown: 0.5 MB/token. */
export const DEFAULT_KV_BYTES_PER_TOKEN = 500000;

/** Flat stated runtime overhead (MB) when the caller does not state one. */
export const DEFAULT_OVERHEAD_MB = 596;

/** Assumption text recorded when the KV default is substituted. */
export const KV_DEFAULT_ASSUMPTION = 'kvBytesPerToken unknown; defaulted to 0.5 MB/token';

/** Assumption text recorded when the overhead default is substituted. */
export const OVERHEAD_DEFAULT_ASSUMPTION = `runtime overhead defaulted to ${DEFAULT_OVERHEAD_MB} MB`;

/** Fit input: model size and quantisation, requested context, optional KV facts. */
export interface FitInput {
  /** Parameters in billions. Must be a finite number > 0; never inferred from a name. */
  paramsB: number;
  /** Weight bits per parameter (e.g. 4, 8). Must be a finite number > 0. */
  quantBits: number;
  /** Requested context tokens. Finite, >= 0. */
  contextTokens: number;
  /** Transformer layer count, when the catalogue states it. */
  layers?: number;
  /** KV-cache bytes per token, when genuinely known (requires layers — see estimateFit). */
  kvBytesPerToken?: number;
  /** Stated runtime overhead in MB; defaults to DEFAULT_OVERHEAD_MB. */
  overheadMb?: number;
}

/** Device memory reading. `freeVramMb: null` means VRAM could not be read. */
export interface DeviceProfile {
  freeVramMb: number | null;
  freeRamMb: number;
}

/**
 * Injectable device-memory probe. Each reading may be synchronous or return a
 * promise; `undefined` means the value could not be read and stays unknown —
 * it is never guessed or treated as zero.
 */
export interface DeviceProbe {
  freeRamMb(): number | undefined | Promise<number | undefined>;
  freeVramMb(): number | undefined | Promise<number | undefined>;
}

/** Result of a fit estimate: the breakdown, the class, and every substitution made. */
export interface FitEstimate {
  /** Total required memory in MB (1 MB = 1e6 bytes): weights + KV + overhead. */
  requiredMb: number;
  weightsMb: number;
  kvMb: number;
  overheadMb: number;
  /** MB per token actually used for the KV cache. */
  kvBytesPerToken: number;
  fit: 'fits-gpu' | 'does-not-fit' | 'fits-cpu-slow';
  assumptions: string[];
}

/** Thrown when a fit input or profile is malformed; never a silent estimate. */
export class LocalModelInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LocalModelInputError';
  }
}

function finiteNonNegative(name: string, value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new LocalModelInputError(`${name} must be a finite non-negative number, got ${String(value)}`);
  }
  return value;
}

function finitePositive(name: string, value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new LocalModelInputError(`${name} must be a finite positive number, got ${String(value)}`);
  }
  return value;
}

/**
 * Estimate required memory and classify the fit against a profile.
 *
 * weightsMb = paramsB × 1e9 × quantBits / 8 / 1e6 (MB, 1 MB = 1e6 bytes)
 * kvMb      = contextTokens × kvBytesPerToken / 1e6
 * requiredMb = weightsMb + kvMb + overheadMb
 *
 * The KV default applies when kvBytesPerToken is absent; every substitution
 * is listed in `assumptions`. A stated kvBytesPerToken is honoured as given,
 * as in the spec's worked examples. Note: the spec's worked does-not-fit
 * example states requiredMb 104192 for components 70000 + 32768 + 596, which
 * sum to 103364; this function returns the arithmetic sum (see design.md).
 */
export function estimateFit(input: FitInput, profile: DeviceProfile): FitEstimate {
  const paramsB = finitePositive('paramsB', input.paramsB);
  const quantBits = finitePositive('quantBits', input.quantBits);
  const contextTokens = finiteNonNegative('contextTokens', input.contextTokens);
  if (input.layers !== undefined) finiteNonNegative('layers', input.layers);
  if (input.kvBytesPerToken !== undefined) finiteNonNegative('kvBytesPerToken', input.kvBytesPerToken);
  if (input.overheadMb !== undefined) finiteNonNegative('overheadMb', input.overheadMb);
  if (profile.freeVramMb !== null && profile.freeVramMb !== undefined) finiteNonNegative('freeVramMb', profile.freeVramMb);
  finiteNonNegative('freeRamMb', profile.freeRamMb);

  const assumptions: string[] = [];
  const kvKnown = input.kvBytesPerToken !== undefined;
  const kvBytesPerToken = kvKnown ? input.kvBytesPerToken as number : DEFAULT_KV_BYTES_PER_TOKEN;
  if (!kvKnown) assumptions.push(KV_DEFAULT_ASSUMPTION);

  const overheadMb = input.overheadMb ?? DEFAULT_OVERHEAD_MB;
  if (input.overheadMb === undefined) assumptions.push(OVERHEAD_DEFAULT_ASSUMPTION);

  const weightsMb = (paramsB * 1e9 * quantBits) / 8 / 1e6;
  const kvMb = (contextTokens * kvBytesPerToken) / 1e6;
  const requiredMb = weightsMb + kvMb + overheadMb;

  return {
    requiredMb,
    weightsMb,
    kvMb,
    overheadMb,
    kvBytesPerToken,
    fit: classifyFit(requiredMb, profile),
    assumptions,
  };
}

/**
 * Classify required memory against a profile (ADR-023): fits-gpu only when
 * VRAM is readable and sufficient; unreadable VRAM can never claim fits-gpu.
 * Exact-boundary equality fits.
 */
export function classifyFit(requiredMb: number, profile: DeviceProfile): FitEstimate['fit'] {
  finiteNonNegative('requiredMb', requiredMb);
  if (profile.freeVramMb !== null && profile.freeVramMb !== undefined) {
    finiteNonNegative('freeVramMb', profile.freeVramMb);
  }
  finiteNonNegative('freeRamMb', profile.freeRamMb);
  if (profile.freeVramMb != null && requiredMb <= profile.freeVramMb) return 'fits-gpu';
  if (requiredMb <= profile.freeRamMb) return 'fits-cpu-slow';
  return 'does-not-fit';
}

/**
 * Read a device profile through an injectable probe. A probe value that is
 * absent, non-finite or negative becomes honestly unknown: VRAM unreadable
 * (`freeVramMb: null`), RAM 0 only in the sense that nothing is known to be
 * free — classification then refuses to claim a fit it cannot support.
 */
export async function profileFromProbe(probe: DeviceProbe): Promise<DeviceProfile> {
  const [ram, vram] = await Promise.all([probe.freeRamMb(), probe.freeVramMb()]);
  const readable = (v: number | undefined): v is number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0;
  return {
    freeVramMb: readable(vram) ? vram : null,
    freeRamMb: readable(ram) ? ram : 0,
  };
}

/**
 * The default probe: executes no GPU tool and performs no I/O beyond asking
 * node:os for free memory. VRAM stays unreadable until a device-profile task
 * supplies a real probe — unknown VRAM is never reported as a number.
 */
export const UNKNOWN_DEVICE_PROBE: DeviceProbe = {
  freeRamMb(): number | undefined {
    try {
      const bytes = freemem();
      return typeof bytes === 'number' && Number.isFinite(bytes) && bytes > 0 ? bytes / 1e6 : undefined;
    } catch {
      return undefined;
    }
  },
  freeVramMb(): undefined {
    return undefined;
  },
};
