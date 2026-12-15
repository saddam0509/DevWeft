// Design companion catalogue data (DW-025; ADR-021, ADR-028, ADR-035;
// change design-companions task 2.1, R-P01c). Pure data plus ordering and
// labels: free and open companions sort first with OpenDesign as default;
// a companion with proprietary terms or an unknown price is labelled
// "may be paid" and never the default (unknown price is paid, ADR-021).
// Register candidates stay unlisted until their register entry is
// `approved`; Mermaid is the built-in, always-available companion. No I/O,
// no network, no process spawning — detection and guidance live in the
// sibling modules behind this module's index.ts port.
import type { InstallGuidance, ProbeSpec } from './types.ts';

/** Cost class of a companion. `unknown` is treated as paid (ADR-021). */
export type CompanionCostClass = 'free' | 'free-local' | 'free-byok' | 'paid' | 'unknown';

/** Register status: only `approved` companions are listed. */
export type CompanionStatus = 'approved' | 'candidate';

/** A companion's MCP server declaration (design D6, task 3.2): the
 *  specialist capability tag the existing approval + digest gate activates
 *  for one task, and the loopback endpoint when the catalogue evidences one.
 *  Present only on companions that expose an MCP server (Penpot's official
 *  MCP server, Pencil.dev's local MCP). */
export interface CompanionMcpSpec {
  /** Specialist capability tag, e.g. `design.mcp.penpot`. */
  capabilityTag: string;
  /** Loopback endpoint the MCP server answers on, when evidenced. */
  loopbackUrl?: string;
}

/** One design companion catalogue entry. */
export interface DesignCompanion {
  id: string;
  name: string;
  /** SPDX-style licence label as verified in the technology register. */
  licence: string;
  costClass: CompanionCostClass;
  /** Plain-words role, shown to the user as-is. */
  role: string;
  /** Declared listing order among approved free companions (1 = default). */
  order: number;
  /** The owner's chosen default; refused while the cost is unknown/paid. */
  default?: boolean;
  status: CompanionStatus;
  /** Canonical source URL, shown in the owner-run install steps. */
  sourceUrl: string;
  /** Read-only detection hints for this companion (probes.ts). */
  probe: ProbeSpec;
  /** Owner-run install guidance text (guidance.ts). */
  install?: InstallGuidance;
  /** Built-in companions (Mermaid) need no detection or install. */
  builtIn?: boolean;
  /** MCP server declaration (task 3.2); absent = no MCP server to connect. */
  mcp?: CompanionMcpSpec;
}

/** A catalogue entry as listed: approved only, ordered, honestly labelled. */
export interface CompanionView {
  id: string;
  name: string;
  licence: string;
  /** The entry's declared cost class, unchanged. */
  costClass: CompanionCostClass;
  role: string;
  /** True only for the first listed free companion (OpenDesign). */
  isDefault: boolean;
  /** True when the cost must be treated as paid (unknown = paid, ADR-021). */
  mayBePaid: boolean;
  /** User-facing label: `proprietary · may be paid`, `may be paid`, or licence. */
  label: string;
  /** Built-in companions (Mermaid) need no detection or install. */
  builtIn: boolean;
}

/** True when the cost class must be treated as paid (ADR-021). */
export function isMayBePaid(costClass: CompanionCostClass): boolean {
  return costClass === 'unknown' || costClass === 'paid';
}

/** Display label for one entry: honest about cost, never a paid default. */
export function companionLabel(entry: Pick<DesignCompanion, 'licence' | 'costClass'>): string {
  if (!isMayBePaid(entry.costClass)) return entry.licence;
  return entry.licence.toLowerCase() === 'proprietary' ? 'proprietary · may be paid' : 'may be paid';
}

/** The owner-selected companions, in declared order (design.md D1). */
export const DESIGN_COMPANIONS: readonly DesignCompanion[] = [
  {
    id: 'opendesign',
    name: 'OpenDesign',
    licence: 'Apache-2.0',
    costClass: 'free-local',
    role: 'Screens, mobile mockups and slides from a brief, driven by your coding agent',
    order: 1,
    default: true,
    status: 'approved',
    sourceUrl: 'https://github.com/nexu-io/open-design',
    probe: {
      loopbackUrls: ['http://127.0.0.1:47457'],
      pathBinaries: ['od'],
      installPaths: {
        linux: ['~/.local/share/devweft-dev-poc'],
        darwin: ['/Applications/OpenDesign.app'],
        win32: ['%LOCALAPPDATA%\\OpenDesign'],
      },
    },
  },
  {
    id: 'excalidraw',
    name: 'Excalidraw',
    licence: 'MIT',
    costClass: 'free',
    role: 'Wireframes and flow sketches with portable .excalidraw files',
    order: 2,
    status: 'approved',
    sourceUrl: 'https://github.com/excalidraw/excalidraw',
    probe: {
      loopbackUrls: ['http://127.0.0.1:3000'],
      installPaths: {
        linux: [],
        darwin: [],
        win32: [],
      },
    },
  },
  {
    id: 'penpot',
    name: 'Penpot',
    licence: 'MPL-2.0',
    costClass: 'free',
    role: 'Professional design systems, components and handoff',
    order: 3,
    status: 'approved',
    sourceUrl: 'https://github.com/penpot/penpot',
    probe: {
      loopbackUrls: ['http://127.0.0.1:9001'],
      installPaths: {
        linux: [],
        darwin: [],
        win32: [],
      },
    },
    // Penpot's official MCP server (design D1/D6): specialist activation
    // per task; the self-hosted server's loopback URL is the catalogue probe.
    mcp: { capabilityTag: 'design.mcp.penpot', loopbackUrl: 'http://127.0.0.1:9001' },
  },
  {
    id: 'open-codesign',
    name: 'Open CoDesign',
    licence: 'MIT',
    costClass: 'free-byok',
    role: 'Alternative desktop generator (prompt to prototype, slides or PDF), bring your own model',
    order: 4,
    status: 'approved',
    sourceUrl: 'https://github.com/OpenCoworkAI/open-codesign',
    probe: {
      loopbackUrls: [],
      pathBinaries: ['open-codesign'],
      installPaths: {
        linux: ['~/.local/share/open-codesign'],
        darwin: ['/Applications/OpenCoDesign.app'],
        win32: ['%LOCALAPPDATA%\\OpenCoDesign'],
      },
    },
  },
  {
    id: 'pencil',
    name: 'Pencil.dev',
    licence: 'Proprietary',
    costClass: 'unknown',
    role: 'Design canvas beside code with local MCP and .pen files',
    order: 5,
    status: 'approved',
    sourceUrl: 'https://www.pen.dev/',
    probe: {
      loopbackUrls: [],
      installPaths: {
        linux: ['~/.local/share/pencil'],
        darwin: ['/Applications/Pencil.app'],
        win32: ['%LOCALAPPDATA%\\Pencil'],
      },
    },
    // Pencil.dev's local MCP (design D1/D6): specialist activation per task.
    // No loopback URL is evidenced in the catalogue, so none is claimed.
    mcp: { capabilityTag: 'design.mcp.pencil' },
  },
];

/**
 * Evaluation candidates (design.md D1, tasks 1.3). Listed in the catalogue
 * only once their register entry is `approved`; their cost is unverified,
 * so each counts as unknown (= paid, ADR-021) until then.
 */
export const DESIGN_COMPANION_CANDIDATES: readonly DesignCompanion[] = [
  {
    id: 'openpencil',
    name: 'OpenPencil',
    licence: 'MIT',
    costClass: 'unknown',
    role: 'Scriptable editor (.fig/.pen/.sketch) with headless CLI and MCP for agents',
    order: 1,
    status: 'candidate',
    sourceUrl: 'https://github.com/open-pencil/open-pencil',
    probe: { loopbackUrls: [], pathBinaries: ['openpencil'], installPaths: { linux: [], darwin: [], win32: [] } },
  },
  {
    id: 'pencil-project',
    name: 'Pencil Project',
    licence: 'GPL-2.0',
    costClass: 'unknown',
    role: 'Accessible local wireframes',
    order: 1,
    status: 'candidate',
    sourceUrl: 'https://github.com/evolus/pencil',
    probe: { loopbackUrls: [], installPaths: { linux: [], darwin: [], win32: [] } },
  },
  {
    id: 'doop',
    name: 'Doop',
    licence: 'AGPL-3.0',
    costClass: 'unknown',
    role: 'Human/AI multiplayer canvas (self-hosted, or hosted after sign-in)',
    order: 1,
    status: 'candidate',
    sourceUrl: 'https://github.com/doop-design/doop',
    probe: { loopbackUrls: [], installPaths: { linux: [], darwin: [], win32: [] } },
  },
];

/** Mermaid: built into the Web UI, always available (task 3.5 keeps it so). */
export const BUILT_IN_MERMAID: DesignCompanion = {
  id: 'mermaid',
  name: 'Mermaid',
  licence: 'MIT',
  costClass: 'free',
  role: 'Diagrams as code in docs, rendered by the Web UI',
  order: 0,
  builtIn: true,
  status: 'approved',
  sourceUrl: 'https://mermaid.js.org/',
  probe: { loopbackUrls: [], installPaths: { linux: [], darwin: [], win32: [] } },
};

function toView(entry: DesignCompanion, isDefault: boolean): CompanionView {
  return {
    id: entry.id,
    name: entry.name,
    licence: entry.licence,
    costClass: entry.costClass,
    role: entry.role,
    isDefault,
    mayBePaid: isMayBePaid(entry.costClass),
    label: companionLabel(entry),
    builtIn: entry.builtIn ?? false,
  };
}

/** Sort key: free entries first (by declared order), then unknown/paid. */
function sortKey(entry: DesignCompanion): [number, number, string] {
  return [isMayBePaid(entry.costClass) ? 1 : 0, entry.order, entry.id];
}

/**
 * List the approved companions in catalogue order with honest labels.
 * Candidates (register status not `approved`) are excluded. Exactly one
 * entry is the default: the first free entry in declared order (OpenDesign
 * in the bundled catalogue); a may-be-paid entry is never the default.
 */
export function listDesignCompanions(entries: readonly DesignCompanion[] = DESIGN_COMPANIONS): CompanionView[] {
  const approved = entries.filter((e) => e.status === 'approved');
  const sorted = [...approved].sort((a, b) => {
    const [ag, ao, ai] = sortKey(a);
    const [bg, bo, bi] = sortKey(b);
    if (ag !== bg) return ag - bg;
    if (ao !== bo) return ao - bo;
    return ai < bi ? -1 : ai > bi ? 1 : 0;
  });
  const defaultIndex = sorted.findIndex((e) => !isMayBePaid(e.costClass));
  return sorted.map((entry, i) => toView(entry, i === defaultIndex));
}
