// Packaged-binary notices adapter (app-e2e-sea-licences-notices-embed;
// ADR-019/020/023): the cli module's guarded `node:sea` probe, mirroring
// `api/sea-assets.ts`. The SEA build embeds the shipped
// THIRD-PARTY-NOTICES.md as an asset; `devweft about --licences` and the
// serve licences seam read that embedded copy in the packaged executable,
// where no notices file exists beside `import.meta.url`. Construction is
// guarded by `isSea()` so source/npm runs (and unit tests) never touch the
// throwing API and simply get "no embedded text" (undefined) — the
// filesystem lookup in `about.ts` stays the source/npm path.
import { getAsset, isSea } from 'node:sea';

/** Stable SEA asset key (see `scripts/sea.ts` SEA_NOTICES_ASSET_KEY). */
export const SEA_NOTICES_ASSET_KEY = 'THIRD-PARTY-NOTICES.md';

/** Injectable probes for tests; defaults are the real built-in calls. */
export interface SeaNoticesDeps {
  isSea?: (() => boolean) | undefined;
  getAsset?: ((key: string) => ArrayBuffer) | undefined;
}

/**
 * The embedded notices text, or undefined outside a packaged single
 * executable (or when the asset is absent/unreadable). Decoding failure is
 * treated as absent data — the caller falls back to the filesystem path,
 * which keeps the honest missing-file behaviour in source runs.
 */
export function embeddedNoticesText(deps: SeaNoticesDeps = {}): string | undefined {
  const probeIsSea = deps.isSea ?? isSea;
  if (!probeIsSea()) return undefined;
  try {
    const readAsset = deps.getAsset ?? getAsset;
    return new TextDecoder().decode(readAsset(SEA_NOTICES_ASSET_KEY));
  } catch {
    return undefined;
  }
}
