// Sandbox-floor enforcement for every scale activity
// (learning-scales-and-comprehension task 3.3, DW-026/DW-025; EDU-02/EDU-06
// checking; AC-19; ADR-013/021/026; scales design D5; pack-trust R-Q03 D6):
// the server-side admission gate between a pack's references and the settled
// primitive-execution seam (`primitives-exec.ts`). The floor is absolute and
// inherited unchanged at every scale (challenge/lab/mission alike):
//
// - pack-referenced **runners** (labs, actions) start only at **L1**;
// - pack-referenced **validators** start only at **L2 sealed**;
// - **no L0 fallback and no silent downgrade**: a missing required level
//   refuses naming the level (an L0-only host — native Windows — refuses
//   honestly while reading the pack's data still works, because reading
//   needs no sandbox at all);
// - a **missing interpreter/runtime refuses without download**: presence is
//   only ever *probed* through the injected `runtimePresent` seam (Group B
//   detect-only tools show `install X to unlock`; Group A optional pack
//   runtimes name the missing runtime). No probe configured, or a throwing
//   probe, refuses fail-closed — a runtime is never assumed present, and
//   nothing here downloads, installs or touches the network;
// - **pack code is refused at load/admission**: executable body fields
//   (at any depth) refuse the pack before anything runs; only host-reviewed
//   validator/action references may affect evidence.
//
// This module composes over primitives-exec's settled seams and never
// weakens them: every admitted call still resolves through
// `resolveValidatorRef`/`resolveActionRef`, and a floor refusal starts no
// process and invokes no host operation (proven by counting seams in
// scale-floor.test.ts). Deterministic offline tests; Node built-ins only.
import {
  resolveActionRef,
  resolveValidatorRef,
  type ActionRefBody,
  type HostAction,
  type HostValidator,
  type LabAdmissionLevels,
  type PrimitiveExecRefusalReason,
  type ValidatorRefBody,
} from './primitives-exec.ts';
import type { CheckRunContext, CheckResult, RegisteredCheckParams } from './checks.ts';
import type { PrimitivePack } from './primitives.ts';
import type { SandboxLevel } from '../sandbox/index.ts';

/** The execution roles a scale activity can declare (R-Q03 D6 table). */
export type ScaleActivityKind = 'runner' | 'lab' | 'action' | 'validator';

/**
 * The absolute floor for an activity kind (R-Q03 D6; scales D5): runners,
 * labs and actions require L1; validators require L2 sealed. There is no
 * kind whose floor is L0 — a pack may never request below the floor, and a
 * higher declared level is honoured where the probe passes.
 */
export function requiredSandboxLevelFor(kind: ScaleActivityKind): 'L1' | 'L2' {
  return kind === 'validator' ? 'L2' : 'L1';
}

/** Closed refusal-reason set for the scale floor gate, stable for callers/tests. */
export type ScaleFloorRefusalReason =
  | 'invalid-activity'
  | 'sandbox-level-unavailable'
  | 'missing-runtime'
  | 'pack-code'
  | 'unregistered-validator'
  | 'unregistered-action'
  | 'invalid-ref';

/** One scale activity seeking admission at the floor. */
export interface ScaleActivityInput {
  /** Stable activity/lab/primitive id, named in refusals. */
  id: string;
  kind: ScaleActivityKind;
  /**
   * Declared sandbox level, if any. Honoured only at or above the kind's
   * floor: declaring L0 for a runner still requires L1 (never a downgrade);
   * declaring L2 for a runner requires L2 sealed.
   */
  requiredSandboxLevel?: SandboxLevel | undefined;
  /**
   * Optional interpreter/runtime this activity needs (e.g. `qemu`,
   * `pyodide`). Presence is probed via `ScaleActivityDeps.runtimePresent`;
   * absent evidence refuses — nothing is ever downloaded or installed.
   */
  runtime?: string | undefined;
  /** Authored deterministic alternative kept available when refused (AC-19). */
  deterministicAlternative?: string | undefined;
}

/** A `lab` admission input: kinds the floor as a runner, plus its declared level. */
export interface ScaleLabInput {
  id: string;
  requiredSandboxLevel?: SandboxLevel | undefined;
  runtime?: string | undefined;
  deterministicAlternative?: string | undefined;
}

/** Host probes the floor consults. Both are injected; neither defaults to "yes". */
export interface ScaleActivityDeps {
  /** Sandbox level probe (`SandboxBackend.levels()`), the single source of truth. */
  levels: LabAdmissionLevels;
  /**
   * Runtime presence probe: pure detection only (which/lookup). Returning
   * false, throwing, or omitting the probe refuses a runtime-needing
   * activity naming the runtime — never an install/download attempt.
   */
  runtimePresent?: ((runtime: string) => boolean | Promise<boolean>) | undefined;
}

export type ScaleActivityOutcome =
  | { ok: true; id: string; kind: ScaleActivityKind; level: SandboxLevel; label: string }
  | {
      ok: false;
      reason: ScaleFloorRefusalReason;
      detail: string;
      requiredLevel?: SandboxLevel | undefined;
      runtime?: string | undefined;
      deterministicAlternative: string | null;
    };

export type ScalePackOutcome =
  | { ok: true; packId: string; scale: PrimitivePack['scale'] }
  | { ok: false; reason: ScaleFloorRefusalReason; primitiveId: string | null; detail: string };

const SANDBOX_LEVELS: readonly SandboxLevel[] = ['L0', 'L1', 'L2'];
const levelRank = (level: SandboxLevel): number => SANDBOX_LEVELS.indexOf(level);
const ACTIVITY_KINDS: readonly ScaleActivityKind[] = ['runner', 'lab', 'action', 'validator'];

// Executable-content field names refused anywhere in a pack body, at any
// depth (mirrors the primitives loader's EXECUTABLE_BODY_KEYS and
// primitives-exec's hasArbitraryCode list — defence in depth for packs that
// bypassed the loader).
const EXECUTABLE_FIELD_NAMES: ReadonlySet<string> = new Set([
  'script', 'code', 'js', 'javascript', 'eval', 'source', 'src', 'command',
  'shell', 'exec', 'handler', 'onClick', 'onload',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

/** Depth-bounded search for an executable field name anywhere in a body. */
function findExecutableField(value: unknown, depth: number): string | null {
  if (depth > 16) return null;
  if (Array.isArray(value)) {
    for (const entry of value) {
      const found = findExecutableField(entry, depth + 1);
      if (found !== null) return found;
    }
    return null;
  }
  if (!isRecord(value)) return null;
  for (const [key, entry] of Object.entries(value)) {
    if (EXECUTABLE_FIELD_NAMES.has(key)) return key;
    const found = findExecutableField(entry, depth + 1);
    if (found !== null) return found;
  }
  return null;
}

function floorRefusal(
  input: ScaleActivityInput,
  reason: ScaleFloorRefusalReason,
  detail: string,
  extra: { requiredLevel?: SandboxLevel | undefined; runtime?: string | undefined } = {},
): ScaleActivityOutcome {
  return {
    ok: false,
    reason,
    detail,
    ...(extra.requiredLevel !== undefined ? { requiredLevel: extra.requiredLevel } : {}),
    ...(extra.runtime !== undefined ? { runtime: extra.runtime } : {}),
    deterministicAlternative: nonEmptyString(input.deterministicAlternative),
  };
}

/**
 * Admit one scale activity at the absolute floor (fail-closed, server-side).
 * Order is deliberate: shape and pack-code checks first, then the runtime
 * presence probe (detection only — never a download/install), then the
 * sandbox level probe. Any malformed input, missing probe, or throwing
 * probe refuses with the reason named; nothing throws to the caller and no
 * process starts here — admission only decides.
 */
export async function admitScaleActivity(
  input: ScaleActivityInput,
  deps: ScaleActivityDeps,
): Promise<ScaleActivityOutcome> {
  const raw: unknown = input;
  const rawRecord: Record<string, unknown> | null = isRecord(raw) ? raw : null;
  const id = rawRecord !== null ? nonEmptyString(rawRecord.id) : null;
  const kind = rawRecord !== null ? rawRecord.kind : undefined;
  if (id === null || typeof kind !== 'string' || !(ACTIVITY_KINDS as readonly string[]).includes(kind)) {
    return {
      ok: false,
      reason: 'invalid-activity',
      detail: 'scale activity admission needs a non-empty id and a kind of runner, lab, action or validator',
      deterministicAlternative: isRecord(raw) ? nonEmptyString(raw.deterministicAlternative) : null,
    };
  }
  const activityKind = kind as ScaleActivityKind;
  const declared = rawRecord?.requiredSandboxLevel;
  if (
    declared !== undefined &&
    (typeof declared !== 'string' || !(SANDBOX_LEVELS as readonly string[]).includes(declared))
  ) {
    return floorRefusal(input, 'invalid-activity', `activity "${id}" declares an unknown sandbox level "${String(declared)}"`);
  }
  const floor = requiredSandboxLevelFor(activityKind);
  const requiredLevel: SandboxLevel =
    declared !== undefined && levelRank(declared as SandboxLevel) > levelRank(floor)
      ? (declared as SandboxLevel)
      : floor;

  // Pack code never runs: an activity carrying executable content refuses
  // before any probe, exactly as at primitive load.
  const codeField = findExecutableField(raw, 0);
  if (codeField !== null) {
    return floorRefusal(
      input,
      'pack-code',
      `activity "${id}" carries executable content (field "${codeField}"); packs are data only — name a host-reviewed runner or validator instead`,
      { requiredLevel },
    );
  }

  // Missing interpreter/runtime: detected, never fetched. No configured
  // probe refuses too — presence is never assumed.
  const runtime = nonEmptyString(rawRecord?.runtime);
  if (runtime !== null || rawRecord?.runtime !== undefined) {
    const runtimeName = runtime ?? String(rawRecord?.runtime);
    if (runtime === null) {
      return floorRefusal(input, 'invalid-activity', `activity "${id}" declares a malformed runtime name`, { requiredLevel });
    }
    if (typeof deps?.runtimePresent !== 'function') {
      return floorRefusal(
        input,
        'missing-runtime',
        `activity "${id}" needs runtime "${runtimeName}", which is unavailable: no presence probe is configured, so the runtime is not assumed present (install ${runtimeName} to unlock); nothing is downloaded or installed`,
        { requiredLevel, runtime: runtimeName },
      );
    }
    let present = false;
    try {
      present = (await deps.runtimePresent(runtimeName)) === true;
    } catch {
      present = false;
    }
    if (!present) {
      return floorRefusal(
        input,
        'missing-runtime',
        `activity "${id}" needs runtime "${runtimeName}", which is not installed (install ${runtimeName} to unlock); the step is refused as unavailable and no download, install or network call is attempted`,
        { requiredLevel, runtime: runtimeName },
      );
    }
  }

  // Sandbox floor: the required level must probe available. A missing or
  // throwing levels probe refuses fail-closed; there is no L0 fallback.
  if (typeof deps?.levels?.levels !== 'function') {
    return floorRefusal(
      input,
      'sandbox-level-unavailable',
      `activity "${id}" requires sandbox level ${requiredLevel}, but no sandbox levels probe is configured — refusing fail-closed, never downgraded to L0 (reduced isolation)`,
      { requiredLevel },
    );
  }
  let infos;
  try {
    infos = await deps.levels.levels();
  } catch (err) {
    return floorRefusal(
      input,
      'sandbox-level-unavailable',
      `activity "${id}" requires sandbox level ${requiredLevel}, which could not be probed (${err instanceof Error ? err.message : String(err)}) — refusing fail-closed, never downgraded to L0 (reduced isolation)`,
      { requiredLevel },
    );
  }
  const info = Array.isArray(infos) ? infos.find((l) => l.level === requiredLevel) : undefined;
  if (info?.available === true) {
    return { ok: true, id, kind: activityKind, level: requiredLevel, label: nonEmptyString(info.label) ?? requiredLevel };
  }
  const highest = (Array.isArray(infos) ? infos : [])
    .filter((l) => l.available === true)
    .sort((a, b) => levelRank(b.level) - levelRank(a.level))[0];
  const availableText = highest
    ? `${highest.label} is the highest isolation available`
    : 'no sandbox level is available';
  return floorRefusal(
    input,
    'sandbox-level-unavailable',
    `activity "${id}" requires sandbox level ${requiredLevel}, which is unavailable (${info?.reason ?? 'level not reported by the backend'}); ${availableText} — refused naming the required level, never downgraded to L0 (reduced isolation)`,
    { requiredLevel },
  );
}

/**
 * Admit a scale `lab` at the floor. Unlike the primitive seam's historical
 * L0 default, a lab is a runner: whatever level it declares (including L0),
 * the effective requirement is at least L1, and anything above the floor is
 * honoured only where that level probes available (AC-19).
 */
export async function admitScaleLab(
  input: ScaleLabInput,
  deps: ScaleActivityDeps,
): Promise<ScaleActivityOutcome> {
  return admitScaleActivity({ ...input, kind: 'lab' }, deps);
}

/**
 * Load-time pack-code refusal re-check (R-Q03 scenarios): scan every
 * primitive body — at any depth, including a string body posing as code —
 * for executable content. Defence in depth for packs constructed in code
 * that bypassed the loader (`loadPrimitivePack`/`validatePrimitives` refuse
 * the same content at load from disk). Reading a clean data-only pack needs
 * no sandbox and consults no probe here.
 */
export function admitScalePack(pack: unknown): ScalePackOutcome {
  if (!isRecord(pack) || !Array.isArray(pack['primitives'])) {
    return {
      ok: false,
      reason: 'invalid-activity',
      primitiveId: null,
      detail: 'scale pack admission needs a primitive pack with a primitives list',
    };
  }
  const packId = nonEmptyString(pack['id']) ?? '';
  const scale = (pack['scale'] as PrimitivePack['scale'] | undefined) ?? null;
  for (const primitive of pack['primitives'] as unknown[]) {
    if (!isRecord(primitive)) continue;
    const primitiveId = nonEmptyString(primitive['id']);
    const where = primitiveId !== null ? `primitive "${primitiveId}"` : 'a primitive';
    const body: unknown = primitive['body'];
    if (typeof body === 'string' && body.trim() !== '') {
      return {
        ok: false,
        reason: 'pack-code',
        primitiveId,
        detail: `${where} carries a string body posing as code; packs are data only and execute no code — refused at admission`,
      };
    }
    const field = findExecutableField(body, 0) ?? findExecutableField(primitive, 0);
    if (field !== null) {
      return {
        ok: false,
        reason: 'pack-code',
        primitiveId,
        detail: `${where} carries executable code (field "${field}"); packs execute no code — only host-reviewed validator references may affect evidence, refused at admission`,
      };
    }
  }
  return { ok: true, packId, scale };
}

export interface RunScaleValidatorDeps extends ScaleActivityDeps {
  checkContext: CheckRunContext;
  /** Check params supplied by the host (not pack data). */
  params?: RegisteredCheckParams | undefined;
  /** Extra host-registered validators the ref may resolve to. */
  validators?: readonly HostValidator[] | undefined;
  /** Optional runtime the validator needs (probed, never downloaded). */
  runtime?: string | undefined;
  deterministicAlternative?: string | undefined;
}

export interface RunScaleActionDeps extends ScaleActivityDeps {
  /** Host-reviewed operations registered by the host. */
  actions?: readonly HostAction[] | undefined;
  /** Input supplied by the host (not pack data). */
  input?: unknown;
  runtime?: string | undefined;
  deterministicAlternative?: string | undefined;
}

export type ScaleValidatorOutcome =
  | { ok: true; ref: string; level: SandboxLevel; result: CheckResult }
  | {
      ok: false;
      reason: ScaleFloorRefusalReason;
      ref: string;
      detail: string;
      requiredLevel?: SandboxLevel | undefined;
      runtime?: string | undefined;
      deterministicAlternative: string | null;
    };

export type ScaleActionOutcome =
  | { ok: true; ref: string; level: SandboxLevel; detail: string }
  | {
      ok: false;
      reason: ScaleFloorRefusalReason;
      ref: string;
      detail: string;
      requiredLevel?: SandboxLevel | undefined;
      runtime?: string | undefined;
      deterministicAlternative: string | null;
    };

function mapExecReason(reason: PrimitiveExecRefusalReason): ScaleFloorRefusalReason {
  switch (reason) {
    case 'arbitrary-code': return 'pack-code';
    case 'unregistered-validator': return 'unregistered-validator';
    case 'unregistered-action': return 'unregistered-action';
    case 'invalid-ref': return 'invalid-ref';
    case 'sandbox-level-unavailable': return 'sandbox-level-unavailable';
    default: return 'invalid-ref';
  }
}

/**
 * Run a `validator-ref` only after floor admission at L2 sealed. Below the
 * floor nothing starts: no check runs and no seam is touched. At the floor
 * the call delegates unchanged to primitives-exec's settled
 * `resolveValidatorRef` (registered checks / host validators only).
 */
export async function runScaleValidatorRef(
  body: ValidatorRefBody,
  deps: RunScaleValidatorDeps,
): Promise<ScaleValidatorOutcome> {
  const ref = isRecord(body) ? (nonEmptyString(body.ref) ?? '') : '';
  const admitted = await admitScaleActivity(
    {
      id: ref !== '' ? ref : 'validator',
      kind: 'validator',
      ...(deps.runtime !== undefined ? { runtime: deps.runtime } : {}),
      ...(deps.deterministicAlternative !== undefined
        ? { deterministicAlternative: deps.deterministicAlternative }
        : {}),
    },
    deps,
  );
  if (!admitted.ok) {
    return {
      ok: false,
      reason: admitted.reason,
      ref,
      detail: admitted.detail,
      ...(admitted.requiredLevel !== undefined ? { requiredLevel: admitted.requiredLevel } : {}),
      ...(admitted.runtime !== undefined ? { runtime: admitted.runtime } : {}),
      deterministicAlternative: admitted.deterministicAlternative,
    };
  }
  const outcome = await resolveValidatorRef(body, {
    checkContext: deps.checkContext,
    params: deps.params,
    validators: deps.validators,
  });
  if (!outcome.ok) {
    return {
      ok: false,
      reason: mapExecReason(outcome.reason),
      ref: outcome.ref,
      detail: outcome.detail,
      requiredLevel: admitted.level,
      deterministicAlternative: nonEmptyString(deps.deterministicAlternative),
    };
  }
  return { ok: true, ref: outcome.ref, level: admitted.level, result: outcome.result };
}

/**
 * Run an `action-ref` only after floor admission at L1 (actions are
 * runners). Below the floor no host operation is invoked; at the floor the
 * call delegates unchanged to primitives-exec's settled `resolveActionRef`.
 */
export async function runScaleActionRef(
  body: ActionRefBody,
  deps: RunScaleActionDeps,
): Promise<ScaleActionOutcome> {
  const ref = isRecord(body) ? (nonEmptyString(body.ref) ?? '') : '';
  const admitted = await admitScaleActivity(
    {
      id: ref !== '' ? ref : 'action',
      kind: 'action',
      ...(deps.runtime !== undefined ? { runtime: deps.runtime } : {}),
      ...(deps.deterministicAlternative !== undefined
        ? { deterministicAlternative: deps.deterministicAlternative }
        : {}),
    },
    deps,
  );
  if (!admitted.ok) {
    return {
      ok: false,
      reason: admitted.reason,
      ref,
      detail: admitted.detail,
      ...(admitted.requiredLevel !== undefined ? { requiredLevel: admitted.requiredLevel } : {}),
      ...(admitted.runtime !== undefined ? { runtime: admitted.runtime } : {}),
      deterministicAlternative: admitted.deterministicAlternative,
    };
  }
  const outcome = await resolveActionRef(body, { input: deps.input, actions: deps.actions });
  if (!outcome.ok) {
    return {
      ok: false,
      reason: mapExecReason(outcome.reason),
      ref: outcome.ref,
      detail: outcome.detail,
      requiredLevel: admitted.level,
      deterministicAlternative: nonEmptyString(deps.deterministicAlternative),
    };
  }
  return { ok: true, ref: outcome.ref, level: admitted.level, detail: outcome.detail };
}
