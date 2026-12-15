// OA-33 runtime admission for labs (learning-debug-and-failure-labs task
// 5.3, DW-025/DW-026; OA-33 owner 2026-12-14; R-N19; ADR-013/021/026; design
// D8): third-party runtimes are used only per the OA-33 groups, never
// silently fetched. This module makes admission *decisions* only — no
// actual fetching, downloading or installing happens in this slice; all
// external seams (pack-byte fetcher, licence gate, runtime presence,
// sandbox levels) are injected, and tests drive counting fakes that prove
// the no-fetch / no-install / nothing-sent rules.
//
// - Group A (Pyodide, Blockly, JupyterLite): optional packs admitted for
//   fetch ONLY when a selected profile needs them and only after the R-N19
//   licence gate passes. A clean Essential install (no profile need)
//   fetches nothing. No gate evidence refuses before any fetch,
//   fail-closed — the playground-runtime precedent.
// - Group B (QEMU, containerlab, Mininet, Renode, Godot, OpenTofu):
//   detect-only. Presence is probed; a missing tool shows
//   "install X to unlock" and the rest of the lab stays usable. DevWeft
//   installs nothing, ever — there is no installer seam here, and the pack
//   fetcher is never invoked for a Group B reference.
// - Group C (OWASP Juice Shop): sandbox-only and local, only for
//   intentionally vulnerable security-lab variants. Refused below its
//   required level (L1) unconditionally, naming the level — there is no
//   override field (any smuggled extra property is ignored), no L0
//   fallback, and a non-vulnerable variant refuses before the probe.
// - Group D (Sandpack hosted bundler, Killercoda, Wokwi): refused by name
//   before any probe, gate or level check runs; nothing is sent to any
//   third party.
//
// Classification reuses `classifyPlaygroundRuntimeReference` (one OA-33
// grouping, no drift); the sandbox floor reuses the settled
// `LabAdmissionLevels` probe shape. Outcomes are values, never throws.
// Node built-ins only; no network in this module.
import type { SandboxLevel, LevelInfo } from '../sandbox/index.ts';
import type { LabAdmissionLevels } from './primitives-exec.ts';
import {
  GROUP_A_PLAYGROUND_RUNTIMES,
  classifyPlaygroundRuntimeReference,
} from './playground-runtime.ts';

/** OA-33 Group A optional-pack runtimes (owner, 2026-12-14; R-N19). */
export const OA33_GROUP_A_RUNTIMES = GROUP_A_PLAYGROUND_RUNTIMES;

export type Oa33GroupARuntime = (typeof OA33_GROUP_A_RUNTIMES)[number];

/** OA-33 Group B detect-only tools: probed, never installed by DevWeft. */
export const OA33_GROUP_B_RUNTIMES = ['qemu', 'containerlab', 'mininet', 'renode', 'godot', 'opentofu'] as const;

export type Oa33GroupBRuntime = (typeof OA33_GROUP_B_RUNTIMES)[number];

/** OA-33 Group C sandbox-only runtime (local, intentionally vulnerable only). */
export const OA33_GROUP_C_RUNTIME = 'juice-shop' as const;

/** Group C's absolute sandbox floor: refused below it unconditionally. */
export const OA33_GROUP_C_REQUIRED_LEVEL: SandboxLevel = 'L1';

/** OA-33 Group D hosted services: refused by name, nothing sent. */
export const OA33_GROUP_D_RUNTIMES = ['sandpack', 'killercoda', 'wokwi'] as const;

export type Oa33GroupDRuntime = (typeof OA33_GROUP_D_RUNTIMES)[number];

/** OA-33 groups an admission decision can carry (plus `unknown`). */
export type Oa33RuntimeGroup = 'A' | 'B' | 'C' | 'D' | 'unknown';

export interface Oa33RuntimeRequest {
  labId: string;
  /** Runtime by OA-33 name (`jupyterlite`, `containerlab`, `juice-shop`, …). */
  runtime: string;
  /**
   * Whether a selected profile needs this runtime (Group A). Only an
   * explicit `true` may authorise a fetch; absent/false is the
   * clean-install case — nothing is fetched.
   */
  profileNeedsRuntime?: boolean | undefined;
  /** Group C only: the variant is intentionally vulnerable (security lab). */
  intentionallyVulnerable?: boolean | undefined;
}

export interface Oa33RuntimeDeps {
  /**
   * Injected pack-byte fetcher, part of the seam shape for the follow-on
   * fetch slice. Admission only *decides*: this module never invokes it —
   * counting fakes in tests prove no branch fetches, installs or sends.
   */
  fetchPackBytes?: ((runtime: string) => Promise<Uint8Array> | Uint8Array) | undefined;
  /** R-N19 licence-gate evidence: an explicit pass for this candidate. */
  licenceGatePassed?: boolean | undefined;
  /** Injected licence-gate probe; takes precedence when configured. */
  licenceGate?: ((runtime: string) => boolean | Promise<boolean>) | undefined;
  /**
   * Group B presence probe: pure detection only (which/lookup) for a tool
   * the user may have installed themselves. Returning false, throwing, or
   * omitting it leaves the tool locked — never an install/download.
   */
  runtimePresent?: ((runtime: string) => boolean | Promise<boolean>) | undefined;
  /** Sandbox level probe (`SandboxBackend.levels()`), consulted for Group C. */
  levels?: LabAdmissionLevels | undefined;
}

export type Oa33RuntimeRefusalReason =
  | 'invalid-request'
  | 'unknown-runtime'
  | 'licence-gate-refused'
  | 'group-c-not-intentionally-vulnerable'
  | 'below-sandbox-floor'
  | 'refused-group-d';

export type Oa33RuntimeOutcome =
  | { status: 'not-needed'; group: 'A'; runtime: Oa33GroupARuntime; detail: string }
  | {
      status: 'admitted';
      group: 'A' | 'C';
      runtime: string;
      /** Group A: a later fetch by the selected profile is authorised. */
      fetchAuthorized: boolean;
      /** Group C: the floor and the level admitted at. */
      requiredLevel?: SandboxLevel | undefined;
      level?: SandboxLevel | undefined;
      label?: string | undefined;
      detail: string;
    }
  | { status: 'detected'; group: 'B'; runtime: string; detail: string }
  | { status: 'locked'; group: 'B'; runtime: string; unlockHint: string; detail: string }
  | {
      status: 'refused';
      reason: Oa33RuntimeRefusalReason;
      group: Oa33RuntimeGroup;
      runtime: string | null;
      requiredLevel?: SandboxLevel | undefined;
      detail: string;
    };

const DETAIL_MAX = 2000;
const SANDBOX_LEVELS: readonly SandboxLevel[] = ['L0', 'L1', 'L2'];
const levelRank = (level: SandboxLevel): number => SANDBOX_LEVELS.indexOf(level);

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `…${text.slice(-DETAIL_MAX)}` : text;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function refused(
  reason: Oa33RuntimeRefusalReason,
  group: Oa33RuntimeGroup,
  runtime: string | null,
  detail: string,
  requiredLevel?: SandboxLevel,
): Oa33RuntimeOutcome {
  return {
    status: 'refused',
    reason,
    group,
    runtime,
    ...(requiredLevel !== undefined ? { requiredLevel } : {}),
    detail: truncate(detail),
  };
}

function levelInfoText(infos: readonly LevelInfo[], level: SandboxLevel): string {
  const info = infos.find((l) => l.level === level);
  return info ? `${info.label} (${info.reason ?? 'reported by the sandbox backend'})` : 'not reported by the sandbox backend';
}

async function licenceGateAllows(runtime: string, deps: Oa33RuntimeDeps): Promise<boolean> {
  try {
    if (typeof deps?.licenceGate === 'function') {
      return (await deps.licenceGate(runtime)) === true;
    }
    return deps?.licenceGatePassed === true;
  } catch {
    return false;
  }
}

async function runtimeIsPresent(runtime: string, deps: Oa33RuntimeDeps): Promise<boolean> {
  if (typeof deps?.runtimePresent !== 'function') return false;
  try {
    return (await deps.runtimePresent(runtime)) === true;
  } catch {
    return false;
  }
}

/**
 * Admit one lab runtime reference per its OA-33 group (task 5.3). Order is
 * deliberate and fail-closed: shape first, then Group D refused by name
 * (before any probe, gate or level check — nothing is sent), then the
 * closed-group check, then per-group rules — Group A profile-need +
 * licence gate, Group B detection only, Group C intentionally-vulnerable
 * + sandbox floor. Admission decides only: the injected fetcher is never
 * called in any branch. Never throws to the caller.
 */
export async function admitOa33Runtime(
  input: Oa33RuntimeRequest,
  deps: Oa33RuntimeDeps,
): Promise<Oa33RuntimeOutcome> {
  const raw: unknown = input;
  const request: Record<string, unknown> = isRecord(raw) ? raw : {};
  const labId = nonEmptyString(request['labId']);
  const runtimeRaw = nonEmptyString(request['runtime']);
  if (labId === null || runtimeRaw === null) {
    return refused(
      'invalid-request',
      'unknown',
      runtimeRaw,
      'OA-33 runtime admission needs a non-empty labId and runtime name; refusing fail-closed, nothing fetched, probed or sent',
    );
  }

  const classified = classifyPlaygroundRuntimeReference(runtimeRaw);
  const runtime = classified.runtime;

  // Group D first, before any seam runs: refused by name, nothing sent.
  if (classified.group === 'D') {
    return refused(
      'refused-group-d',
      'D',
      runtime !== '' ? runtime : runtimeRaw,
      `runtime "${truncate(runtimeRaw)}" is an OA-33 Group D hosted service (${OA33_GROUP_D_RUNTIMES.join(', ')}); refused by name — nothing is sent to any third party, and no learner code or data leaves the machine`,
    );
  }
  if (classified.group === 'unknown') {
    return refused(
      'unknown-runtime',
      'unknown',
      runtime !== '' ? runtime : runtimeRaw,
      `unknown runtime "${truncate(runtimeRaw)}" is in no OA-33 group (Group A: ${OA33_GROUP_A_RUNTIMES.join(', ')}; Group B: ${OA33_GROUP_B_RUNTIMES.join(', ')}; Group C: ${OA33_GROUP_C_RUNTIME}; Group D: ${OA33_GROUP_D_RUNTIMES.join(', ')}); refusing fail-closed, nothing fetched, probed or sent`,
    );
  }

  if (classified.group === 'A') {
    const groupARuntime = runtime as Oa33GroupARuntime;
    if (request['profileNeedsRuntime'] !== true) {
      return {
        status: 'not-needed',
        group: 'A',
        runtime: groupARuntime,
        detail: `no selected profile needs the "${groupARuntime}" Group A pack; nothing is fetched on a clean Essential install`,
      };
    }
    if (!(await licenceGateAllows(groupARuntime, deps ?? {}))) {
      return refused(
        'licence-gate-refused',
        'A',
        groupARuntime,
        `runtime "${groupARuntime}" has not passed the R-N19 licence gate, so no fetch is authorised for it; the gate runs before any fetch — refused, nothing fetched`,
      );
    }
    return {
      status: 'admitted',
      group: 'A',
      runtime: groupARuntime,
      fetchAuthorized: true,
      detail: `runtime "${groupARuntime}" is an OA-33 Group A optional pack admitted for fetch for this profile only, after the R-N19 licence gate passed; admission decides only — nothing is fetched in this slice`,
    };
  }

  if (classified.group === 'B') {
    const unlockHint = `install ${runtime} to unlock`;
    if (!(await runtimeIsPresent(runtime, deps ?? {}))) {
      return {
        status: 'locked',
        group: 'B',
        runtime,
        unlockHint,
        detail: `${unlockHint}: the "${runtime}" Group B tool is not installed; DevWeft installs nothing — Group B tools are detect-only, never installed, downloaded or bundled by DevWeft, and the rest of the lab stays usable (data reading and deterministic work continue)`,
      };
    }
    return {
      status: 'detected',
      group: 'B',
      runtime,
      detail: `the "${runtime}" Group B tool is detected (installed by the user themselves); DevWeft installs nothing and fetches nothing — a lab may use it only through the existing ports and the sandbox floor`,
    };
  }

  // Group C: sandbox-only, local, intentionally vulnerable variants only.
  if (request['intentionallyVulnerable'] !== true) {
    return refused(
      'group-c-not-intentionally-vulnerable',
      'C',
      OA33_GROUP_C_RUNTIME,
      `runtime "${OA33_GROUP_C_RUNTIME}" (OWASP Juice Shop) is an OA-33 Group C sandbox-only runtime for intentionally vulnerable security-lab variants only; this variant is not marked intentionally vulnerable — refused, nothing starts`,
    );
  }
  const requiredLevel = OA33_GROUP_C_REQUIRED_LEVEL;
  if (typeof deps?.levels?.levels !== 'function') {
    return refused(
      'below-sandbox-floor',
      'C',
      OA33_GROUP_C_RUNTIME,
      `runtime "${OA33_GROUP_C_RUNTIME}" requires sandbox level ${requiredLevel}, but no sandbox levels probe is configured — refused unconditionally naming L1, with no override and no L0 fallback, never downgraded to L0 (reduced isolation); nothing starts`,
      requiredLevel,
    );
  }
  let infos: LevelInfo[];
  try {
    infos = await deps.levels.levels();
  } catch (err) {
    return refused(
      'below-sandbox-floor',
      'C',
      OA33_GROUP_C_RUNTIME,
      `runtime "${OA33_GROUP_C_RUNTIME}" requires sandbox level ${requiredLevel}, which could not be probed (${err instanceof Error ? err.message : String(err)}) — refused unconditionally naming L1, with no override and no L0 fallback, never downgraded to L0 (reduced isolation); nothing starts`,
      requiredLevel,
    );
  }
  if (!Array.isArray(infos)) {
    return refused(
      'below-sandbox-floor',
      'C',
      OA33_GROUP_C_RUNTIME,
      `runtime "${OA33_GROUP_C_RUNTIME}" requires sandbox level ${requiredLevel}, but the levels probe returned no usable report — refused unconditionally naming L1, with no override and no L0 fallback, never downgraded to L0 (reduced isolation); nothing starts`,
      requiredLevel,
    );
  }
  const floorRank = levelRank(requiredLevel);
  const admitted = infos
    .filter((l) => l.available === true && levelRank(l.level) >= floorRank)
    .sort((a, b) => levelRank(a.level) - levelRank(b.level))[0];
  if (admitted) {
    return {
      status: 'admitted',
      group: 'C',
      runtime: OA33_GROUP_C_RUNTIME,
      fetchAuthorized: false,
      requiredLevel,
      level: admitted.level,
      label: admitted.label,
      detail: `runtime "${OA33_GROUP_C_RUNTIME}" (OWASP Juice Shop) is admitted sandbox-only: it runs locally inside the sandbox floor at ${admitted.level} (required ${requiredLevel}) for this intentionally vulnerable variant; nothing is fetched in this slice`,
    };
  }
  const highest = infos
    .filter((l) => l.available === true)
    .sort((a, b) => levelRank(b.level) - levelRank(a.level))[0];
  const availableText = highest
    ? `${highest.label} is the highest isolation available`
    : 'no sandbox level is available';
  return refused(
    'below-sandbox-floor',
    'C',
    OA33_GROUP_C_RUNTIME,
    `runtime "${OA33_GROUP_C_RUNTIME}" (OWASP Juice Shop) requires sandbox level ${requiredLevel} (${levelInfoText(infos, requiredLevel)}), which is unavailable; ${availableText} — refused unconditionally naming the required level L1, with no override and no L0 fallback (reduced isolation cannot run an intentionally vulnerable variant); nothing starts`,
    requiredLevel,
  );
}
