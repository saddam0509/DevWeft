// Host-only execution seam for learning primitives (DW-026/DW-023; ECO-09;
// ADR-021/022/028; learning-primitives-and-progress design D2/D7, task 2.2).
// Packs are data: a primitive body may *name* a validator or an action by
// reference, but only registrations the host itself supplies may run — the
// settled registered-check engines (`REGISTERED_CHECKS` / `runRegisteredCheck`
// in checks.ts) plus any host validators/actions the caller injects. Pack-
// supplied code of any kind (a `script` field, arbitrary JavaScript in a
// playground) is refused fail-closed and never executed or imported. Labs are
// admitted only at the sandbox level they declare: when that level is
// unavailable the lab is blocked naming the required level — never silently
// downgraded to reduced isolation (L0). Playground primitives run only the
// host allowlisted components below, always with their authored accessible
// text alternative; a refused playground degrades to that text alternative,
// or reports unavailable when none was authored. Node built-ins only; the
// check/seam I/O stays behind the injected contexts from checks.ts.
//
// Task 2.1's loader owns the pack body shapes: a validated validator-ref /
// action-ref body is only `{ ref }`. This seam consumes those refs through
// the host-side invocation objects below — the host derives the invocation
// from the validated body's `ref` and supplies check params / action input
// itself, so pack data never carries params, input or code.
import { runRegisteredCheck, type CheckResult, type CheckRunContext, type RegisteredCheckParams } from './checks.ts';
import { REGISTERED_CHECKS, type MissionCheckId } from './missions.ts';
import {
  HOST_REVIEWED_ACTIONS,
  PLAYGROUND_COMPONENTS,
  type ActionRefBody,
  type PlaygroundBody,
  type PlaygroundComponent,
  type ValidatorRefBody,
} from './primitives.ts';
import type { SandboxLevel, LevelInfo } from '../sandbox/index.ts';

/** Closed reason set for a refused pack-supplied execution reference. */
export type PrimitiveExecRefusalReason =
  | 'arbitrary-code'
  | 'unregistered-validator'
  | 'unregistered-action'
  | 'unregistered-playground'
  | 'invalid-ref'
  | 'sandbox-level-unavailable';

/**
 * Host-side invocation derived from a validated `validator-ref` body
 * (loader shape `{ ref }`, design D2): the ref names a registered check or a
 * host-registered validator, and the params are supplied by the host caller —
 * never by the pack. The body name intentionally differs from the loader's
 * `ValidatorRefBody` so the pack contract stays the single shape of that name.
 */
export interface ValidatorRefInvocation {
  /** Registered check id, or a host-registered validator id. */
  validator: string;
  /** Check params supplied by the host (not pack data). */
  params?: RegisteredCheckParams | undefined;
}

/** Host-side invocation derived from a validated `action-ref` body (`{ ref }`). */
export interface ActionRefInvocation {
  /** Host-reviewed operation id, registered by the host. */
  action: string;
  /** Input supplied by the host (not pack data). */
  input?: unknown;
}

/** The validated pack bodies this seam consumes (single source: primitives.ts). */
export type { ValidatorRefBody, ActionRefBody, PlaygroundBody };

/**
 * A `playground` host-side input (design D7): the loader's validated
 * `PlaygroundBody` (`{ component, textAlternative? }`) plus the primitive's
 * stable id for reporting. The loader already refuses non-allowlisted
 * components; this seam re-checks fail-closed for unvalidated callers.
 */
export interface PlaygroundBodyInput {
  id: string;
  /** Allowlisted host component id (see `HOST_PLAYGROUND_COMPONENTS`). */
  component?: string | undefined;
  /** Authored accessible text alternative (always honoured on degradation). */
  textAlternative?: string | undefined;
}

/** A `lab` host-side admission input (design D7): an environment spec, executed via the sandbox ports. */
export interface LabBodyInput {
  id: string;
  /** Sandbox level the lab requires; absent means L0 (reduced isolation). */
  requiredSandboxLevel?: SandboxLevel | undefined;
  /** Declared network posture (informational here; admission is by level). */
  network?: boolean | undefined;
}

/** One host-registered validator: host code, resolved by exact id. */
export interface HostValidator {
  id: string;
  run: (params: RegisteredCheckParams) => Promise<CheckResult>;
}

/** One host-reviewed operation: host code, resolved by exact id. */
export interface HostAction {
  id: string;
  run: (input: unknown) => Promise<{ detail: string }>;
}

/**
 * Host allowlist of playground components a pack may reference (design D7).
 * The pack contract lives in the 2.1 loader (`PLAYGROUND_COMPONENTS` in
 * primitives.ts) — execution consumes that single list so a component the
 * loader admits is exactly what this seam will run (R-Q04b review correction:
 * the two lists previously diverged).
 */
export const HOST_PLAYGROUND_COMPONENTS = PLAYGROUND_COMPONENTS;

export type HostPlaygroundComponent = PlaygroundComponent;

/** What a lab admission consults: the sandbox backend's level probe (`sandbox/index.ts`). */
export interface LabAdmissionLevels {
  levels(): Promise<LevelInfo[]>;
}

export type ValidatorRefOutcome =
  | { ok: true; ref: string; result: CheckResult }
  | { ok: false; reason: PrimitiveExecRefusalReason; ref: string; detail: string };

export type ActionRefOutcome =
  | { ok: true; ref: string; detail: string }
  | { ok: false; reason: PrimitiveExecRefusalReason; ref: string; detail: string };

export type PlaygroundOutcome =
  | { ok: true; component: string; mode: 'allowlisted'; textAlternative: string | null }
  | { ok: false; reason: PrimitiveExecRefusalReason; mode: 'text-alternative' | 'unavailable'; textAlternative: string | null; detail: string };

export type LabAdmissionOutcome =
  | { ok: true; level: SandboxLevel; label: string }
  | { ok: false; reason: PrimitiveExecRefusalReason; requiredLevel: SandboxLevel; detail: string };

const SANDBOX_LEVELS: readonly SandboxLevel[] = ['L0', 'L1', 'L2'];
const levelRank = (level: SandboxLevel): number => SANDBOX_LEVELS.indexOf(level);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * True when a pack body carries executable content of any kind: a `script`,
 * `code`, `js`, `javascript` or `eval` field, or a string body posing as one.
 * The seam never inspects-and-approves script text; presence alone refuses.
 */
function hasArbitraryCode(body: Record<string, unknown>): boolean {
  for (const key of ['script', 'code', 'js', 'javascript', 'eval', 'source']) {
    const v = body[key];
    if (typeof v === 'string' && v.trim() !== '') return true;
  }
  return false;
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function isRegisteredCheck(id: string): id is MissionCheckId {
  return (REGISTERED_CHECKS as readonly string[]).includes(id);
}

const HOST_ACTION_SET: ReadonlySet<string> = new Set<string>(HOST_REVIEWED_ACTIONS);

/**
 * Resolve and run a validated `validator-ref` body. The loader's
 * `ValidatorRefBody` is `{ ref }` — a name, never params or code. Only two
 * resolutions may execute: a settled registered check id (run through
 * `runRegisteredCheck` over the injected check context with host-supplied
 * params — the `params` dep wins; a pack body carrying a stray `params`
 * field is ignored, never passed through), or a host validator the caller
 * registered. A body carrying code of any kind, an unknown id, or a
 * malformed body refuses fail-closed and touches no seam.
 */
export async function resolveValidatorRef(
  body: ValidatorRefBody,
  deps: {
    checkContext: CheckRunContext;
    params?: RegisteredCheckParams | undefined;
    validators?: readonly HostValidator[] | undefined;
  },
): Promise<ValidatorRefOutcome> {
  const raw: unknown = body;
  if (!isRecord(raw)) {
    return { ok: false, reason: 'invalid-ref', ref: '', detail: 'validator-ref body is malformed (expected a validated body naming a validator ref)' };
  }
  if (hasArbitraryCode(raw)) {
    return { ok: false, reason: 'arbitrary-code', ref: nonEmptyString(raw.ref) ?? '', detail: 'validator-ref carries executable code; packs never execute code — name a host validator instead' };
  }
  const ref = nonEmptyString(raw.ref);
  if (ref === null) {
    return { ok: false, reason: 'invalid-ref', ref: '', detail: 'validator-ref body names no validator' };
  }
  const params: RegisteredCheckParams = isRecord(deps.params) ? deps.params : isRecord(raw.params) ? (raw.params as RegisteredCheckParams) : {};
  const host = deps.validators?.find((v) => v.id === ref);
  if (host) {
    const result = await host.run(params);
    return { ok: true, ref, result };
  }
  if (isRegisteredCheck(ref)) {
    const result = await runRegisteredCheck(ref, params, deps.checkContext);
    return { ok: true, ref, result };
  }
  return { ok: false, reason: 'unregistered-validator', ref, detail: `validator "${ref}" is not a registered check or a host-registered validator; refusing to run pack-supplied code` };
}

/**
 * Resolve and run a validated `action-ref` body. The loader's `ActionRefBody`
 * is `{ ref }` and admits only `HOST_REVIEWED_ACTIONS`; this seam re-checks
 * that allowlist fail-closed (defence in depth for bodies that never passed
 * the loader) and runs only a host-registered operation, with host-supplied
 * input (`deps.input` wins; a pack body's stray `input` field is ignored when
 * the host supplies one — otherwise the pack-supplied value is passed only
 * as data to the host operation, never executed). Anything else refuses
 * fail-closed and no operation is invoked.
 */
export async function resolveActionRef(
  body: ActionRefBody,
  deps: { input?: unknown; actions?: readonly HostAction[] | undefined },
): Promise<ActionRefOutcome> {
  const raw: unknown = body;
  if (!isRecord(raw)) {
    return { ok: false, reason: 'invalid-ref', ref: '', detail: 'action-ref body is malformed (expected a validated body naming an action ref)' };
  }
  if (hasArbitraryCode(raw)) {
    return { ok: false, reason: 'arbitrary-code', ref: nonEmptyString(raw.ref) ?? '', detail: 'action-ref carries executable code; packs never execute code — name a host-reviewed operation instead' };
  }
  const ref = nonEmptyString(raw.ref);
  if (ref === null) {
    return { ok: false, reason: 'invalid-ref', ref: '', detail: 'action-ref body names no action' };
  }
  if (!HOST_ACTION_SET.has(ref)) {
    return { ok: false, reason: 'unregistered-action', ref, detail: `action "${ref}" is not a host-reviewed operation; refusing to run pack-supplied code` };
  }
  const host = deps.actions?.find((a) => a.id === ref);
  if (!host) {
    return { ok: false, reason: 'unregistered-action', ref, detail: `action "${ref}" is not a host-registered operation; refusing to run pack-supplied code` };
  }
  const { detail } = await host.run(deps.input !== undefined ? deps.input : raw.input);
  return { ok: true, ref, detail };
}

/**
 * Resolve a `playground` body. Only an allowlisted host component may run,
 * and the authored text alternative is always returned alongside. A body
 * carrying JavaScript, or naming any other component, refuses and degrades
 * to the text alternative (or reports unavailable when none was authored) —
 * the playground never executes pack-supplied code.
 */
export function resolvePlayground(body: PlaygroundBodyInput): PlaygroundOutcome {
  const raw: unknown = body;
  const textAlternative = isRecord(raw) ? nonEmptyString(raw.textAlternative) : null;
  const degraded = (reason: PrimitiveExecRefusalReason, detail: string): PlaygroundOutcome => ({
    ok: false,
    reason,
    mode: textAlternative !== null ? 'text-alternative' : 'unavailable',
    textAlternative,
    detail,
  });
  if (!isRecord(raw)) {
    return degraded('invalid-ref', 'playground body is malformed (expected a validated playground body)');
  }
  if (hasArbitraryCode(raw)) {
    return degraded('arbitrary-code', 'playground carries executable JavaScript; only allowlisted host components run, and the text alternative is shown instead');
  }
  const component = nonEmptyString(raw.component);
  if (component === null) {
    return degraded('unregistered-playground', 'playground names no component; showing its text alternative or reporting unavailable');
  }
  if (!(HOST_PLAYGROUND_COMPONENTS as readonly string[]).includes(component)) {
    return degraded('unregistered-playground', `playground component "${component}" is not an allowlisted host component; showing its text alternative or reporting unavailable`);
  }
  return { ok: true, component, mode: 'allowlisted', textAlternative };
}

/**
 * Admit a `lab` body to the sandbox level it requires. The declared level
 * (default L0) must be available per the backend's `levels()` probe; a lab
 * requiring L1/L2 while only reduced isolation (L0) is available is blocked
 * naming the required level — no process starts, no silent downgrade, and
 * any authored deterministic alternative stays available to the caller.
 */
export async function admitLab(body: LabBodyInput, deps: { levels: LabAdmissionLevelsCandidate }): Promise<LabAdmissionOutcome> {
  const raw: unknown = body;
  if (!isRecord(raw)) {
    return { ok: false, reason: 'invalid-ref', requiredLevel: 'L0', detail: 'lab body is malformed (expected a lab admission input)' };
  }
  if (hasArbitraryCode(raw)) {
    return { ok: false, reason: 'arbitrary-code', requiredLevel: 'L0', detail: 'lab carries executable code; labs are environment specifications executed by the host sandbox ports, never pack code' };
  }
  const declared = raw.requiredSandboxLevel === undefined ? 'L0' : raw.requiredSandboxLevel;
  if (typeof declared !== 'string' || !(SANDBOX_LEVELS as readonly string[]).includes(declared)) {
    return { ok: false, reason: 'invalid-ref', requiredLevel: 'L0', detail: `lab declares an unknown sandbox level "${String(declared)}"` };
  }
  const requiredLevel = declared as SandboxLevel;
  const infos = await deps.levels.levels();
  const info = infos.find((l) => l.level === requiredLevel);
  if (info?.available) {
    return { ok: true, level: requiredLevel, label: info.label };
  }
  const highest = infos
    .filter((l) => l.available)
    .sort((a, b) => levelRank(b.level) - levelRank(a.level))[0];
  const availableText = highest ? `${highest.label} is the highest isolation available` : 'no sandbox level is available';
  return {
    ok: false,
    reason: 'sandbox-level-unavailable',
    requiredLevel,
    detail: `lab requires sandbox level ${requiredLevel}, which is unavailable (${info?.reason ?? 'level not reported by the backend'}); ${availableText} — the lab is blocked, never downgraded`,
  };
}

/** Structural alias so callers may pass a partial levels probe fail-closed. */
export type LabAdmissionLevelsCandidate = LabAdmissionLevels;
