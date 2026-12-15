// Playground frame message boundary (learning-playgrounds task 4.2 checker
// core, DW-026/DW-023; EDU-03/EDU-06; AC-19; ADR-022/023; playgrounds design
// D8): the parent side of the postMessage seam between the opaque-origin
// sandboxed iframe and the host. The parent accepts a frame message only
// when `event.origin === 'null'` (the opaque origin of a sandboxed iframe
// without `allow-same-origin`) AND `event.source` is that frame's
// `contentWindow`, and the payload validates against the closed schema
// below (size-capped, unknown fields/types/actions refused fail-closed).
// Anything else — wrong source, non-'null' origin, malformed, oversized or
// unknown content — is dropped and records nothing.
//
// Even an accepted message is untrusted learner-supplied data: it is
// stamped `trust: 'untrusted', verified: false` and can fill only the
// self-reported observation slot (task 4.1 checker) — it verifies nothing.
//
// No credential surface exists in this seam by construction: this module
// imports no store, fetch, vault or session code and holds no capability
// beyond returning validated data (and, via `applyAcceptedPlaygroundMessage`,
// applying an accepted modify to the playground session's own disposable
// state — only through the explicit recorded apply, never implicitly on
// receipt, and never to the learner's project, which stays byte-identical).
// The sandboxed-iframe serving, loopback route and CSP are section 3
// (tasks 3.1/3.2, separate task); `PLAYGROUND_UNREACHABLE_SURFACES` names
// what that serving layer must keep unreachable so review can check it.
// Node built-ins only; no network.
import { PLAYGROUND_ACTIONS, type PlaygroundAction, type PlaygroundSession } from './playgrounds.ts';

/** Size caps for the frame boundary (fail-closed before schema acceptance). */
export const PLAYGROUND_FRAME_MESSAGE_LIMITS = {
  /** Serialized message byte cap (UTF-8 length of the JSON form). */
  maxMessageBytes: 16 * 1024,
  /** Cap on any single text field (output, prediction). */
  maxTextChars: 8 * 1024,
  /** Cap on modify patch field count and field-name length. */
  maxPatchFields: 32,
  maxFieldNameChars: 128,
} as const;

/**
 * Surfaces the playground frame can never reach (design D8 fence). The
 * serving layer (section 3) owns the browser-side enforcement; this core
 * names the closed set so the contract is checkable in one place. There is
 * deliberately no credential/API/network capability in this seam: a frame
 * message can only ever become an observation (self-reported) or a recorded
 * playground-scoped modify.
 */
export const PLAYGROUND_UNREACHABLE_SURFACES = [
  'session-cookie',
  'session-token',
  'loopback-api',
  'parent-dom',
  'vault',
  'credentials',
  'host-network',
  'project-files',
] as const;

export type PlaygroundUnreachableSurface = (typeof PLAYGROUND_UNREACHABLE_SURFACES)[number];

/** Closed message-type set for the frame boundary (design D8). */
export const PLAYGROUND_FRAME_MESSAGE_TYPES = ['observation', 'action'] as const;

export type PlaygroundFrameMessageType = (typeof PLAYGROUND_FRAME_MESSAGE_TYPES)[number];

/**
 * One accepted frame message: validated, closed-schema data stamped
 * untrusted. `verified` is structurally always false here — verification
 * lives only in the task-4.1 host checker.
 */
export interface AcceptedPlaygroundFrameMessage {
  type: PlaygroundFrameMessageType;
  playgroundId: string;
  sessionId: string;
  /** Validated action for `action` messages; undefined for observations. */
  action?: PlaygroundAction | undefined;
  /** Frame-reported output for `observation` messages (untrusted data). */
  output?: string | undefined;
  /** Flat scalar patch for `modify` actions. */
  patch?: Record<string, string | number | boolean> | undefined;
  /** Learner prediction text for `predict` actions. */
  prediction?: string | undefined;
  trust: 'untrusted';
  verified: false;
}

export type PlaygroundMessageDropReason =
  | 'wrong-origin'
  | 'wrong-source'
  | 'oversized'
  | 'malformed'
  | 'unknown-message'
  | 'unknown-action'
  | 'unknown-field';

/** The minimal MessageEvent shape the boundary inspects (structural). */
export interface PlaygroundFrameEventLike {
  origin?: unknown;
  source?: unknown;
  data?: unknown;
}

export type PlaygroundMessageOutcome =
  | { status: 'accepted'; message: AcceptedPlaygroundFrameMessage }
  | { status: 'dropped'; reason: PlaygroundMessageDropReason; detail: string };

export type PlaygroundApplyOutcome =
  | { status: 'ok'; action: PlaygroundAction }
  | { status: 'refused'; reason: 'not-an-action' | 'playground-refused'; detail: string };

export interface PlaygroundMessageBoundary {
  /** Inspect one event; accepted data only, dropped events record nothing. */
  receive(event: PlaygroundFrameEventLike | null | undefined): PlaygroundMessageOutcome;
  /** Accepted messages in arrival order (copies). */
  acceptedMessages(): AcceptedPlaygroundFrameMessage[];
  /** Count of dropped events (foreign, malformed, oversized, unknown). */
  droppedCount(): number;
}

export interface PlaygroundMessageBoundaryOptions {
  /**
   * The one frame `contentWindow` the parent accepts messages from. Compared
   * by identity — a lookalike object is a foreign source. Absent refuses
   * every message fail-closed (no source can be proven).
   */
  expectedSource?: unknown;
  /** Injectable clock for boundary bookkeeping; default `Date.now`. */
  now?: (() => number) | undefined;
}

const ACTION_SET: ReadonlySet<string> = new Set(PLAYGROUND_ACTIONS);
const TYPE_SET: ReadonlySet<string> = new Set(PLAYGROUND_FRAME_MESSAGE_TYPES);
const DETAIL_MAX = 500;

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `${text.slice(0, DETAIL_MAX)}…` : text;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

/** UTF-8 byte length without allocating for small messages. */
function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

function dropped(reason: PlaygroundMessageDropReason, detail: string): PlaygroundMessageOutcome {
  return { status: 'dropped', reason, detail: truncate(detail) };
}

/**
 * Validate one patch: a flat object of scalar values only (playground state
 * fields are authored scalars). Nested objects/arrays, oversized field
 * counts or names are malformed — a patch is data for the disposable
 * playground state, never a payload to execute or a path to write.
 */
function validatePatch(raw: unknown): { ok: true; patch: Record<string, string | number | boolean> } | { ok: false; detail: string } {
  if (!isRecord(raw) || Object.keys(raw).length === 0) {
    return { ok: false, detail: 'a modify action needs a non-empty flat patch object of scalar fields' };
  }
  if (Object.keys(raw).length > PLAYGROUND_FRAME_MESSAGE_LIMITS.maxPatchFields) {
    return { ok: false, detail: `patch names ${Object.keys(raw).length} fields, over the ${PLAYGROUND_FRAME_MESSAGE_LIMITS.maxPatchFields}-field cap; refusing fail-closed` };
  }
  const patch: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (key.trim() === '' || key.length > PLAYGROUND_FRAME_MESSAGE_LIMITS.maxFieldNameChars) {
      return { ok: false, detail: `patch field name "${truncate(key)}" is empty or over the ${PLAYGROUND_FRAME_MESSAGE_LIMITS.maxFieldNameChars}-char cap` };
    }
    if (typeof value === 'string') {
      if (value.length > PLAYGROUND_FRAME_MESSAGE_LIMITS.maxTextChars) {
        return { ok: false, detail: `patch field "${key}" exceeds the ${PLAYGROUND_FRAME_MESSAGE_LIMITS.maxTextChars}-char cap; refusing fail-closed` };
      }
      patch[key] = value;
    } else if (typeof value === 'number') {
      if (!Number.isFinite(value)) return { ok: false, detail: `patch field "${key}" is a non-finite number` };
      patch[key] = value;
    } else if (typeof value === 'boolean') {
      patch[key] = value;
    } else {
      return { ok: false, detail: `patch field "${key}" must be a flat scalar (string, number or boolean); nested payloads are refused — a patch is playground data, never code or a path` };
    }
  }
  return { ok: true, patch };
}

const BASE_FIELDS: ReadonlySet<string> = new Set(['type', 'playgroundId', 'sessionId']);
const OBSERVATION_FIELDS: ReadonlySet<string> = new Set([...BASE_FIELDS, 'output']);
const ACTION_FIELDS: ReadonlySet<string> = new Set([...BASE_FIELDS, 'action', 'patch', 'prediction']);

/**
 * Accept one frame event at the message seam (design D8). Checks run in a
 * deliberate order — provenance first (origin must be the opaque `'null'`,
 * source must be the expected frame window by identity), then size, then
 * the closed schema — so a foreign or oversized message is dropped before
 * its payload is ever interpreted, and refusal details name fields, never
 * values (a smuggled secret is never echoed back).
 */
export function acceptPlaygroundFrameMessage(
  event: PlaygroundFrameEventLike | null | undefined,
  options: PlaygroundMessageBoundaryOptions,
): PlaygroundMessageOutcome {
  // Provenance: opaque origin and the expected frame window, by identity.
  if (event?.origin !== 'null') {
    return dropped(
      'wrong-origin',
      `dropped: event.origin ${JSON.stringify(typeof event?.origin === 'string' ? truncate(event.origin) : typeof event?.origin)} is not 'null' (the opaque origin of the sandboxed playground frame); nothing recorded`,
    );
  }
  if (options?.expectedSource === undefined || event.source !== options.expectedSource) {
    return dropped('wrong-source', `dropped: event.source is not the playground frame's contentWindow; nothing recorded`);
  }

  // Size fence before any interpretation of the payload.
  let serialized: string | null = null;
  try {
    serialized = typeof event.data === 'string' ? event.data : JSON.stringify(event.data ?? null);
  } catch {
    return dropped('malformed', 'dropped: message data is not serializable JSON; nothing recorded');
  }
  if (serialized === null || byteLength(serialized) > PLAYGROUND_FRAME_MESSAGE_LIMITS.maxMessageBytes) {
    return dropped(
      'oversized',
      `dropped: message exceeds the ${PLAYGROUND_FRAME_MESSAGE_LIMITS.maxMessageBytes}-byte cap; refusing fail-closed, nothing recorded`,
    );
  }

  // Payload: an object, or a JSON string encoding one — nothing else.
  let payload: unknown = event.data;
  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload) as unknown;
    } catch {
      return dropped('malformed', 'dropped: string message data is not valid JSON; nothing recorded');
    }
  }
  if (!isRecord(payload)) {
    return dropped('malformed', 'dropped: message data must be a JSON object; nothing recorded');
  }

  const type = payload['type'];
  if (typeof type !== 'string' || type.trim() === '') {
    return dropped('malformed', 'dropped: message names no type; nothing recorded');
  }
  if (!TYPE_SET.has(type)) {
    return dropped(
      'unknown-message',
      `dropped: unknown frame message type "${truncate(type)}" (closed set: ${PLAYGROUND_FRAME_MESSAGE_TYPES.join(', ')}); nothing recorded`,
    );
  }

  // Closed schema: any field outside the type's set drops the message.
  // The detail names the field, never its value.
  const allowed = type === 'observation' ? OBSERVATION_FIELDS : ACTION_FIELDS;
  for (const key of Object.keys(payload)) {
    if (!allowed.has(key)) {
      return dropped(
        'unknown-field',
        `dropped: message carries field "${truncate(key)}" outside the closed ${type} schema; the boundary has no credential, API or network surface and the value is never read — nothing recorded`,
      );
    }
  }

  const playgroundId = nonEmptyString(payload['playgroundId']);
  if (playgroundId === null) return dropped('malformed', 'dropped: playgroundId must be a non-empty string; nothing recorded');
  const sessionId = nonEmptyString(payload['sessionId']);
  if (sessionId === null) return dropped('malformed', 'dropped: sessionId must be a non-empty string; nothing recorded');

  const base: Pick<AcceptedPlaygroundFrameMessage, 'playgroundId' | 'sessionId' | 'trust' | 'verified'> = {
    playgroundId,
    sessionId,
    trust: 'untrusted',
    verified: false,
  };

  if (type === 'observation') {
    const output = payload['output'];
    if (typeof output !== 'string' || output.trim() === '') {
      return dropped('malformed', 'dropped: an observation needs a non-empty string output; nothing recorded');
    }
    if (output.length > PLAYGROUND_FRAME_MESSAGE_LIMITS.maxTextChars) {
      return dropped(
        'oversized',
        `dropped: observation output exceeds the ${PLAYGROUND_FRAME_MESSAGE_LIMITS.maxTextChars}-char cap; refusing fail-closed, nothing recorded`,
      );
    }
    return { status: 'accepted', message: { type: 'observation', output, ...base } };
  }

  // type === 'action'
  const action = payload['action'];
  if (typeof action !== 'string' || action.trim() === '') {
    return dropped('malformed', 'dropped: an action message needs a non-empty string action; nothing recorded');
  }
  if (!ACTION_SET.has(action)) {
    return dropped(
      'unknown-action',
      `dropped: unknown playground action "${truncate(action)}" (closed set: ${PLAYGROUND_ACTIONS.join(', ')}); nothing recorded`,
    );
  }
  const acceptedAction = action as PlaygroundAction;
  const message: AcceptedPlaygroundFrameMessage = { type: 'action', action: acceptedAction, ...base };
  if (acceptedAction === 'modify') {
    const validated = validatePatch(payload['patch']);
    if (!validated.ok) return dropped('malformed', `dropped: ${validated.detail}; nothing recorded`);
    message.patch = validated.patch;
  } else if (payload['patch'] !== undefined) {
    return dropped('malformed', `dropped: only a modify action may carry a patch (this is "${acceptedAction}"); nothing recorded`);
  }
  if (acceptedAction === 'predict') {
    const prediction = payload['prediction'];
    if (typeof prediction !== 'string' || prediction.trim() === '') {
      return dropped('malformed', 'dropped: a predict action needs a non-empty learner prediction; nothing recorded');
    }
    if (prediction.length > PLAYGROUND_FRAME_MESSAGE_LIMITS.maxTextChars) {
      return dropped(
        'oversized',
        `dropped: prediction exceeds the ${PLAYGROUND_FRAME_MESSAGE_LIMITS.maxTextChars}-char cap; refusing fail-closed, nothing recorded`,
      );
    }
    message.prediction = prediction;
  } else if (payload['prediction'] !== undefined) {
    return dropped('malformed', `dropped: only a predict action may carry a prediction (this is "${acceptedAction}"); nothing recorded`);
  }
  return { status: 'accepted', message };
}

/**
 * Create the parent-side boundary for one playground frame (design D8).
 * `expectedSource` is that frame's `contentWindow`; without it every
 * message is dropped fail-closed. Accepted messages accumulate as
 * untrusted data only; dropped events are counted and record nothing.
 */
export function createPlaygroundMessageBoundary(
  options: PlaygroundMessageBoundaryOptions,
): PlaygroundMessageBoundary {
  const accepted: AcceptedPlaygroundFrameMessage[] = [];
  let droppedCount = 0;
  const now = options?.now ?? Date.now;
  void now;
  return {
    receive(event) {
      const outcome = acceptPlaygroundFrameMessage(event, options ?? {});
      if (outcome.status === 'accepted') {
        accepted.push(outcome.message);
      } else {
        droppedCount += 1;
      }
      return outcome;
    },
    acceptedMessages() {
      return accepted.map((m) => ({ ...m }));
    },
    droppedCount() {
      return droppedCount;
    },
  };
}

/**
 * The frame-reported output of an accepted observation, as the untrusted
 * browser claim the task-4.1 checker records — never as pass evidence.
 * Returns `null` for action messages (no output slot).
 */
export function browserOutputFromAcceptedMessage(message: AcceptedPlaygroundFrameMessage): string | null {
  return message.type === 'observation' && typeof message.output === 'string' ? message.output : null;
}

/**
 * Explicit recorded apply (design D8): the only path by which an accepted
 * frame message may change playground state. Receipt alone changes
 * nothing; the parent applies through the playground session's own loop,
 * which records the action evidence and refuses undefined fields
 * fail-closed. Observations apply nothing (data slot only). The session
 * writes only its disposable playground copy — the learner's project is
 * never touched here, and project changes remain the settled explicit
 * apply of R-Q08A, outside this seam.
 */
export function applyAcceptedPlaygroundMessage(
  session: PlaygroundSession,
  message: AcceptedPlaygroundFrameMessage,
): PlaygroundApplyOutcome {
  if (!isRecord(message) || message.type !== 'action' || typeof message.action !== 'string') {
    return {
      status: 'refused',
      reason: 'not-an-action',
      detail: 'only an accepted action message applies; an observation is untrusted data for the self-reported slot and changes no state',
    };
  }
  const outcome = session.act(message.action, {
    ...(message.prediction !== undefined ? { prediction: message.prediction } : {}),
    ...(message.patch !== undefined ? { patch: { ...message.patch } } : {}),
  });
  if (outcome.status === 'refused') {
    return { status: 'refused', reason: 'playground-refused', detail: outcome.detail };
  }
  return { status: 'ok', action: message.action as PlaygroundAction };
}
