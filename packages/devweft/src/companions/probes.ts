// Read-only companion probes (DW-025; ADR-023, ADR-028; change
// design-companions task 2.2, R-P01c): loopback URL, install path (existence
// only) and PATH binary resolution over injected seams. Every probe is
// read-only — nothing is downloaded, installed, launched or written — and
// every outcome carries its evidence. A probe that times out, rejects or
// cannot be read is `unknown`, never `not-found` (spec scenario: Probe
// failure is unknown, not absent). Production seams default to loopback
// HTTP, `node:fs` existence and `which`/`where.exe`; tests inject stubs —
// no real network or process in tests.
import { existsSync } from 'node:fs';
import { platform as hostPlatform } from 'node:os';
import { httpGetLoopback } from './loopback.ts';
import { DESIGN_COMPANIONS } from './catalogue.ts';
import type { DesignCompanion } from './catalogue.ts';
import { companionInstallGuidance } from './guidance.ts';
import type {
  CompanionDetection,
  CompanionPlatform,
  CompanionProbePort,
  CompanionProbeSeams,
  ProbeEntry,
  ProbeEvidence,
  ProbeSpec,
  ProbeVerdict,
} from './types.ts';

export const DEFAULT_PROBE_TIMEOUT_MS = 1500;

/** Expand a leading `~` or `%LOCALAPPDATA%` against the injected home dir. */
export function expandHome(path: string, homeDir: string): string {
  if (path === '~') return homeDir;
  if (path.startsWith('~/') || path.startsWith('~\\')) return homeDir + path.slice(1);
  if (path.startsWith('%LOCALAPPDATA%')) {
    return `${homeDir}\\AppData\\Local${path.slice('%LOCALAPPDATA%'.length)}`;
  }
  return path;
}

function verdictOf(evidence: ProbeEvidence[]): ProbeVerdict {
  if (evidence.some((e) => e.detail.startsWith('found'))) return 'found';
  if (evidence.some((e) => e.detail.startsWith('unknown'))) return 'unknown';
  // No conclusive evidence at all (e.g. no probes configured): we know
  // nothing, so the companion is unknown — never claimed absent.
  if (evidence.length === 0) return 'unknown';
  return 'not-found';
}

/**
 * Detect one companion from its probe spec over the injected seams.
 * Runs every applicable probe and reports the evidence behind the verdict:
 * any `found` wins; otherwise any `unknown` (timeout, rejection,
 * unreadable path) makes the verdict `unknown`; only conclusive absences
 * read `not-found`.
 */
export async function detectCompanion(entry: ProbeEntry, seams: CompanionProbeSeams): Promise<CompanionDetection> {
  const timeoutMs = seams.timeoutMs ?? DEFAULT_PROBE_TIMEOUT_MS;
  const evidence: ProbeEvidence[] = [];

  for (const url of entry.probe.loopbackUrls) {
    try {
      const res = await seams.httpGet(url, { timeoutMs });
      if (res !== null && res.status > 0) {
        evidence.push({ kind: 'loopback-url', target: url, detail: `found: HTTP ${res.status} answered on loopback` });
      } else if (res !== null && res.status === 0) {
        // Conclusive refusal: nothing is listening there.
        evidence.push({ kind: 'loopback-url', target: url, detail: 'not-found: connection refused on loopback' });
      } else {
        evidence.push({ kind: 'loopback-url', target: url, detail: 'unknown: no answer within timeout (unreachable or timed out)' });
      }
    } catch {
      evidence.push({ kind: 'loopback-url', target: url, detail: 'unknown: probe timed out or failed' });
    }
  }

  const paths = entry.probe.installPaths[seams.platform] ?? [];
  for (const raw of paths) {
    const path = expandHome(raw, seams.homeDir);
    try {
      const exists = seams.pathExists(path);
      evidence.push({
        kind: 'install-path',
        target: path,
        detail: exists ? 'found: install path exists' : 'not-found: no install at this path',
      });
    } catch {
      evidence.push({ kind: 'install-path', target: path, detail: 'unknown: install path cannot be read' });
    }
  }

  for (const binary of entry.probe.pathBinaries ?? []) {
    try {
      const resolved = await seams.resolveBinary(binary);
      evidence.push({
        kind: 'path-binary',
        target: binary,
        detail: resolved !== null ? `found: ${resolved} on PATH` : 'not-found: not on PATH',
      });
    } catch {
      evidence.push({ kind: 'path-binary', target: binary, detail: 'unknown: PATH lookup failed' });
    }
  }

  return { companionId: entry.id, verdict: verdictOf(evidence), evidence };
}

/** Options for {@link createCompanionProbePort}. */
export interface CompanionProbePortOptions {
  /** Catalogue entries to probe; defaults to the approved companions. */
  entries?: readonly DesignCompanion[];
  /** Injected seams; defaults are the production loopback/fs/PATH probes. */
  seams?: Partial<CompanionProbeSeams>;
  /**
   * Per-probe timeout in ms (default 1500). Tops up `seams.timeoutMs` when
   * the seams omit it, so a caller (serve) can bound a whole probe round.
   */
  timeoutMs?: number;
}

function defaultSeams(over: Partial<CompanionProbeSeams>): CompanionProbeSeams {
  const platform = (over.platform ?? hostPlatform()) as CompanionPlatform;
  return {
    httpGet: over.httpGet ?? ((url, opts) => httpGetLoopback(url, opts)),
    pathExists: over.pathExists ?? ((path) => existsSync(path)),
    resolveBinary: over.resolveBinary ?? (async () => null),
    installGuidance: over.installGuidance ?? ((id) => companionInstallGuidance(id)),
    homeDir: over.homeDir ?? '',
    platform,
    ...(over.timeoutMs !== undefined ? { timeoutMs: over.timeoutMs } : {}),
  };
}

/**
 * Create the read-only probe port over a catalogue and injected seams.
 * `detect` never spawns a download or installer; the seams it calls are
 * loopback HTTP, an existence check, a PATH lookup and guidance text.
 */
export function createCompanionProbePort(options: CompanionProbePortOptions = {}): CompanionProbePort {
  const entries = options.entries ?? DESIGN_COMPANIONS;
  const seams = defaultSeams({
    ...options.seams,
    ...(options.timeoutMs !== undefined && options.seams?.timeoutMs === undefined
      ? { timeoutMs: options.timeoutMs }
      : {}),
  });
  const byId = new Map<string, DesignCompanion>(entries.map((e) => [e.id, e] as const));
  return {
    async detect(companionId: string): Promise<CompanionDetection> {
      const entry = byId.get(companionId);
      if (entry === undefined) throw new Error(`unknown design companion: ${companionId}`);
      const probeEntry: ProbeEntry = {
        id: entry.id,
        name: entry.name,
        licence: entry.licence,
        costClass: entry.costClass,
        probe: entry.probe as ProbeSpec,
      };
      return detectCompanion(probeEntry, seams);
    },
  };
}
