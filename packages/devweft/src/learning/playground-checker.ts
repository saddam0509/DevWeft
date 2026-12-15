// Host-reviewed validator authority for playgrounds
// (learning-playgrounds task 4.1 checker core, DW-026/DW-023; EDU-03/EDU-06;
// AC-19; ADR-021/022; playgrounds design D6): browser-reported output is an
// observation recorded only as a self-reported claim — it can be forged by
// the frame, the pack or a compromised runtime, so it verifies nothing by
// itself. Verification requires a host-reviewed validator to re-run the
// submitted code at L2 sealed (the pack-trust floor for validators, R-Q03
// D6, admitted here over the sandbox `levels()` probe) and its output to
// match the expected output when one is named. No L2 probe configured, a
// level below L2, a throwing validator or a failing/mismatched re-run all
// leave the claim self-reported naming why — never a silent pass, never an
// L0/L1 downgrade, and the validator is never invoked below the floor.
//
// The checker records claims (`recordBrowserReportedOutput` forces
// `trust: 'self-reported', verified: false` whatever the caller asserts),
// so no code path in this seam can mint a verified record from browser
// data. Pack-supplied executable content refuses at load naming the field
// with the authored text alternative shown (D6; R-Q03 executable refusal),
// reusing the settled playground-component allowlist — defence in depth for
// bodies that bypassed the primitive loader. The sandboxed-iframe serving
// and runtime detection are section 3 (tasks 3.1/3.2, separate task): this
// module is the authority core that serving layer composes over. Node
// built-ins only; no network, no execution of pack or submitted code here —
// the host validator seam is injected host code.
import { PLAYGROUND_COMPONENTS } from './primitives.ts';
import type { SandboxLevel } from '../sandbox/index.ts';

/** Trust label recorded for every playground check claim (design D6). */
export type PlaygroundClaimTrust = 'self-reported' | 'host-verified';

/** One recorded check claim: browser data stays a claim, never evidence. */
export interface PlaygroundCheckRecord {
  playgroundId: string;
  /** The exact submitted code the host validator re-ran (absent pre-check). */
  submittedCode?: string | undefined;
  /** Browser-reported output, kept verbatim as untrusted data. */
  browserOutput: string;
  /** Host re-run output, present only when L2 admission let the validator run. */
  hostOutput?: string | undefined;
  /** Host validator id that produced the verified result, when verified. */
  validatorId?: string | undefined;
  trust: PlaygroundClaimTrust;
  /** True only for a host-verified record; browser claims are always false. */
  verified: boolean;
}

export type PlaygroundSelfReportedReason =
  | 'host-validator-unavailable'
  | 'sandbox-level-unavailable'
  | 'host-rerun-failed'
  | 'host-output-mismatch';

export type PlaygroundCheckerOutcome =
  | { status: 'verified'; record: PlaygroundCheckRecord }
  | {
      status: 'self-reported';
      record: PlaygroundCheckRecord;
      reason: PlaygroundSelfReportedReason;
      detail: string;
    }
  | { status: 'refused'; reason: 'invalid-submission'; detail: string };

/** Host-reviewed validator: host code only, re-runs submitted code at L2. */
export interface HostPlaygroundValidator {
  id: string;
  rerun: (input: {
    playgroundId: string;
    submittedCode: string;
  }) => Promise<{ passed: boolean; output: string; detail?: string | undefined }>;
}

/** Sandbox level probe (the settled `SandboxBackend.levels()` shape). */
export interface PlaygroundCheckerLevels {
  levels(): Promise<Array<{ level: SandboxLevel; available: boolean; reason?: string | undefined; label?: string | undefined }>>;
}

export interface CheckPlaygroundSubmissionDeps {
  /** Host-reviewed validator re-running the submitted code; injected, never pack data. */
  validator?: HostPlaygroundValidator | undefined;
  /** Sandbox levels probe; absent refuses fail-closed (validator never invoked). */
  levels?: PlaygroundCheckerLevels | undefined;
}

export interface PlaygroundSubmission {
  playgroundId: string;
  submittedCode: string;
  /** Output reported from inside the browser frame — a claim, never proof. */
  browserOutput: string;
  /** Expected host output; when named, the host re-run must match it exactly. */
  expectedOutput?: string | undefined;
  /** Browser-side pass claim; always ignored as authority (recorded as data only). */
  claimedPassed?: boolean | undefined;
  /** Caller-asserted trust; always discarded — see recordBrowserReportedOutput. */
  trust?: unknown;
  /** Caller-asserted verification; always discarded — a claim can never self-verify. */
  verified?: unknown;
}

/** Size caps (fail-closed): a claim or submission beyond these refuses. */
export const PLAYGROUND_CHECK_LIMITS = {
  maxSubmittedCodeChars: 64 * 1024,
  maxOutputChars: 64 * 1024,
} as const;

const DETAIL_MAX = 2000;

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `…${text.slice(-DETAIL_MAX)}` : text;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

/**
 * Record browser-reported output as an unverified claim (design D6). The
 * coercion is deliberate and structural: whatever `trust`/`verified` a
 * caller (or a frame) asserts, the stored record is `self-reported` and
 * `verified: false`. Only `checkPlaygroundSubmission`'s host path can mint
 * a verified record.
 */
export function recordBrowserReportedOutput(input: {
  playgroundId: string;
  browserOutput: string;
  /** Accepted only to prove it is discarded; never honoured. */
  claimedPassed?: boolean | undefined;
  trust?: unknown;
  verified?: unknown;
}): PlaygroundCheckRecord {
  return {
    playgroundId: input.playgroundId,
    browserOutput: input.browserOutput,
    trust: 'self-reported',
    verified: false,
  };
}

function invalidSubmission(detail: string): PlaygroundCheckerOutcome {
  return { status: 'refused', reason: 'invalid-submission', detail };
}

function selfReported(
  record: PlaygroundCheckRecord,
  reason: PlaygroundSelfReportedReason,
  detail: string,
): PlaygroundCheckerOutcome {
  return { status: 'self-reported', record, reason, detail: truncate(detail) };
}

/**
 * Check one playground submission (tasks 4.1; design D6). The browser
 * output is first recorded as a self-reported claim; the claim verifies
 * only when a host-reviewed validator re-runs the submitted code after L2
 * admission and passes with output matching `expectedOutput` (when named).
 * Every other path — no validator, no/below-L2 probe, a throwing or failing
 * validator, an output mismatch — stays self-reported naming why, and the
 * forged browser output is preserved verbatim in the record so the mismatch
 * is visible. Malformed or oversized submissions refuse fail-closed.
 */
export async function checkPlaygroundSubmission(
  submission: PlaygroundSubmission,
  deps: CheckPlaygroundSubmissionDeps,
): Promise<PlaygroundCheckerOutcome> {
  const raw: unknown = submission;
  if (!isRecord(raw)) return invalidSubmission('a playground submission must be an object');
  const playgroundId = nonEmptyString(raw['playgroundId']);
  if (playgroundId === null) return invalidSubmission('playgroundId must be a non-empty string');
  const submittedCode = raw['submittedCode'];
  if (typeof submittedCode !== 'string' || submittedCode.trim() === '') {
    return invalidSubmission('submittedCode must be a non-empty string: the host validator re-runs the submitted code, so an empty submission checks nothing');
  }
  if (submittedCode.length > PLAYGROUND_CHECK_LIMITS.maxSubmittedCodeChars) {
    return invalidSubmission(
      `submittedCode is ${submittedCode.length} chars, over the ${PLAYGROUND_CHECK_LIMITS.maxSubmittedCodeChars}-char cap; refusing fail-closed`,
    );
  }
  const browserOutput = raw['browserOutput'];
  if (typeof browserOutput !== 'string') {
    return invalidSubmission('browserOutput must be a string (the claim recorded as self-reported)');
  }
  if (browserOutput.length > PLAYGROUND_CHECK_LIMITS.maxOutputChars) {
    return invalidSubmission(
      `browserOutput is ${browserOutput.length} chars, over the ${PLAYGROUND_CHECK_LIMITS.maxOutputChars}-char cap; refusing fail-closed`,
    );
  }
  const expectedOutput = raw['expectedOutput'];
  if (expectedOutput !== undefined && typeof expectedOutput !== 'string') {
    return invalidSubmission('expectedOutput, when named, must be a string');
  }

  // Browser-reported output is a claim first — and a claim alone never verifies.
  const claim: PlaygroundCheckRecord = {
    ...recordBrowserReportedOutput({
      playgroundId,
      browserOutput,
      claimedPassed: raw['claimedPassed'] === true,
      trust: raw['trust'],
      verified: raw['verified'],
    }),
    submittedCode,
  };

  const validator = deps?.validator;
  if (validator === undefined || typeof validator.rerun !== 'function' || nonEmptyString(validator.id) === null) {
    return selfReported(
      claim,
      'host-validator-unavailable',
      'no host-reviewed validator is configured, so the browser-reported output stays self-reported and cannot satisfy a verified check',
    );
  }

  // L2 floor (R-Q03 D6): the validator re-runs only at L2 sealed. No probe,
  // a throwing probe or a level below L2 refuses fail-closed and the
  // validator is never invoked — never an L0/L1 downgrade.
  if (typeof deps?.levels?.levels !== 'function') {
    return selfReported(
      claim,
      'sandbox-level-unavailable',
      'no sandbox levels probe is configured, so L2 availability cannot be proven — refusing fail-closed, never downgraded below L2 sealed',
    );
  }
  let infos;
  try {
    infos = await deps.levels.levels();
  } catch (err) {
    return selfReported(
      claim,
      'sandbox-level-unavailable',
      `the sandbox levels probe failed (${err instanceof Error ? err.message : String(err)}), so L2 availability cannot be proven — refusing fail-closed, never downgraded below L2 sealed`,
    );
  }
  const l2 = Array.isArray(infos) ? infos.find((l) => l.level === 'L2') : undefined;
  if (l2?.available !== true) {
    return selfReported(
      claim,
      'sandbox-level-unavailable',
      `host validators re-run submitted code only at L2 sealed, which is unavailable (${l2?.reason ?? 'L2 not reported by the backend'}) — refusing fail-closed, never downgraded to L1/L0 (reduced isolation)`,
    );
  }

  let rerun;
  try {
    rerun = await validator.rerun({ playgroundId, submittedCode });
  } catch (err) {
    return selfReported(
      claim,
      'host-rerun-failed',
      `the host validator "${validator.id}" could not re-run the submitted code (${err instanceof Error ? err.message : String(err)}); the browser claim stays self-reported`,
    );
  }
  const hostOutput = typeof rerun?.output === 'string' ? rerun.output : '';
  const withHost: PlaygroundCheckRecord = { ...claim, hostOutput };
  if (rerun?.passed !== true) {
    const detail = typeof rerun?.detail === 'string' && rerun.detail.trim() !== '' ? truncate(rerun.detail) : 'the host re-run failed';
    return selfReported(
      withHost,
      'host-rerun-failed',
      `host validator "${validator.id}" re-ran the submitted code and it failed (${detail}); the browser-reported output is recorded only as self-reported and the exercise stays unverified`,
    );
  }
  if (expectedOutput !== undefined && hostOutput !== expectedOutput) {
    return selfReported(
      withHost,
      'host-output-mismatch',
      `host validator "${validator.id}" re-ran the submitted code but produced different output than expected (host: ${JSON.stringify(truncate(hostOutput))}, expected: ${JSON.stringify(truncate(expectedOutput as string))}); the exercise stays unverified naming the mismatch and the browser claim stays self-reported`,
    );
  }
  return {
    status: 'verified',
    record: { ...withHost, trust: 'host-verified', verified: true, validatorId: validator.id },
  };
}

// --- Pack-body admission (design D6 load refusal) ---------------------------

export type PlaygroundPackRefusalReason = 'pack-script' | 'unregistered-component' | 'invalid-body';

export type PlaygroundPackAdmission =
  | { ok: true; component: string }
  | {
      ok: false;
      reason: PlaygroundPackRefusalReason;
      detail: string;
      mode: 'text-alternative' | 'unavailable';
      textAlternative: string | null;
    };

// Executable-content field names refused at any depth (mirrors the loader's
// EXECUTABLE_BODY_KEYS and scale-floor's list — defence in depth).
const EXECUTABLE_FIELD_NAMES: ReadonlySet<string> = new Set([
  'script', 'code', 'js', 'javascript', 'eval', 'source', 'src', 'command',
  'shell', 'exec', 'handler', 'onClick', 'onload',
]);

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

/**
 * Admit a playground pack body at load (design D6): executable content of
 * any kind — at any depth, including a bare string body posing as code —
 * refuses naming the field, and the authored text alternative is shown
 * instead (`mode: 'text-alternative'`, or `'unavailable'` when none was
 * authored). A `component` naming anything outside the settled host
 * allowlist refuses the same way. Only host-reviewed validator references
 * may ever affect evidence; pack code never runs.
 */
export function admitPlaygroundPackBody(
  body: unknown,
  opts?: { textAlternative?: string | undefined },
): PlaygroundPackAdmission {
  const textAlternative = nonEmptyString(opts?.textAlternative);
  const degraded = (
    reason: PlaygroundPackRefusalReason,
    detail: string,
  ): PlaygroundPackAdmission => ({
    ok: false,
    reason,
    detail: truncate(detail),
    mode: textAlternative !== null ? 'text-alternative' : 'unavailable',
    textAlternative,
  });

  if (typeof body === 'string') {
    return body.trim() !== ''
      ? degraded('pack-script', 'the playground body is a string posing as code; packs are data only and execute no code — refused at load, text alternative shown')
      : degraded('invalid-body', 'the playground body is empty; a playground body is authored JSON data naming an allowlisted host component');
  }
  if (!isRecord(body)) {
    return degraded('invalid-body', 'the playground body must be a JSON object naming an allowlisted host component');
  }
  const field = findExecutableField(body, 0);
  if (field !== null) {
    return degraded(
      'pack-script',
      `the playground body carries executable content (field "${field}"); pack scripts are refused at load — only an allowlisted host component reference is admitted, and the text alternative is shown`,
    );
  }
  const component = nonEmptyString(body['component']);
  if (component === null) {
    return degraded('invalid-body', 'the playground body names no component; name an allowlisted host component (see HOST_PLAYGROUND_COMPONENTS)');
  }
  if (!(PLAYGROUND_COMPONENTS as readonly string[]).includes(component)) {
    return degraded(
      'unregistered-component',
      `playground component "${truncate(component)}" is not an allowlisted host component (${PLAYGROUND_COMPONENTS.join(', ')}); refused at load, text alternative shown`,
    );
  }
  return { ok: true, component };
}
