// Learning primitives (DW-026/DW-025; ADR-013/021/022/028/041;
// learning-primitives-and-progress design D2, task 2.1): the shared §7
// primitive vocabulary every pack kind composes from. Each primitive is a
// schema-validated JSON body with a stable namespaced id (independent of
// filename, path and locale), a `kind` from the closed brief-§7 list and
// `requires`/`prereq` references to other primitive ids. Validation refuses
// — with field paths, nothing partly loaded — unknown kinds, unknown or
// cyclic references (including cycles beyond the depth/node bounds shared
// with R-Q01: `MAX_PACK_RESOLUTION_DEPTH`/`NODES`), executable bodies,
// arbitrary JavaScript in a `playground`, and any path escaping the pack
// (pack-relative paths only, ADR-023/R-Q01). A pack never executes code:
// `validator-ref`/`action-ref` bodies name host-registered checks (the
// existing closed `REGISTERED_CHECKS` set) or host-reviewed operations; the
// execution seam that resolves them is task 2.2, not this module.
//
// The AC-22 seam lives here as pure data+ordering: a `prediction` question
// records the learner's answer *before* the referenced validator fixture
// runs (the fixture is a `validator-ref`, never pack code). `recordPrediction`
// takes an injected stub/real validator seam and returns an attempt-evidence
// record naming both the prediction and the fixture result; the caller
// decides persistence (task 2.3 instance store).
//
// Task 2.1 of learning-scales-and-comprehension (EDU-02; design D2) adds the
// pack-level scale declaration (`challenge`/`lab`/`mission`, closed set,
// unknown refused fail-closed) and its advisory `estimateMinutes`: stored
// and shown, never an input to progress — `validatePrimitives` carries both
// onto `PrimitivePack` as data, and instances pin them (instances.ts).

import { lstatSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, resolve, sep } from 'node:path';
import { REGISTERED_CHECKS } from './missions.ts';
import {
  MAX_PACK_RESOLUTION_DEPTH,
  MAX_PACK_RESOLUTION_NODES,
} from '../packs/index.ts';

/** Closed brief-§7 primitive kinds (design D2). Extending is a schema-major bump. */
export const LEARNING_PRIMITIVE_KINDS = [
  'story',
  'content-block',
  'question',
  'challenge',
  'lab',
  'checkpoint',
  'artefact-ref',
  'validator-ref',
  'event',
  'persona',
  'hint-set',
  'rubric-ref',
  'dependency',
  'playground',
  'action-ref',
  'reflection',
  'translation',
] as const;

export type LearningPrimitiveKind = (typeof LEARNING_PRIMITIVE_KINDS)[number];

const KIND_SET: ReadonlySet<string> = new Set<string>(LEARNING_PRIMITIVE_KINDS);

/**
 * The three learning scales (learning-scales-and-comprehension task 2.1,
 * EDU-02; design D2): one closed set over the primitive vocabulary above —
 * `challenge` (short, bounded), `lab` (extended practical session),
 * `mission` (multi-session). A scale is a declared composition profile on
 * the pack, never a separate engine: it changes composition and guidance
 * only, never checks, permissions, eligibility or progress rules. An
 * unknown scale is refused fail-closed. `null` (absent) is the legacy
 * unscaled pack, loading exactly as before.
 */
export const LEARNING_SCALES = ['challenge', 'lab', 'mission'] as const;

export type LearningScale = (typeof LEARNING_SCALES)[number];

const SCALE_SET: ReadonlySet<string> = new Set<string>(LEARNING_SCALES);

export function isLearningScale(value: unknown): value is LearningScale {
  return typeof value === 'string' && SCALE_SET.has(value);
}

const SCALE_LABELS: Record<LearningScale, string> = {
  challenge: 'Challenge (short, bounded activity)',
  lab: 'Lab (extended practical session)',
  mission: 'Mission (multi-session composition)',
};

/** Display label for a declared scale (presentation only; never a rule input). */
export function scaleLabel(scale: LearningScale): string {
  return SCALE_LABELS[scale];
}

/**
 * Advisory time estimate ceiling in minutes (90 days — generous, still
 * finite): an estimate is display metadata, so the bound only refuses
 * nonsense and non-finite values. It is never compared against elapsed
 * time and never read by any progress/completion derivation.
 */
export const MAX_ESTIMATE_MINUTES = 90 * 24 * 60;

function isAdvisoryEstimateMinutes(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 1 &&
    value <= MAX_ESTIMATE_MINUTES
  );
}

/** Question response types (design D2); `prediction` drives the AC-22 seam. */
export const QUESTION_RESPONSE_TYPES = [
  'choice',
  'ordering',
  'prediction',
  'short-answer',
  'open-reflection',
] as const;

export type QuestionResponseType = (typeof QUESTION_RESPONSE_TYPES)[number];

const RESPONSE_TYPE_SET: ReadonlySet<string> = new Set<string>(QUESTION_RESPONSE_TYPES);

/** Graph depth cap, shared with R-Q01 (design D6 there; D2 here). */
export const MAX_PRIMITIVE_GRAPH_DEPTH = MAX_PACK_RESOLUTION_DEPTH;

/** Total graph-node cap, shared with R-Q01 (design D6 there; D2 here). */
export const MAX_PRIMITIVE_GRAPH_NODES = MAX_PACK_RESOLUTION_NODES;

// R-Q01 D6-style string/array bounds, kept in one block (cf. packs/manifest.ts).
const MAX_PRIMITIVE_ID = 512;
const MAX_TEXT = 512;
const MAX_PATH = 512;
const MAX_BODY_TEXT = 65536;
const MAX_REFS_PER_PRIMITIVE = 256;

// Stable namespaced object id (design D2): at least two lowercase segments,
// independent of filename/path/locale. Mirrors the R-Q01 id grammar so a
// pack id and a primitive id share one shape (`<segment>.<segment>...`).
const ID_SEGMENT_RE = /^[a-z0-9][a-z0-9_-]*$/;

/** JSON-object guard shared with the locale-overlay validator (design D8). */
export function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function isStableId(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_PRIMITIVE_ID) return false;
  const parts = value.split('.');
  return parts.length >= 2 && parts.every((seg) => ID_SEGMENT_RE.test(seg));
}

/** Pack-relative path: no absolute path, no `..` segment, no backslash (R-Q01 grammar). */
function isPackRelativePath(value: unknown): value is string {
  if (typeof value !== 'string' || value === '' || value.length > MAX_PATH) return false;
  if (value.includes('\\') || value.includes('\0') || isAbsolute(value) || /^[A-Za-z]:/.test(value)) return false;
  if (value === '.') return false;
  return value.split('/').every((seg) => seg !== '..' && seg !== '');
}

/** Host-reviewed operations a pack may reference by name (task 2.2 seam). */
export const HOST_REVIEWED_ACTIONS = [
  'host.git-commit',
  'host.run-tests',
  'host.open-file',
] as const;

export type HostReviewedAction = (typeof HOST_REVIEWED_ACTIONS)[number];

const ACTION_SET: ReadonlySet<string> = new Set<string>(HOST_REVIEWED_ACTIONS);

/** Host allowlist for playground components; a pack names one, never code (AC-23). */
export const PLAYGROUND_COMPONENTS = ['flowchart', 'timeline', 'state-diagram'] as const;

export type PlaygroundComponent = (typeof PLAYGROUND_COMPONENTS)[number];

const PLAYGROUND_SET: ReadonlySet<string> = new Set<string>(PLAYGROUND_COMPONENTS);

const PACK_KEYS = new Set(['schemaVersion', 'id', 'scale', 'estimateMinutes', 'primitives']);
const PRIMITIVE_KEYS = new Set(['id', 'kind', 'requires', 'prereq', 'body']);
// Executable-content field names refused anywhere in a body (design D2):
// a pack carries references and data, never code.
const EXECUTABLE_BODY_KEYS = new Set([
  'code', 'script', 'javascript', 'js', 'command', 'shell', 'exec', 'eval',
  'onClick', 'onload', 'handler', 'source', 'src', 'url',
]);

export interface QuestionBody {
  responseType: QuestionResponseType;
  /** Optional prompt text (bounded). */
  prompt?: string;
  /** Id of the `validator-ref` primitive that scores this question (AC-22 fixture). */
  validatorRef?: string;
}

export interface ValidatorRefBody {
  /** Host-registered check id (`REGISTERED_CHECKS`); never pack code. */
  ref: string;
}

export interface ActionRefBody {
  /** Host-reviewed operation id; resolution/admission is task 2.2. */
  ref: string;
}

export interface ArtefactRefBody {
  /** Pack-relative path to the referenced artefact (ADR-023). */
  path: string;
}

export interface RubricRefBody {
  /** Rubric id owned by `learning-assessment-portfolio`; carried, never redefined here. */
  ref: string;
}

export interface DependencyBody {
  dependsOn: string;
}

export interface PlaygroundBody {
  /** Allowlisted host component id; the pack never carries the component code. */
  component: PlaygroundComponent;
  /** Accessible text alternative shown when the component cannot run. */
  textAlternative?: string;
}

export type PrimitiveBody =
  | { title: string; text?: string; [key: string]: unknown }
  | QuestionBody
  | ValidatorRefBody
  | ActionRefBody
  | ArtefactRefBody
  | RubricRefBody
  | DependencyBody
  | PlaygroundBody;

export interface Primitive {
  /** Stable namespaced id, independent of filename/path/locale. */
  id: string;
  kind: LearningPrimitiveKind;
  /** Primitive ids this one references (must exist; acyclic). Defaults to `[]`. */
  requires: string[];
  /** Prerequisite primitive ids (must exist; acyclic). Defaults to `[]`. */
  prereq: string[];
  body: PrimitiveBody;
}

export interface PrimitivePack {
  schemaVersion: 1;
  id: string;
  /**
   * Declared scale (design D2): `challenge`/`lab`/`mission` composition
   * over this one primitive set, or `null` for a legacy pack that declares
   * none. Scale changes composition/guidance only — never checks,
   * permissions, eligibility or progress rules.
   */
  scale: LearningScale | null;
  /**
   * Advisory time estimate in minutes (design D2): stored and shown,
   * explicitly excluded from progress computation. `null` when the pack
   * declares no scale (or no estimate); an estimate without a scale is
   * refused. Nothing reads this value into progress, lifecycle derivation
   * or completion — elapsed time never advances or penalises progress.
   */
  estimateMinutes: number | null;
  primitives: Primitive[];
}

export interface PrimitiveIssue {
  path: string;
  reason: string;
}

export type PrimitiveValidation =
  | { ok: true; pack: PrimitivePack }
  | { ok: false; issues: PrimitiveIssue[] };

export interface PrimitiveLimits {
  maxDepth: number;
  maxNodes: number;
}

export interface ValidatePrimitivesOptions {
  /** Tighten the shared R-Q01 bounds; loosening past them throws `RangeError`. */
  limits?: Partial<PrimitiveLimits>;
}

function effectiveLimits(options?: ValidatePrimitivesOptions): PrimitiveLimits {
  const limits: PrimitiveLimits = {
    maxDepth: options?.limits?.maxDepth ?? MAX_PRIMITIVE_GRAPH_DEPTH,
    maxNodes: options?.limits?.maxNodes ?? MAX_PRIMITIVE_GRAPH_NODES,
  };
  for (const [key, cap] of [
    ['maxDepth', MAX_PRIMITIVE_GRAPH_DEPTH],
    ['maxNodes', MAX_PRIMITIVE_GRAPH_NODES],
  ] as Array<[keyof PrimitiveLimits, number]>) {
    const value = limits[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || value > cap) {
      throw new RangeError(`primitive graph limit ${key} must be an integer in (0, ${cap}]`);
    }
  }
  return limits;
}

// --- body validation ---------------------------------------------------------

function refusalReason(issues: PrimitiveIssue[], path: string, reason: string): void {
  issues.push({ path, reason });
}

function checkNoExecutableBodyKeys(body: Record<string, unknown>, where: string, issues: PrimitiveIssue[]): void {
  for (const key of Object.keys(body)) {
    if (EXECUTABLE_BODY_KEYS.has(key)) {
      refusalReason(issues, `${where}.${key}`, `executable body field "${key}" refused: packs are data only, runnable behaviour is a host-reviewed reference (design D2)`);
    }
  }
}

function boundedText(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_BODY_TEXT;
}

export function validateBody(
  kind: LearningPrimitiveKind,
  body: Record<string, unknown>,
  where: string,
  issues: PrimitiveIssue[],
): PrimitiveBody | null {
  checkNoExecutableBodyKeys(body, where, issues);
  switch (kind) {
    case 'question': {
      const rt = body['responseType'];
      if (typeof rt !== 'string' || !RESPONSE_TYPE_SET.has(rt)) {
        refusalReason(issues, `${where}.responseType`, `unknown question responseType "${String(rt)}" (closed set: ${QUESTION_RESPONSE_TYPES.join(', ')})`);
        return null;
      }
      const out: QuestionBody = { responseType: rt as QuestionResponseType };
      if (body['prompt'] !== undefined) {
        if (!boundedText(body['prompt'])) {
          refusalReason(issues, `${where}.prompt`, 'prompt must be a bounded non-empty string');
          return null;
        }
        out.prompt = body['prompt'];
      }
      if (body['validatorRef'] !== undefined) {
        if (typeof body['validatorRef'] !== 'string' || !isStableId(body['validatorRef'])) {
          refusalReason(issues, `${where}.validatorRef`, 'validatorRef must be a stable namespaced primitive id');
          return null;
        }
        out.validatorRef = body['validatorRef'];
      }
      for (const key of Object.keys(body)) {
        if (!['responseType', 'prompt', 'validatorRef'].includes(key)) {
          refusalReason(issues, `${where}.${key}`, `unknown question field "${key}"`);
          return null;
        }
      }
      return out;
    }
    case 'validator-ref': {
      const ref = body['ref'];
      if (typeof ref !== 'string' || !REGISTERED_CHECKS.includes(ref as (typeof REGISTERED_CHECKS)[number])) {
        refusalReason(issues, `${where}.ref`, `validator-ref "${String(ref)}" is not a host-registered check (closed set in missions.ts; task 2.2 resolves it)`);
        return null;
      }
      return { ref } as ValidatorRefBody;
    }
    case 'action-ref': {
      const ref = body['ref'];
      if (typeof ref !== 'string' || !ACTION_SET.has(ref)) {
        refusalReason(issues, `${where}.ref`, `action-ref "${String(ref)}" is not a host-reviewed operation (closed allowlist; task 2.2 admits it)`);
        return null;
      }
      return { ref } as ActionRefBody;
    }
    case 'artefact-ref': {
      const p = body['path'];
      if (!isPackRelativePath(p)) {
        refusalReason(issues, `${where}.path`, `artefact path "${String(p)}" is not pack-relative (no absolute path, no "..", no backslash; ADR-023)`);
        return null;
      }
      return { path: p } as ArtefactRefBody;
    }
    case 'rubric-ref': {
      const ref = body['ref'];
      if (typeof ref !== 'string' || ref.trim() === '' || ref.length > MAX_TEXT) {
        refusalReason(issues, `${where}.ref`, 'rubric-ref must be a bounded non-empty id');
        return null;
      }
      return { ref } as RubricRefBody;
    }
    case 'dependency': {
      const dep = body['dependsOn'];
      if (typeof dep !== 'string' || !isStableId(dep)) {
        refusalReason(issues, `${where}.dependsOn`, 'dependsOn must be a stable namespaced primitive id');
        return null;
      }
      return { dependsOn: dep } as DependencyBody;
    }
    case 'playground': {
      const comp = body['component'];
      if (typeof comp !== 'string' || !PLAYGROUND_SET.has(comp)) {
        refusalReason(issues, `${where}.component`, `playground component "${String(comp)}" is not an allowlisted host component (closed set; packs carry no arbitrary JS, AC-23)`);
        return null;
      }
      const out: PlaygroundBody = { component: comp as PlaygroundComponent };
      if (body['textAlternative'] !== undefined) {
        if (!boundedText(body['textAlternative'])) {
          refusalReason(issues, `${where}.textAlternative`, 'textAlternative must be a bounded non-empty string');
          return null;
        }
        out.textAlternative = body['textAlternative'];
      }
      return out;
    }
    default: {
      // story/content-block/challenge/lab/checkpoint/event/persona/hint-set/
      // reflection/translation: bounded labelled data bodies.
      const title = body['title'];
      if (typeof title !== 'string' || title.trim() === '' || title.length > MAX_TEXT) {
        refusalReason(issues, `${where}.title`, 'body.title must be a bounded non-empty string');
        return null;
      }
      const out: Record<string, unknown> = { title };
      for (const [key, value] of Object.entries(body)) {
        if (key === 'title') continue;
        if (typeof value !== 'string' || value.length > MAX_BODY_TEXT) {
          refusalReason(issues, `${where}.${key}`, `body field "${key}" must be a bounded string`);
          return null;
        }
        out[key] = value;
      }
      return out as PrimitiveBody;
    }
  }
}

// --- pack validation ---------------------------------------------------------

function parseRefList(raw: unknown, where: string, issues: PrimitiveIssue[]): string[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > MAX_REFS_PER_PRIMITIVE) {
    refusalReason(issues, where, 'must be an array of stable primitive ids within the shared bounds');
    return [];
  }
  const out: string[] = [];
  raw.forEach((entry, i) => {
    if (!isStableId(entry)) {
      refusalReason(issues, `${where}[${i}]`, `reference "${String(entry)}" is not a stable namespaced primitive id`);
      return;
    }
    if (out.includes(entry)) {
      refusalReason(issues, `${where}[${i}]`, `duplicate reference "${entry}"`);
      return;
    }
    out.push(entry);
  });
  return out;
}

/**
 * Validate parsed primitive-pack JSON as data (design D2). Collects every
 * issue as `{path, reason}`; on any failure nothing partially loads. Bounds
 * default to the R-Q01 shared caps (depth 16, nodes 1024); callers may
 * tighten only — loosening throws `RangeError` (a programming error).
 */
export function validatePrimitives(input: unknown, options?: ValidatePrimitivesOptions): PrimitiveValidation {
  const limits = effectiveLimits(options);
  const issues: PrimitiveIssue[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, issues: [{ path: '$', reason: 'primitive pack must be a JSON object' }] };
  }
  for (const key of Object.keys(input)) {
    if (!PACK_KEYS.has(key)) refusalReason(issues, key, `unknown field "${key}"`);
  }
  if (input['schemaVersion'] !== 1) {
    refusalReason(issues, 'schemaVersion', `unsupported primitive pack schemaVersion ${JSON.stringify(input['schemaVersion'])} (this validator reads 1)`);
  }
  const packId = input['id'];
  if (!isStableId(packId)) {
    refusalReason(issues, 'id', 'pack id must be a stable namespaced id (at least two lowercase segments)');
  }
  // Scale declaration (design D2): closed set, refused fail-closed when
  // unknown. Absent is the legacy unscaled pack (`null`) — never invented.
  let scale: LearningScale | null = null;
  if (input['scale'] !== undefined) {
    if (!isLearningScale(input['scale'])) {
      refusalReason(issues, 'scale', `unknown scale "${String(input['scale'])}" (closed set: ${LEARNING_SCALES.join(', ')})`);
    } else {
      scale = input['scale'];
    }
  }
  // Advisory estimate (design D2): bounded display metadata only. It may
  // accompany a declared scale; an estimate with no scale is refused so a
  // stray number can never pose as a scale fact.
  let estimateMinutes: number | null = null;
  if (input['estimateMinutes'] !== undefined) {
    if (!isAdvisoryEstimateMinutes(input['estimateMinutes'])) {
      refusalReason(issues, 'estimateMinutes', `estimateMinutes must be a positive integer no greater than ${MAX_ESTIMATE_MINUTES} (advisory display metadata only; it never moves progress)`);
    } else if (scale === null) {
      refusalReason(issues, 'estimateMinutes', 'estimateMinutes declares an advisory estimate but the pack declares no scale; declare one of challenge/lab/mission or omit the estimate');
    } else {
      estimateMinutes = input['estimateMinutes'];
    }
  }
  const rawPrimitives = input['primitives'];
  if (!Array.isArray(rawPrimitives) || rawPrimitives.length === 0) {
    refusalReason(issues, 'primitives', 'primitives must be a non-empty array');
    return { ok: false, issues };
  }
  if (rawPrimitives.length > limits.maxNodes) {
    refusalReason(issues, 'primitives', `primitive graph exceeds the node cap ${limits.maxNodes} (shared with R-Q01, design D6/D2)`);
    return { ok: false, issues };
  }

  const ids = new Set<string>();
  const primitives: Primitive[] = [];
  const indexOf = new Map<string, number>();

  rawPrimitives.forEach((raw, i) => {
    const where = `primitives[${i}]`;
    if (!isPlainObject(raw)) {
      refusalReason(issues, where, 'primitive must be an object');
      return;
    }
    for (const key of Object.keys(raw)) {
      if (!PRIMITIVE_KEYS.has(key)) refusalReason(issues, `${where}.${key}`, `unknown field "${key}"`);
    }
    const id = raw['id'];
    if (!isStableId(id)) {
      refusalReason(issues, `${where}.id`, 'primitive id must be a stable namespaced id independent of filename and locale');
      return;
    }
    if (ids.has(id)) {
      refusalReason(issues, `${where}.id`, `duplicate primitive id "${id}"`);
      return;
    }
    ids.add(id);
    indexOf.set(id, i);
    const kind = raw['kind'];
    if (typeof kind !== 'string' || !KIND_SET.has(kind)) {
      refusalReason(issues, `${where}.kind`, `unknown primitive kind "${String(kind)}" (closed brief-§7 set)`);
      return;
    }
    const bodyRaw = raw['body'];
    if (!isPlainObject(bodyRaw)) {
      refusalReason(issues, `${where}.body`, 'body must be an object');
      return;
    }
    const body = validateBody(kind as LearningPrimitiveKind, bodyRaw, `${where}.body`, issues);
    if (body === null) return;
    const requires = parseRefList(raw['requires'], `${where}.requires`, issues);
    const prereq = parseRefList(raw['prereq'], `${where}.prereq`, issues);
    primitives.push({ id, kind: kind as LearningPrimitiveKind, requires, prereq, body });
  });

  if (issues.length > 0) return { ok: false, issues };
  if (primitives.length !== rawPrimitives.length) {
    return { ok: false, issues: [{ path: 'primitives', reason: 'primitive pack is incomplete after validation' }] };
  }

  // Reference integrity: every requires/prereq/validatorRef/dependsOn edge
  // must name a defined primitive; validatorRef must name a validator-ref.
  const byId = new Map(primitives.map((p) => [p.id, p] as const));
  primitives.forEach((p, i) => {
    const where = `primitives[${i}]`;
    for (const [field, refs] of [['requires', p.requires], ['prereq', p.prereq]] as const) {
      refs.forEach((ref, j) => {
        if (!byId.has(ref)) {
          refusalReason(issues, `${where}.${field}[${j}]`, `primitive "${p.id}" references unknown primitive "${ref}"`);
        } else if (ref === p.id) {
          refusalReason(issues, `${where}.${field}[${j}]`, `primitive "${p.id}" references itself (cycle)`);
        }
      });
    }
    if (p.kind === 'question') {
      const body = p.body as QuestionBody;
      if (body.validatorRef !== undefined) {
        const target = byId.get(body.validatorRef);
        if (target === undefined) {
          refusalReason(issues, `${where}.body.validatorRef`, `question references unknown validator "${body.validatorRef}"`);
        } else if (target.kind !== 'validator-ref') {
          refusalReason(issues, `${where}.body.validatorRef`, `question validatorRef "${body.validatorRef}" is a ${target.kind}, not a validator-ref`);
        }
      }
    }
    if (p.kind === 'dependency') {
      const body = p.body as DependencyBody;
      if (!byId.has(body.dependsOn)) {
        refusalReason(issues, `${where}.body.dependsOn`, `dependency references unknown primitive "${body.dependsOn}"`);
      }
    }
  });
  if (issues.length > 0) return { ok: false, issues };

  // Cycle + depth over the combined requires+prereq graph (iterative DFS).
  // `depthOf[id]` is the longest edge-chain starting at `id`; a chain longer
  // than the shared R-Q01 cap is refused at the edge that first exceeds it.
  const WHITE = 0, GRAY = 1, BLACK = 2;
  const color = new Map<string, number>(primitives.map((p) => [p.id, WHITE] as const));
  const depthOf = new Map<string, number>();
  const edgePath = (node: Primitive, idx: number): string =>
    idx < node.requires.length
      ? `primitives[${indexOf.get(node.id) as number}].requires[${idx}]`
      : `primitives[${indexOf.get(node.id) as number}].prereq[${idx - node.requires.length}]`;
  interface Frame { id: string; next: number; longest: number }
  for (const start of primitives) {
    if (color.get(start.id) !== WHITE) continue;
    color.set(start.id, GRAY);
    const stack: Frame[] = [{ id: start.id, next: 0, longest: 0 }];
    while (stack.length > 0) {
      const top = stack[stack.length - 1] as Frame;
      const node = byId.get(top.id) as Primitive;
      const edges = [...node.requires, ...node.prereq];
      if (top.next >= edges.length) {
        const depth = top.longest + 1;
        depthOf.set(top.id, depth);
        color.set(top.id, BLACK);
        stack.pop();
        if (depth > limits.maxDepth) {
          const badIdx = edges.findIndex((t) => (depthOf.get(t) ?? 0) === depth - 1);
          const at = badIdx >= 0 ? edgePath(node, badIdx) : `primitives[${indexOf.get(node.id) as number}]`;
          refusalReason(issues, at, `primitive graph depth exceeds the depth cap ${limits.maxDepth} at "${node.id}" (shared with R-Q01, design D6/D2); refusing to recurse further`);
          return { ok: false, issues };
        }
        const parent = stack[stack.length - 1];
        if (parent !== undefined) parent.longest = Math.max(parent.longest, depth);
        continue;
      }
      const edgeIdx = top.next++;
      const targetId = edges[edgeIdx] as string;
      const at = edgePath(node, edgeIdx);
      const c = color.get(targetId);
      if (c === GRAY) {
        refusalReason(issues, at, `reference cycle: "${node.id}" -> "${targetId}" closes a cycle in the primitive graph`);
        return { ok: false, issues };
      }
      if (c === WHITE) {
        color.set(targetId, GRAY);
        stack.push({ id: targetId, next: 0, longest: 0 });
      } else {
        top.longest = Math.max(top.longest, depthOf.get(targetId) ?? 0);
      }
    }
  }
  if (issues.length > 0) return { ok: false, issues };

  return { ok: true, pack: { schemaVersion: 1, id: packId as string, scale, estimateMinutes, primitives } };
}

// --- folder loader -----------------------------------------------------------

/** Why a primitive pack was refused — closed set, stable for callers/tests. */
export type PrimitiveRefusalReason =
  | 'invalid-json'
  | 'invalid-pack'
  | 'unsupported-schema'
  | 'path-escape'
  | 'missing-file'
  | 'symlink-refused'
  | 'oversized-file'
  | 'executable-content'
  | 'binary-content';

export type LoadPrimitiveOutcome =
  | { status: 'loaded'; pack: PrimitivePack }
  | { status: 'refused'; reason: PrimitiveRefusalReason; detail: string };

export interface PrimitiveLoadLimits {
  /** Per-file cap in bytes (primitives.json and referenced artefacts). */
  maxFileBytes: number;
}

export const DEFAULT_PRIMITIVE_LOAD_LIMITS: PrimitiveLoadLimits = { maxFileBytes: 2 * 1024 * 1024 };

export interface LoadPrimitiveOptions {
  /** Tighten the file cap; loosening past the default throws `RangeError`. */
  limits?: Partial<PrimitiveLoadLimits>;
  /** Tighten the shared R-Q01 graph bounds (depth/nodes). */
  graphLimits?: Partial<PrimitiveLimits>;
}

const PRIMITIVES_FILE = 'primitives.json';

class Refusal extends Error {
  reason: PrimitiveRefusalReason;
  constructor(reason: PrimitiveRefusalReason, detail: string) {
    super(detail);
    this.name = 'PrimitiveRefusal';
    this.reason = reason;
  }
}

function refuse(reason: PrimitiveRefusalReason, detail: string): never {
  throw new Refusal(reason, detail);
}

function resolveInside(rootAbs: string, relPosix: string): string | null {
  const abs = resolve(rootAbs, ...relPosix.split('/'));
  if (abs !== rootAbs && !abs.startsWith(rootAbs + sep)) return null;
  return abs;
}

function readBoundedFile(absPath: string, relPosix: string, limits: PrimitiveLoadLimits): string {
  let st;
  try {
    st = lstatSync(absPath);
  } catch {
    refuse('missing-file', `pack file "${relPosix}" is missing`);
  }
  if (st.isSymbolicLink()) refuse('symlink-refused', `pack file "${relPosix}" is a symlink`);
  if (!st.isFile()) refuse('invalid-pack', `pack file "${relPosix}" is not a regular file`);
  if (st.size > limits.maxFileBytes) {
    refuse('oversized-file', `pack file "${relPosix}" is ${st.size} bytes (limit ${limits.maxFileBytes})`);
  }
  if ((st.mode & 0o111) !== 0) refuse('executable-content', `pack file "${relPosix}" is executable`);
  let text: string;
  try {
    text = readFileSync(absPath, 'utf8');
  } catch (err) {
    refuse('invalid-pack', `pack file "${relPosix}" cannot be read: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (text.includes('\0')) refuse('binary-content', `pack file "${relPosix}" is binary`);
  if (text.startsWith('#!')) refuse('executable-content', `pack file "${relPosix}" is a script (shebang)`);
  return text;
}

/**
 * Load and validate a primitive pack folder (`primitives.json` at the pack
 * root, artefact bodies at their pack-relative paths). Reads only; writes
 * nothing; never partly loads. A validation refusal carries the first
 * issue's field path in `detail` so callers surface the spec path.
 */
export function loadPrimitivePack(packDir: string, options: LoadPrimitiveOptions = {}): LoadPrimitiveOutcome {
  const limits: PrimitiveLoadLimits = {
    maxFileBytes: options.limits?.maxFileBytes ?? DEFAULT_PRIMITIVE_LOAD_LIMITS.maxFileBytes,
  };
  if (
    typeof limits.maxFileBytes !== 'number' ||
    !Number.isFinite(limits.maxFileBytes) ||
    limits.maxFileBytes <= 0 ||
    limits.maxFileBytes > DEFAULT_PRIMITIVE_LOAD_LIMITS.maxFileBytes
  ) {
    throw new RangeError(`primitive pack file limit must be in (0, ${DEFAULT_PRIMITIVE_LOAD_LIMITS.maxFileBytes}]`);
  }
  try {
    let st;
    try {
      st = lstatSync(packDir);
    } catch {
      refuse('invalid-pack', `primitive pack "${packDir}" does not exist`);
    }
    if (st.isSymbolicLink()) refuse('symlink-refused', 'primitive pack directory is a symlink');
    if (!st.isDirectory()) refuse('invalid-pack', `primitive pack "${packDir}" is not a directory`);
    const rootAbs = realpathSync(packDir);

    const manifestAbs = resolveInside(rootAbs, PRIMITIVES_FILE);
    if (manifestAbs === null) refuse('path-escape', `${PRIMITIVES_FILE} escapes the pack`);
    const manifestText = readBoundedFile(manifestAbs, PRIMITIVES_FILE, limits);
    let raw: unknown;
    try {
      raw = JSON.parse(manifestText) as unknown;
    } catch (err) {
      refuse('invalid-json', `${PRIMITIVES_FILE} is not valid JSON: ${err instanceof Error ? err.message : String(err)}`);
    }
    const result = validatePrimitives(raw, options.graphLimits !== undefined ? { limits: options.graphLimits } : undefined);
    if (!result.ok) {
      const first = result.issues[0] as PrimitiveIssue;
      const reason: PrimitiveRefusalReason = first.path === 'schemaVersion' ? 'unsupported-schema' : 'invalid-pack';
      refuse(reason, `${first.path}: ${first.reason}`);
    }
    const pack = (result as { ok: true; pack: PrimitivePack }).pack;

    // Every referenced artefact must exist as clean in-pack text.
    for (const [i, p] of pack.primitives.entries()) {
      if (p.kind !== 'artefact-ref') continue;
      const rel = (p.body as ArtefactRefBody).path;
      const abs = resolveInside(rootAbs, rel);
      if (abs === null) refuse('path-escape', `primitives[${i}].body.path escapes the pack`);
      // Existence + cleanliness via the same bounded reader; a missing
      // referenced file is a refusal, never a partial load.
      try {
        statSync(abs);
      } catch {
        refuse('missing-file', `primitives[${i}].body.path "${rel}" is missing`);
      }
      readBoundedFile(abs, rel, limits);
    }
    return { status: 'loaded', pack };
  } catch (err) {
    if (err instanceof Refusal) return { status: 'refused', reason: err.reason, detail: err.message };
    return {
      status: 'refused',
      reason: 'invalid-pack',
      detail: `primitive pack cannot be loaded: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

// --- AC-22 prediction seam ---------------------------------------------------

/** Injected validator seam (stub in tests; host engine in task 2.2). */
export interface StubValidator {
  run(input: { validatorRef: string; prediction: string }): { passed: boolean; detail: string };
}

/** Attempt evidence for one prediction: the answer, recorded first, and the fixture result it preceded. */
export interface PredictionRecord {
  primitiveId: string;
  prediction: string;
  validatorRef: string;
  result: { passed: boolean; detail: string };
  /** Stable evidence strings the attempt trail carries (order pins AC-22). */
  evidence: string[];
}

/**
 * Record a learner's prediction for a `prediction` question *before* the
 * referenced validator fixture runs (AC-22). The prediction is captured
 * into the returned record first; only then is the injected validator
 * invoked — with both strings in `evidence`, prediction first. A
 * non-prediction question or an unknown primitive throws (a caller bug,
 * not pack data). No pack code ever runs: the validator is host code.
 */
export function recordPrediction(
  pack: PrimitivePack,
  input: { primitiveId: string; prediction: string; validator: StubValidator },
): PredictionRecord {
  const primitive = pack.primitives.find((p) => p.id === input.primitiveId);
  if (primitive === undefined) {
    throw new Error(`unknown primitive "${input.primitiveId}" in pack "${pack.id}"`);
  }
  if (primitive.kind !== 'question') {
    throw new Error(`primitive "${input.primitiveId}" is a ${primitive.kind}, not a question`);
  }
  const body = primitive.body as QuestionBody;
  if (body.responseType !== 'prediction') {
    throw new Error(`question "${input.primitiveId}" is responseType "${body.responseType}", not "prediction"; only prediction questions record before the fixture (AC-22)`);
  }
  if (body.validatorRef === undefined) {
    throw new Error(`prediction question "${input.primitiveId}" declares no validatorRef fixture`);
  }
  if (typeof input.prediction !== 'string') {
    throw new Error('prediction must be a string');
  }
  // AC-22 ordering: the learner's answer is recorded — into the evidence
  // trail — before the trusted fixture runs.
  const evidence: string[] = [`prediction:${input.primitiveId}=${input.prediction}`];
  const result = input.validator.run({ validatorRef: body.validatorRef, prediction: input.prediction });
  evidence.push(`validator:${body.validatorRef}=${result.passed ? 'passed' : 'failed'}`);
  return {
    primitiveId: input.primitiveId,
    prediction: input.prediction,
    validatorRef: body.validatorRef,
    result,
    evidence,
  };
}
