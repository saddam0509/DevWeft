// R-Q05 Web UI pack storage view model: pure projection over the controller's
// GET /v1/packs payload. Shared pack bytes count once in totals; unmeasured
// sizes stay null and render as "unknown", never 0. Read-only: mutates nothing.

export interface PackCapabilityPrompt {
  packId: string;
  version: string;
  digest: string;
  capability: string;
  effect: string;
  via: string;
}

export interface PackStorageViewPack {
  id: string;
  version: string;
  digest: string;
  state: string;
  tier: string;
  measuredBytes: number | null;
  capabilityPrompts: PackCapabilityPrompt[];
}

export interface PackStorageViewProfile {
  id: string;
  name: string;
  applied: boolean;
  packs: Array<{ id: string; versions: string[]; measuredBytes: number | null; shared: boolean; sharedWith: string[] }>;
}

export interface PackStorageView {
  empty: boolean;
  packs: PackStorageViewPack[];
  profiles: PackStorageViewProfile[];
  appliedProfileId: string;
  totals: { packs: number; installedBytes: number | null; stagingBytes: number | null; cacheBytes: number | null; userOwnedBytes: number | null };
  note: string;
}

function numOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function buildPackStorageView(payload: unknown): PackStorageView {
  const root = (typeof payload === 'object' && payload !== null ? payload : {}) as Record<string, unknown>;
  const rawPacks = Array.isArray(root.packs) ? root.packs : [];
  const packs: PackStorageViewPack[] = rawPacks
    .filter((p): p is Record<string, unknown> => typeof p === 'object' && p !== null)
    .map((p) => ({
      id: String(p.id ?? ''),
      version: String(p.version ?? ''),
      digest: String(p.digest ?? ''),
      state: String(p.visibleState ?? p.state ?? 'unknown'),
      tier: String(p.tier ?? 'local'),
      measuredBytes: numOrNull(p.measuredBytes),
      capabilityPrompts: (Array.isArray(p.capabilityPrompts) ? p.capabilityPrompts : [])
        .filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
        .map((x) => ({
          packId: String(x.packId ?? ''),
          version: String(x.version ?? ''),
          digest: String(x.digest ?? ''),
          capability: String(x.capability ?? ''),
          effect: String(x.effect ?? ''),
          via: String(x.via ?? ''),
        })),
    }));
  const totalsRaw = (typeof root.totals === 'object' && root.totals !== null ? root.totals : {}) as Record<string, unknown>;
  const storage = (typeof root.profileStorage === 'object' && root.profileStorage !== null ? root.profileStorage : {}) as Record<string, unknown>;
  const rawProfiles = Array.isArray(storage.profiles) ? storage.profiles : [];
  const profiles: PackStorageViewProfile[] = rawProfiles
    .filter((p): p is Record<string, unknown> => typeof p === 'object' && p !== null)
    .map((p) => ({
      id: String(p.id ?? ''),
      name: String(p.name ?? ''),
      applied: p.applied === true,
      packs: (Array.isArray(p.packs) ? p.packs : [])
        .filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
        .map((x) => ({
          id: String(x.id ?? ''),
          versions: Array.isArray(x.versions) ? x.versions.map((v) => String(v)) : [],
          measuredBytes: numOrNull(x.measuredBytes),
          shared: x.shared === true,
          sharedWith: Array.isArray(x.sharedWith) ? x.sharedWith.map((v) => String(v)) : [],
        })),
    }));
  const storageTotals = (typeof storage.totals === 'object' && storage.totals !== null ? storage.totals : {}) as Record<string, unknown>;
  return {
    empty: packs.length === 0,
    packs,
    profiles,
    appliedProfileId: typeof storage.appliedProfileId === 'string' ? storage.appliedProfileId : 'essential',
    totals: {
      packs: typeof totalsRaw.packs === 'number' ? totalsRaw.packs : packs.length,
      installedBytes: numOrNull(totalsRaw.installedBytes),
      stagingBytes: numOrNull(totalsRaw.stagingBytes),
      cacheBytes: numOrNull(totalsRaw.cacheBytes),
      userOwnedBytes: numOrNull(storageTotals.userOwnedBytes),
    },
    note: 'Shared packs are labelled and counted once in totals. Nothing is installed by default; learning path packs ship with DevWeft and other packs are imported locally.',
  };
}

export function formatBytes(value: number | null): string {
  if (value === null) return 'unknown';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KiB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MiB`;
}
