// Playground frame serving + availability surfaces (learning-playgrounds
// tasks 3.1/3.2 serving remainder, DW-025/DW-026/DW-023; EDU-03/EDU-06;
// AC-15; ADR-013/017/019/021/022/026/028/035/041; design D4/D5):
//
// 3.1 — the learning-side adapter behind the api module's dedicated
// loopback frame route (`/playground-frame/<runtime>/<playgroundId>[/<asset>]`).
// It composes the settled `resolvePlaygroundRuntime` model core: Group A
// packs only (Pyodide/Blockly/JupyterLite), fetched only on profile need
// after the R-N19 licence gate (nothing fetched on a clean Essential
// install), SHA-256-verified against the lock record before any byte is
// served, self-hosted bytes only (no CDN), Group B/C/D refused by name.
// The api layer serves the returned bytes with the frame CSP
// (`default-src 'none'; script-src 'self' 'wasm-unsafe-eval';
// connect-src 'none'`) on that route only — the main Web UI CSP stays
// unchanged. Because the embedding page uses `sandbox='allow-scripts'`
// (never `allow-same-origin`), the frame document is opaque-origin;
// `script-src 'self'` still resolves the frame's own subresources
// (e.g. `./runtime.js`) against the frame document's URL — the same
// loopback origin — which is why the route serves the page AND its
// assets, all under the frame CSP (harness-proven in the api test).
//
// 3.2 — `playgroundAvailabilityView` projects every availability failure
// (pack absent / digest mismatch / frame unsupported / fetch failed,
// plus licence-gate and missing-lock-record) onto the surface view the
// Web UI Learn area and the TUI mission view render: the D5 authored
// deterministic text alternative naming the missing runtime, with
// prediction/modification still submittable offline and no implicit
// download (AC-15). Ready bytes project to the frame surface (src
// route, `allow-scripts` only, honest not-isolation label).
//
// Self-hosted pack bytes are injected (`assets` per pack record; the
// `fetchPackBytes` seam is the local installation read in production) —
// this module performs no network I/O and embeds no CDN reference.
import {
  PLAYGROUND_FRAME_CSP,
  PLAYGROUND_IFRAME_HONESTY_LABEL,
  buildPlaygroundIframeAttributes,
  classifyPlaygroundRuntimeReference,
  resolvePlaygroundRuntime,
  sha256HexOfPlaygroundPackBytes,
  verifyPlaygroundPackDigest,
} from './playground-runtime.ts';
import type {
  GroupAPlaygroundRuntime,
  PlaygroundRuntimeDeps,
  PlaygroundRuntimeOutcome,
  PlaygroundRuntimeRequest,
} from './playground-runtime.ts';

/** One self-hosted Group A pack installation record (lock-pinned). */
export interface PlaygroundPackRecord {
  runtime: string;
  /** Whether a selected profile needs this pack; false/absent ⇒ fetch nothing. */
  profileNeedsRuntime?: boolean | undefined;
  /** Lock record pinned at install: the SHA-256 the page bytes must hash to. */
  lockRecord?: { sha256: string } | undefined;
  /** Declared byte source; any absolute/CDN source refuses before fetch. */
  sourceUrl?: string | undefined;
  /** Authored D5 deterministic text alternative for this exercise. */
  textAlternative?: string | undefined;
  /** Whether the bytes are already installed locally (self-hosted). */
  packInstalled?: boolean | undefined;
  /** Self-hosted assets by route-relative name (`index.html`, `runtime.js`, …). */
  assets: Record<string, Uint8Array>;
}

export interface PlaygroundFrameSeamDeps {
  /** Self-hosted pack records by canonical runtime name. */
  packs: Record<string, PlaygroundPackRecord>;
  /** R-N19 licence-gate evidence (see `resolvePlaygroundRuntime`). */
  licenceGatePassed?: boolean | undefined;
  licenceGate?: ((runtime: string) => boolean | Promise<boolean>) | undefined;
  frameSupported?: boolean | (() => boolean | Promise<boolean>) | undefined;
  packInstalled?: boolean | undefined;
  online?: boolean | undefined;
  /**
   * Injected byte source for the page document; defaults to the pack
   * record's `index.html` asset. Called only after admission, the
   * licence gate, the lock record and frame support all pass.
   */
  fetchPackBytes?: ((runtime: GroupAPlaygroundRuntime) => Promise<Uint8Array> | Uint8Array) | undefined;
}

/** One frame-serve result for the api layer (bytes or a named refusal). */
export type PlaygroundFrameServeResult =
  | {
      status: 200;
      bytes: Uint8Array;
      contentType: string;
      /** Canonical Group A runtime that sourced the bytes (surface projection). */
      runtime?: string | undefined;
      /** Requested playground id (surface projection). */
      playgroundId?: string | undefined;
    }
  | {
      status: 409;
      reason: string;
      detail: string;
      group?: string | undefined;
      missingRuntime?: string | undefined;
      textAlternative?: string | null | undefined;
    };

export interface PlaygroundFrameSeam {
  serveFrame(input: { runtime: string; playgroundId: string; asset: string }): Promise<PlaygroundFrameServeResult>;
}

/** The surface view both the Web Learn area and the TUI mission view render. */
export type PlaygroundAvailabilitySurfaceView =
  | {
      kind: 'frame';
      runtime: string;
      src: string;
      sandbox: string;
      honestyLabel: string;
    }
  | {
      kind: 'text-alternative';
      reason: string;
      missingRuntime: string;
      detail: string;
      textAlternative: string | null;
      fallbackLabel: string;
      canSubmitPredictionAndModification: true;
    }
  | {
      kind: 'refused';
      reason: string;
      detail: string;
      group?: string | undefined;
    };

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};

function contentTypeFor(asset: string): string {
  const dot = asset.lastIndexOf('.');
  const ext = dot >= 0 ? asset.slice(dot).toLowerCase() : '';
  return CONTENT_TYPES[ext] ?? 'application/octet-stream';
}

function packRequestFor(record: PlaygroundPackRecord, playgroundId: string): PlaygroundRuntimeRequest {
  return {
    playgroundId,
    runtime: record.runtime,
    ...(record.profileNeedsRuntime !== undefined ? { profileNeedsRuntime: record.profileNeedsRuntime } : {}),
    ...(record.lockRecord !== undefined ? { lockRecord: record.lockRecord } : {}),
    ...(record.sourceUrl !== undefined ? { sourceUrl: record.sourceUrl } : {}),
    ...(record.textAlternative !== undefined ? { textAlternative: record.textAlternative } : {}),
  };
}

/**
 * Create the learning-side frame seam the api module serves behind its
 * dedicated loopback route. Every serve composes the model core first
 * (admission → licence gate → lock record → frame support → offline
 * pack-absent rule → fetch → SHA-256 verify), so mismatched bytes never
 * reach the wire and Group B/C/D references refuse by name with
 * nothing fetched. Never throws to the caller.
 */
export function createPlaygroundFrameSeam(deps: PlaygroundFrameSeamDeps): PlaygroundFrameSeam {
  const packs = deps?.packs ?? {};
  return {
    async serveFrame(input) {
      const runtimeRaw = typeof input?.runtime === 'string' ? input.runtime : '';
      const playgroundId = typeof input?.playgroundId === 'string' ? input.playgroundId : '';
      const asset = typeof input?.asset === 'string' ? input.asset : '';
      const classified = classifyPlaygroundRuntimeReference(runtimeRaw);
      const record = packs[classified.runtime] ?? packs[runtimeRaw];
      if (record === undefined && classified.group !== 'A') {
        // Let the model core name the group / unknown refusal verbatim.
        const outcome = await resolvePlaygroundRuntime(
          { playgroundId: playgroundId || 'playground', runtime: runtimeRaw || 'unknown', profileNeedsRuntime: true },
          {},
        );
        if (outcome.status === 'refused') {
          return {
            status: 409,
            reason: outcome.reason,
            detail: outcome.detail,
            ...(outcome.group !== undefined ? { group: outcome.group } : {}),
            textAlternative: null,
          };
        }
        const kind = (outcome as { status?: unknown }).status;
        const detail = (outcome as { detail?: unknown }).detail;
        return {
          status: 409,
          reason: 'pack-absent',
          detail: typeof detail === 'string' && detail !== ''
            ? detail
            : `playground runtime "${runtimeRaw}" is not available in this state (${String(kind)}); no download is attempted`,
          textAlternative: null,
        };
      }
      const effective = record ?? {
        runtime: classified.runtime,
        profileNeedsRuntime: true,
        assets: {},
      };
      const runtimeDeps: PlaygroundRuntimeDeps = {
        fetchPackBytes: deps?.fetchPackBytes ?? (async () => effective.assets['index.html'] ?? new Uint8Array(0)),
        ...(deps?.licenceGatePassed !== undefined ? { licenceGatePassed: deps.licenceGatePassed } : {}),
        ...(deps?.licenceGate !== undefined ? { licenceGate: deps.licenceGate } : {}),
        ...(deps?.frameSupported !== undefined ? { frameSupported: deps.frameSupported } : {}),
        packInstalled: effective.packInstalled ?? deps?.packInstalled ?? Object.keys(effective.assets).length > 0,
        ...(deps?.online !== undefined ? { online: deps.online } : {}),
      };
      const outcome = await resolvePlaygroundRuntime(packRequestFor(effective, playgroundId), runtimeDeps);
      if (outcome.status === 'refused') {
        return {
          status: 409,
          reason: outcome.reason,
          detail: outcome.detail,
          ...(outcome.group !== undefined ? { group: outcome.group } : {}),
          textAlternative: null,
        };
      }
      if (outcome.status === 'not-needed') {
        return {
          status: 409,
          reason: 'not-needed',
          detail: outcome.detail,
          missingRuntime: outcome.runtime,
          textAlternative: effective.textAlternative ?? null,
        };
      }
      if (outcome.status === 'text-alternative') {
        return {
          status: 409,
          reason: outcome.reason,
          detail: outcome.detail,
          missingRuntime: outcome.missingRuntime,
          textAlternative: outcome.textAlternative,
        };
      }
      // Ready: the page document verified against the lock record. Serve
      // the requested asset from the same self-hosted set; a missing
      // asset (or a subresource whose bytes no longer match the verified
      // set) routes to the text alternative — never a CDN fallback.
      const wanted = asset === '' ? 'index.html' : asset;
      const bytes = effective.assets[wanted];
      if (bytes === undefined || bytes.length === 0) {
        return {
          status: 409,
          reason: 'pack-absent',
          detail: `the "${outcome.runtime}" pack asset "${wanted}" is not installed; the authored text alternative is shown naming the missing runtime "${outcome.runtime}" and no download is attempted`,
          missingRuntime: outcome.runtime,
          textAlternative: effective.textAlternative ?? null,
        };
      }
      if (wanted === 'index.html' && !verifyPlaygroundPackDigest(bytes, effective.lockRecord?.sha256)) {
        return {
          status: 409,
          reason: 'digest-mismatch',
          detail: `the "${outcome.runtime}" pack bytes hash to ${sha256HexOfPlaygroundPackBytes(bytes)}, not the SHA-256 in the lock record; refused before serving`,
          missingRuntime: outcome.runtime,
          textAlternative: effective.textAlternative ?? null,
        };
      }
      return {
        status: 200,
        bytes,
        contentType: contentTypeFor(wanted),
        runtime: outcome.runtime,
        ...(playgroundId !== '' ? { playgroundId } : {}),
      };
    },
  };
}

/**
 * Project one serve outcome (or a model-core outcome) onto the surface
 * view: verified bytes → the sandboxed frame; any availability failure
 * → the D5 text alternative naming the missing runtime with
 * prediction/modification still submittable; a group/CDN refusal →
 * refused by name. Pure derivation; fetches nothing.
 */
export function playgroundAvailabilityView(
  outcome: PlaygroundFrameServeResult | PlaygroundRuntimeOutcome,
  playgroundId = 'playground',
): PlaygroundAvailabilitySurfaceView {
  if ('kind' in outcome) return outcome as unknown as PlaygroundAvailabilitySurfaceView;
  if (outcome.status === 200) {
    // Bytes were served by the route; the caller renders the frame. The
    // ready result carries the canonical runtime it sourced, so the src
    // names the real runtime; `playgroundId` stays the caller's fallback.
    const runtime = outcome.runtime ?? 'playground';
    const attrs = buildPlaygroundIframeAttributes(runtime, outcome.playgroundId ?? playgroundId);
    return {
      kind: 'frame',
      runtime,
      src: attrs.src,
      sandbox: attrs.sandbox,
      honestyLabel: PLAYGROUND_IFRAME_HONESTY_LABEL,
    };
  }
  if (outcome.status === 409) {
    const reason = outcome.reason;
    if (reason === 'refused-group' || reason === 'cdn-source-refused' || reason === 'invalid-request') {
      return {
        kind: 'refused',
        reason,
        detail: outcome.detail,
        ...(outcome.group !== undefined ? { group: outcome.group } : {}),
      };
    }
    const missingRuntime = outcome.missingRuntime ?? 'unknown';
    return {
      kind: 'text-alternative',
      reason,
      missingRuntime,
      detail: outcome.detail,
      textAlternative: outcome.textAlternative ?? null,
      fallbackLabel: `Browser runtime "${missingRuntime}" unavailable — showing the deterministic text alternative for the same exercise`,
      canSubmitPredictionAndModification: true,
    };
  }
  // Model-core outcome shapes.
  if (outcome.status === 'ready') {
    return {
      kind: 'frame',
      runtime: outcome.runtime,
      src: buildPlaygroundIframeAttributes(outcome.runtime, playgroundId).src,
      sandbox: 'allow-scripts',
      honestyLabel: PLAYGROUND_IFRAME_HONESTY_LABEL,
    };
  }
  if (outcome.status === 'text-alternative') {
    return {
      kind: 'text-alternative',
      reason: outcome.reason,
      missingRuntime: outcome.missingRuntime,
      detail: outcome.detail,
      textAlternative: outcome.textAlternative,
      fallbackLabel: `Browser runtime "${outcome.missingRuntime}" unavailable — showing the deterministic text alternative for the same exercise`,
      canSubmitPredictionAndModification: true,
    };
  }
  if (outcome.status === 'refused') {
    return {
      kind: 'refused',
      reason: outcome.reason,
      detail: outcome.detail,
      ...(outcome.group !== undefined ? { group: outcome.group } : {}),
    };
  }
  return {
    kind: 'text-alternative',
    reason: 'pack-absent',
    missingRuntime: outcome.runtime,
    detail: outcome.detail,
    textAlternative: null,
    fallbackLabel: `Browser runtime "${outcome.runtime}" unavailable — showing the deterministic text alternative for the same exercise`,
    canSubmitPredictionAndModification: true,
  };
}

export { PLAYGROUND_FRAME_CSP };
