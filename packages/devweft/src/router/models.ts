// Free-model router model-list normalisers (OpenSpec change free-model-router,
// task 3.5). Pure: no I/O, no clock/fetch, unit-tested with fixtures.
// Imported contract: `RouterSource` / `RouterModel` from ./types.ts (never edited).

import type { RouterModel, RouterSource } from './types.ts';

const DROPPED_ID_SUBSTRINGS = ['embed', 'whisper', 'tts', 'image', 'vision-only'];

/** Raw entry as it arrives from a source's model-list endpoint. */
interface RawModelEntry {
  id: unknown;
  context_length?: unknown;
  contextLength?: unknown;
  isFree?: unknown;
  pricing?: unknown;
  supported_parameters?: unknown;
  supportedParameters?: unknown;
  architecture?: unknown;
}

/** Normalise any source's model list into free `RouterModel[]`. Never throws. */
export function normaliseModels(source: RouterSource, body: unknown): RouterModel[] {
  // Static model list: no list endpoint can tell free from paid.
  if (source.modelsPath === null) {
    const ids = source.staticModels ?? [];
    return ids.map((id) => ({
      source: source.id,
      id,
      context: null,
      tools: null,
      free: true,
    }));
  }

  let entries: RawModelEntry[];
  try {
    entries = collectEntries(body);
  } catch {
    return [];
  }

  const out: RouterModel[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    if (typeof entry !== 'object' || entry === null) continue; // malformed entry
    const id = entry.id;
    if (typeof id !== 'string' || id.length === 0) continue; // malformed entry
    if (seen.has(id)) continue; // dedupe by id, keep first occurrence order
    if (!isTextChat(entry) || !isIncluded(source, id, entry)) continue;
    seen.add(id);
    out.push({
      source: source.id,
      id,
      context: contextFor(source, entry),
      tools: toolsFor(source, entry),
      free: true,
    });
  }
  return out;
}

/** OpenAI-compatible `{ data: [...] }` or a bare array (both seen from gateways); throws when malformed. */
function collectEntries(body: unknown): RawModelEntry[] {
  if (Array.isArray(body)) return body as RawModelEntry[];
  if (typeof body !== 'object' || body === null) throw new Error('model list body is not an object');
  const data = (body as { data?: unknown }).data;
  if (!Array.isArray(data)) throw new Error('model list `data` is not an array');
  return data as RawModelEntry[];
}

/** Free filter per source rule (dedicated rules for openrouter/kilo). */
/** Where a list states modalities (OpenRouter, Kilo), keep text-in/text-out chat models; audio or image-only models fail every chat request. */
function isTextChat(entry: RawModelEntry): boolean {
  const arch = entry.architecture;
  if (typeof arch !== 'object' || arch === null) return true;
  const { input_modalities: input, output_modalities: output } = arch as { input_modalities?: unknown; output_modalities?: unknown };
  const has = (list: unknown): boolean => !Array.isArray(list) || list.includes('text');
  return has(input) && has(output) && !(Array.isArray(output) && output.some((m) => m !== 'text'));
}

function isIncluded(source: RouterSource, id: string, entry: RawModelEntry): boolean {
  if (source.id === 'openrouter') {
    return openrouterIsFree(id, entry);
  }
  if (source.id === 'kilo') {
    return entry.isFree === true;
  }
  if (source.tier === 'local' || source.tier === 'upstream') {
    return true; // every model included, free only
  }
  // builtin source without a dedicated rule: catalogue lists free providers,
  // drop non-generative / non-chat ids.
  const lowered = id.toLowerCase();
  return !DROPPED_ID_SUBSTRINGS.some((s) => lowered.includes(s));
}

function openrouterIsFree(id: string, entry: RawModelEntry): boolean {
  if (id.endsWith(':free')) return true;
  const pricing = entry.pricing;
  if (typeof pricing !== 'object' || pricing === null) return false;
  const p = pricing as { prompt?: unknown; completion?: unknown };
  // Prices arrive as decimal strings ("0", "0.0"); a missing price is paid (ADR-021).
  return isZeroPrice(p.prompt) && isZeroPrice(p.completion);
}

function isZeroPrice(value: unknown): boolean {
  if (typeof value !== 'string' && typeof value !== 'number') return false;
  if (typeof value === 'string' && value.trim() === '') return false;
  return Number(value) === 0;
}

function contextFor(source: RouterSource, entry: RawModelEntry): number | null {
  if (source.id !== 'openrouter' && source.id !== 'kilo') return null;
  const value = entry.context_length ?? entry.contextLength;
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function toolsFor(source: RouterSource, entry: RawModelEntry): boolean | null {
  if (source.id !== 'openrouter' && source.id !== 'kilo') return null;
  const params = entry.supported_parameters ?? entry.supportedParameters;
  if (!Array.isArray(params)) return null;
  return params.includes('tools');
}
