// Packaged-binary (SEA) adapter for the UiAssetSource port
// (sea-embed-web-ui-assets; ADR-019/020): the only module in `api/` that
// talks to the Node single-executable built-in, so the api module itself
// stays free of packaged-runtime calls and runs install-free on Node 24.
//
// Construction is guarded by `isSea()` before any asset enumeration:
// `getAssetKeys()` throws outside a single executable, so source/npm runs
// (and unit tests) get "no embedded source" (null) and never touch the
// throwing API. When a packaged build carries no web assets (or no
// `index.html` shell), the same null keeps the honest 404 envelope.
import { getAsset, getAssetKeys, isSea } from 'node:sea';
import type { UiAssetSource } from './types.ts';

/** Injectable probes for tests; defaults are the real built-in calls. */
export interface SeaUiAssetSourceDeps {
  isSea?: (() => boolean) | undefined;
  getAssetKeys?: (() => string[]) | undefined;
  getAsset?: ((key: string) => ArrayBuffer) | undefined;
}

/**
 * Build the embedded-source adapter, or null when this process is not a
 * packaged single executable carrying the web UI asset set. The key set
 * is captured once here; reads are per-request behind the port (the
 * built-in returns a copy — the raw-buffer variant is never used).
 */
export function createSeaUiAssetSource(deps: SeaUiAssetSourceDeps = {}): UiAssetSource | null {
  const probeIsSea = deps.isSea ?? isSea;
  if (!probeIsSea()) return null;
  let keys: readonly string[];
  try {
    // Bundled learning packs are installer input, not web files.
    keys = (deps.getAssetKeys ?? getAssetKeys)().filter((k) => !k.startsWith('packs/'));
  } catch {
    return null;
  }
  if (!keys.includes('index.html')) return null;
  const keySet = new Set(keys);
  const readAsset = deps.getAsset ?? getAsset;
  return {
    has: (key) => keySet.has(key),
    assetKeys: () => keys,
    read: (key) => {
      if (!keySet.has(key)) return null;
      try {
        return Buffer.from(new Uint8Array(readAsset(key)));
      } catch {
        return null;
      }
    },
  };
}
