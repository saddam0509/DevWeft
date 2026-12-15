// Architecture Lab topology model + structure validator
// (learning-debug-and-failure-labs tasks 3.1/3.2, DW-026/DW-025; EDU-07;
// AC-27; ADR-026/041; design D4): the topology document a learner edits —
// components, connectors, constraints (capacity, consistency, cost hints)
// and workload assumptions — plus variant and ADR-style decision records,
// and the deterministic structure validator over them: bounded graph,
// assumptions present before comparison, and every capacity/cost/latency
// figure either locally measured or labelled `simulated` with its basis.
// A figure with neither is refused as evidence, naming the missing basis
// (AC-27 "no false capacity claims").
//
// Documents are inert authored data: this module validates and stores
// shapes; nothing in a topology document executes, fetches or claims a
// real environment exists. The validator is total — every invalid shape
// is refused with named field-path issues, never a throw — and oversized
// or cyclic graphs are refused before any other judgement of the graph.
// "Cost" figures are declared cost notes/relative cost classes inside the
// document, never a billing quote (design D4).

/** Graph bound: a topology document may carry at most this many components. */
export const MAX_TOPOLOGY_COMPONENTS = 256;

/** Graph bound: a topology document may carry at most this many connectors. */
export const MAX_TOPOLOGY_CONNECTORS = 512;

/** Why a topology shape refused — closed set, stable for callers/tests. */
export type TopologyRefusalReason =
  | 'not-an-object'
  | 'missing-field'
  | 'invalid-field'
  | 'unknown-field'
  | 'duplicate-id'
  | 'unknown-component'
  | 'cyclic-graph'
  | 'graph-too-large'
  | 'missing-assumptions'
  | 'unlabelled-figure'
  | 'unknown-document'
  | 'unknown-variant'
  | 'decision-already-recorded';

/** One field-path refusal. `path` is dot/bracket notation from the root input. */
export interface TopologyIssue {
  path: string;
  reason: TopologyRefusalReason;
  detail: string;
}

/** Validation outcome: a detached validated value, or every issue found. */
export type TopologyValidation<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; issues: TopologyIssue[] };

/** Recorded workload assumptions, required before any variant comparison. */
export interface WorkloadAssumptions {
  /** Assumed request rate (finite, non-negative). */
  requestsPerSecond: number;
  /** Assumed data size/growth of the stored data, in the learner's words. */
  dataSize: string;
  /** Assumed growth of the workload over the comparison horizon. */
  growth: string;
}

/** One authored component of a topology graph. */
export interface TopologyComponent {
  componentId: string;
  /** Authored kind label, e.g. `service`, `database`, `cache`, `queue`. */
  kind: string;
  label: string;
}

/** One authored connector between two components (directed edge). */
export interface TopologyConnector {
  connectorId: string;
  fromComponentId: string;
  toComponentId: string;
  /** Optional authored protocol label; data only. */
  protocol?: string;
}

/** Relative cost classes for declared cost constraints — never a billing quote. */
export const TOPOLOGY_COST_CLASSES = ['low', 'medium', 'high'] as const;

export type TopologyCostClass = (typeof TOPOLOGY_COST_CLASSES)[number];

/** Constraint kinds a topology document may declare (design D4). */
export const TOPOLOGY_CONSTRAINT_KINDS = ['capacity', 'consistency', 'cost', 'other'] as const;

export type TopologyConstraintKind = (typeof TOPOLOGY_CONSTRAINT_KINDS)[number];

/** One declared constraint on a topology. */
export interface TopologyConstraint {
  constraintId: string;
  kind: TopologyConstraintKind;
  description: string;
  /** Component the constraint subjects, when it names one. */
  subjectComponentId?: string;
  /** Relative cost class; present exactly on `cost` constraints. */
  costClass?: TopologyCostClass;
}

/** The topology document model (task 3.1): components, connectors, constraints. */
export interface TopologyDocument {
  documentId: string;
  title: string;
  components: TopologyComponent[];
  connectors: TopologyConnector[];
  constraints: TopologyConstraint[];
  /** Pack-authored/recorded assumptions, when the document carries them. */
  workloadAssumptions?: WorkloadAssumptions;
}

/** One recorded edit a variant makes to its baseline topology. */
export interface TopologyEdit {
  editId: string;
  /** Authored edit kind label, e.g. `add-component`, `add-connector`. */
  kind: string;
  description: string;
}

/** Figure kinds whose basis the measured-or-labelled rule governs. */
export const TOPOLOGY_FIGURE_KINDS = ['capacity', 'cost', 'latency'] as const;

export type TopologyFigureKind = (typeof TOPOLOGY_FIGURE_KINDS)[number];

/** The only two bases a figure may carry; anything else is unlabelled. */
export const TOPOLOGY_FIGURE_BASES = ['measured', 'simulated'] as const;

export type TopologyFigureBasis = (typeof TOPOLOGY_FIGURE_BASES)[number];

/**
 * One capacity/cost/latency figure. A valid figure is either locally
 * `measured` or labelled `simulated` with its assumptions in `basisNote`;
 * an unlabelled figure is refused as evidence (AC-27).
 */
export interface TopologyFigure {
  figureId: string;
  kind: TopologyFigureKind;
  /** Component the figure subjects, when it names one. */
  subjectComponentId?: string;
  /** Finite, non-negative measured/simulated value. */
  value: number;
  unit: string;
  basis: TopologyFigureBasis;
  /** How the figure was measured, or the assumptions it was simulated under. */
  basisNote: string;
}

/** The ADR-style decision record a variant comparison ends with (design D4). */
export interface TopologyDecision {
  decisionId: string;
  context: string;
  options: string[];
  decision: string;
  consequences: string;
}

/**
 * One topology variant (task 3.1): the learner's edits as a whole new
 * topology document, the workload assumptions recorded before comparison,
 * the labelled figures, and the eventual decision (null until recorded).
 */
export interface TopologyVariant {
  variantId: string;
  documentId: string;
  label: string;
  edits: TopologyEdit[];
  topology: TopologyDocument;
  workloadAssumptions: WorkloadAssumptions;
  figures: TopologyFigure[];
  decision: TopologyDecision | null;
}

/** The architecture-lab port: register baselines, add variants, record evidence. */
export interface ArchitectureLab {
  registerDocument(document: unknown): TopologyValidation<TopologyDocument>;
  addVariant(variant: unknown): TopologyValidation<TopologyVariant>;
  recordFigure(variantId: string, figure: unknown): TopologyValidation<TopologyVariant>;
  recordDecision(variantId: string, decision: unknown): TopologyValidation<TopologyVariant>;
  getDocument(documentId: string): TopologyValidation<TopologyDocument>;
  getVariant(variantId: string): TopologyValidation<TopologyVariant>;
  listVariants(documentId: string): TopologyValidation<TopologyVariant[]>;
}

const MAX_ID = 128;
const MAX_TEXT = 512;
const MAX_DESCRIPTION = 1024;
const COST_CLASS_SET: ReadonlySet<string> = new Set<string>(TOPOLOGY_COST_CLASSES);
const CONSTRAINT_KIND_SET: ReadonlySet<string> = new Set<string>(TOPOLOGY_CONSTRAINT_KINDS);
const FIGURE_KIND_SET: ReadonlySet<string> = new Set<string>(TOPOLOGY_FIGURE_KINDS);
const FIGURE_BASIS_SET: ReadonlySet<string> = new Set<string>(TOPOLOGY_FIGURE_BASES);

const DOCUMENT_KEYS = new Set(['documentId', 'title', 'components', 'connectors', 'constraints', 'workloadAssumptions']);
const COMPONENT_KEYS = new Set(['componentId', 'kind', 'label']);
const CONNECTOR_KEYS = new Set(['connectorId', 'fromComponentId', 'toComponentId', 'protocol']);
const CONSTRAINT_KEYS = new Set(['constraintId', 'kind', 'description', 'subjectComponentId', 'costClass']);
const ASSUMPTION_KEYS = new Set(['requestsPerSecond', 'dataSize', 'growth']);
const FIGURE_KEYS = new Set(['figureId', 'kind', 'subjectComponentId', 'value', 'unit', 'basis', 'basisNote']);
const EDIT_KEYS = new Set(['editId', 'kind', 'description']);
const DECISION_KEYS = new Set(['decisionId', 'context', 'options', 'decision', 'consequences']);
const VARIANT_KEYS = new Set([
  'variantId', 'documentId', 'label', 'edits', 'topology', 'workloadAssumptions', 'figures', 'decision',
]);

function isRecordValue(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isBoundedText(v: unknown, max: number): v is string {
  return typeof v === 'string' && v.trim() !== '' && v.length <= max;
}

function joinPath(prefix: string, field: string): string {
  return prefix === '' ? field : `${prefix}.${field}`;
}

function issue(issues: TopologyIssue[], path: string, reason: TopologyRefusalReason, detail: string): void {
  issues.push({ path, reason, detail });
}

function checkUnknownKeys(
  record: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  prefix: string,
  issues: TopologyIssue[],
): void {
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) {
      issue(issues, joinPath(prefix, key), 'unknown-field',
        `"${key}" is not a topology field; documents are inert data and carry no executable or extra fields`);
    }
  }
}

/** Required bounded-text field; returns the string or null (issue recorded). */
function textField(
  record: Record<string, unknown>,
  field: string,
  prefix: string,
  issues: TopologyIssue[],
  max = MAX_TEXT,
): string | null {
  const value = record[field];
  if (value === undefined) {
    issue(issues, joinPath(prefix, field), 'missing-field', `${joinPath(prefix, field)} is required`);
    return null;
  }
  if (!isBoundedText(value, max)) {
    issue(issues, joinPath(prefix, field), 'invalid-field',
      `${joinPath(prefix, field)} must be a non-empty string of at most ${max} characters`);
    return null;
  }
  return value;
}

function parseAssumptions(
  raw: unknown,
  prefix: string,
  issues: TopologyIssue[],
  required: boolean,
): WorkloadAssumptions | null {
  const at = prefix === '' ? 'workloadAssumptions' : prefix;
  if (raw === undefined) {
    if (required) {
      issue(issues, at, 'missing-assumptions',
        'workload assumptions must be recorded before comparison (requestsPerSecond, dataSize, growth)');
    }
    return null;
  }
  if (!isRecordValue(raw)) {
    issue(issues, at, required ? 'missing-assumptions' : 'invalid-field',
      'workload assumptions must be an object with requestsPerSecond, dataSize and growth');
    return null;
  }
  checkUnknownKeys(raw, ASSUMPTION_KEYS, at, issues);
  let ok = true;
  const rate = raw['requestsPerSecond'];
  if (rate === undefined) {
    issue(issues, `${at}.requestsPerSecond`, 'missing-assumptions',
      'workload assumptions must state requestsPerSecond before comparison');
    ok = false;
  } else if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0) {
    issue(issues, `${at}.requestsPerSecond`, 'missing-assumptions',
      'requestsPerSecond must be a finite, non-negative number');
    ok = false;
  }
  const dataSize = textField(raw, 'dataSize', at, issues);
  const growth = textField(raw, 'growth', at, issues);
  if (dataSize === null || growth === null) {
    // Re-tag the text-field issues with the assumptions reason.
    for (const item of issues) {
      if (item.path === `${at}.dataSize` || item.path === `${at}.growth`) item.reason = 'missing-assumptions';
    }
    ok = false;
  }
  if (!ok) return null;
  return { requestsPerSecond: rate as number, dataSize: dataSize as string, growth: growth as string };
}

function parseComponents(
  raw: unknown,
  prefix: string,
  issues: TopologyIssue[],
): { components: TopologyComponent[]; ids: Set<string> } {
  const at = joinPath(prefix, 'components');
  const components: TopologyComponent[] = [];
  const ids = new Set<string>();
  if (!Array.isArray(raw)) {
    issue(issues, at, 'invalid-field', 'components must be an array of { componentId, kind, label }');
    return { components, ids };
  }
  if (raw.length > MAX_TOPOLOGY_COMPONENTS) {
    issue(issues, at, 'graph-too-large',
      `components has ${raw.length} entries; the bounded topology graph allows at most ${MAX_TOPOLOGY_COMPONENTS}`);
  }
  if (raw.length === 0) {
    issue(issues, at, 'invalid-field', 'a topology document needs at least one component');
  }
  for (let i = 0; i < raw.length; i += 1) {
    const item: unknown = raw[i];
    const itemAt = `${at}[${i}]`;
    if (!isRecordValue(item)) {
      issue(issues, itemAt, 'invalid-field', `${itemAt} must be an object`);
      continue;
    }
    checkUnknownKeys(item, COMPONENT_KEYS, itemAt, issues);
    const componentId = textField(item, 'componentId', itemAt, issues, MAX_ID);
    const kind = textField(item, 'kind', itemAt, issues);
    const label = textField(item, 'label', itemAt, issues);
    if (componentId === null || kind === null || label === null) continue;
    if (ids.has(componentId)) {
      issue(issues, `${itemAt}.componentId`, 'duplicate-id', `duplicate component id "${componentId}"`);
      continue;
    }
    ids.add(componentId);
    components.push({ componentId, kind, label });
  }
  return { components, ids };
}

function parseConnectors(
  raw: unknown,
  prefix: string,
  issues: TopologyIssue[],
  componentIds: ReadonlySet<string>,
): TopologyConnector[] {
  const at = joinPath(prefix, 'connectors');
  const connectors: TopologyConnector[] = [];
  const ids = new Set<string>();
  if (!Array.isArray(raw)) {
    issue(issues, at, 'invalid-field', 'connectors must be an array of { connectorId, fromComponentId, toComponentId }');
    return connectors;
  }
  if (raw.length > MAX_TOPOLOGY_CONNECTORS) {
    issue(issues, at, 'graph-too-large',
      `connectors has ${raw.length} entries; the bounded topology graph allows at most ${MAX_TOPOLOGY_CONNECTORS}`);
  }
  for (let i = 0; i < raw.length; i += 1) {
    const item: unknown = raw[i];
    const itemAt = `${at}[${i}]`;
    if (!isRecordValue(item)) {
      issue(issues, itemAt, 'invalid-field', `${itemAt} must be an object`);
      continue;
    }
    checkUnknownKeys(item, CONNECTOR_KEYS, itemAt, issues);
    const connectorId = textField(item, 'connectorId', itemAt, issues, MAX_ID);
    const fromComponentId = textField(item, 'fromComponentId', itemAt, issues, MAX_ID);
    const toComponentId = textField(item, 'toComponentId', itemAt, issues, MAX_ID);
    let protocol: string | undefined;
    if (item['protocol'] !== undefined) {
      if (!isBoundedText(item['protocol'], MAX_TEXT)) {
        issue(issues, `${itemAt}.protocol`, 'invalid-field', 'protocol must be a non-empty string when present');
      } else {
        protocol = item['protocol'];
      }
    }
    if (connectorId === null || fromComponentId === null || toComponentId === null) continue;
    if (ids.has(connectorId)) {
      issue(issues, `${itemAt}.connectorId`, 'duplicate-id', `duplicate connector id "${connectorId}"`);
      continue;
    }
    ids.add(connectorId);
    if (componentIds.size > 0) {
      if (!componentIds.has(fromComponentId)) {
        issue(issues, `${itemAt}.fromComponentId`, 'unknown-component',
          `connector "${connectorId}" starts at unknown component "${fromComponentId}"`);
      }
      if (!componentIds.has(toComponentId)) {
        issue(issues, `${itemAt}.toComponentId`, 'unknown-component',
          `connector "${connectorId}" ends at unknown component "${toComponentId}"`);
      }
    }
    if (fromComponentId === toComponentId) {
      issue(issues, itemAt, 'cyclic-graph',
        `connector "${connectorId}" is a self-loop on component "${fromComponentId}"; the topology graph must be acyclic`);
    }
    connectors.push({
      connectorId,
      fromComponentId,
      toComponentId,
      ...(protocol !== undefined ? { protocol } : {}),
    });
  }
  // Bounded-graph structure check (task 3.2): the connector graph must be
  // acyclic. Kahn's algorithm over the known-component edges; leftovers
  // are exactly the components on (or downstream of) a directed cycle.
  const adjacency = new Map<string, string[]>();
  const indegree = new Map<string, number>();
  for (const id of componentIds) {
    adjacency.set(id, []);
    indegree.set(id, 0);
  }
  for (const edge of connectors) {
    if (!componentIds.has(edge.fromComponentId) || !componentIds.has(edge.toComponentId)) continue;
    if (edge.fromComponentId === edge.toComponentId) continue;
    adjacency.get(edge.fromComponentId)?.push(edge.toComponentId);
    indegree.set(edge.toComponentId, (indegree.get(edge.toComponentId) ?? 0) + 1);
  }
  const queue: string[] = [];
  for (const id of componentIds) if ((indegree.get(id) ?? 0) === 0) queue.push(id);
  let processed = 0;
  while (queue.length > 0) {
    const next = queue.shift() as string;
    processed += 1;
    for (const target of adjacency.get(next) ?? []) {
      const degree = (indegree.get(target) ?? 0) - 1;
      indegree.set(target, degree);
      if (degree === 0) queue.push(target);
    }
  }
  if (processed < componentIds.size) {
    const cyclic = [...componentIds].filter((id) => (indegree.get(id) ?? 0) > 0);
    issue(issues, at, 'cyclic-graph',
      `connector graph is cyclic involving component(s): ${cyclic.join(', ')}; a topology must be a bounded acyclic graph`);
  }
  return connectors;
}

function parseConstraints(
  raw: unknown,
  prefix: string,
  issues: TopologyIssue[],
  componentIds: ReadonlySet<string>,
): TopologyConstraint[] {
  const at = joinPath(prefix, 'constraints');
  const constraints: TopologyConstraint[] = [];
  const ids = new Set<string>();
  if (raw === undefined) return constraints;
  if (!Array.isArray(raw)) {
    issue(issues, at, 'invalid-field', 'constraints must be an array when present');
    return constraints;
  }
  for (let i = 0; i < raw.length; i += 1) {
    const item: unknown = raw[i];
    const itemAt = `${at}[${i}]`;
    if (!isRecordValue(item)) {
      issue(issues, itemAt, 'invalid-field', `${itemAt} must be an object`);
      continue;
    }
    checkUnknownKeys(item, CONSTRAINT_KEYS, itemAt, issues);
    const constraintId = textField(item, 'constraintId', itemAt, issues, MAX_ID);
    const description = textField(item, 'description', itemAt, issues, MAX_DESCRIPTION);
    const kindRaw = item['kind'];
    let kind: TopologyConstraintKind | null = null;
    if (kindRaw === undefined) {
      issue(issues, `${itemAt}.kind`, 'missing-field', 'kind is required');
    } else if (typeof kindRaw !== 'string' || !CONSTRAINT_KIND_SET.has(kindRaw)) {
      issue(issues, `${itemAt}.kind`, 'invalid-field',
        `kind must be one of ${TOPOLOGY_CONSTRAINT_KINDS.join(', ')}`);
    } else {
      kind = kindRaw as TopologyConstraintKind;
    }
    let subjectComponentId: string | undefined;
    if (item['subjectComponentId'] !== undefined) {
      if (!isBoundedText(item['subjectComponentId'], MAX_ID)) {
        issue(issues, `${itemAt}.subjectComponentId`, 'invalid-field',
          'subjectComponentId must be a non-empty string when present');
      } else {
        subjectComponentId = item['subjectComponentId'];
        if (componentIds.size > 0 && !componentIds.has(subjectComponentId)) {
          issue(issues, `${itemAt}.subjectComponentId`, 'unknown-component',
            `constraint subjects unknown component "${subjectComponentId}"`);
        }
      }
    }
    // Cost classes are relative declared notes (design D4): exactly the
    // `cost` constraints carry one, and non-cost constraints never do.
    let costClass: TopologyCostClass | undefined;
    const costRaw = item['costClass'];
    if (kind === 'cost') {
      if (costRaw === undefined) {
        issue(issues, `${itemAt}.costClass`, 'invalid-field',
          'a cost constraint must declare its relative costClass (low, medium or high) — a declared note, never a billing quote');
      } else if (typeof costRaw !== 'string' || !COST_CLASS_SET.has(costRaw)) {
        issue(issues, `${itemAt}.costClass`, 'invalid-field', 'costClass must be one of low, medium, high');
      } else {
        costClass = costRaw as TopologyCostClass;
      }
    } else if (costRaw !== undefined) {
      issue(issues, `${itemAt}.costClass`, 'invalid-field',
        'only a cost constraint may carry a costClass; remove it from this constraint');
    }
    if (constraintId === null || description === null || kind === null) continue;
    if (ids.has(constraintId)) {
      issue(issues, `${itemAt}.constraintId`, 'duplicate-id', `duplicate constraint id "${constraintId}"`);
      continue;
    }
    ids.add(constraintId);
    constraints.push({
      constraintId,
      kind,
      description,
      ...(subjectComponentId !== undefined ? { subjectComponentId } : {}),
      ...(costClass !== undefined ? { costClass } : {}),
    });
  }
  return constraints;
}

function parseDocument(
  raw: unknown,
  prefix: string,
  issues: TopologyIssue[],
): TopologyDocument | null {
  const at = prefix === '' ? '' : prefix;
  if (!isRecordValue(raw)) {
    issue(issues, at, 'not-an-object', 'a topology document must be a JSON object');
    return null;
  }
  checkUnknownKeys(raw, DOCUMENT_KEYS, at, issues);
  const documentId = textField(raw, 'documentId', at, issues, MAX_ID);
  const title = textField(raw, 'title', at, issues);
  const { components, ids } = parseComponents(raw['components'], at, issues);
  const connectors = parseConnectors(raw['connectors'], at, issues, ids);
  const constraints = parseConstraints(raw['constraints'], at, issues, ids);
  const assumptions = parseAssumptions(raw['workloadAssumptions'],
    joinPath(at, 'workloadAssumptions'), issues, false);
  if (documentId === null || title === null) return null;
  return {
    documentId,
    title,
    components,
    connectors,
    constraints,
    ...(assumptions !== null ? { workloadAssumptions: assumptions } : {}),
  };
}

/**
 * Validate one figure against the measured-or-labelled rule (task 3.1):
 * `basis` must be exactly `measured` or `simulated`, a `basisNote` must
 * say how it was measured or under which assumptions it was simulated,
 * and `value` must be a finite, non-negative number. `prefix` roots the
 * field paths (e.g. `figures[0]` inside a variant).
 */
export function validateTopologyFigure(
  raw: unknown,
  prefix = '',
): TopologyValidation<TopologyFigure> {
  const issues: TopologyIssue[] = [];
  const figure = parseFigure(raw, prefix, issues);
  if (issues.length > 0 || figure === null) return { status: 'refused', issues };
  return { status: 'ok', value: figure };
}

function parseFigure(raw: unknown, prefix: string, issues: TopologyIssue[]): TopologyFigure | null {
  if (!isRecordValue(raw)) {
    issue(issues, prefix, 'not-an-object', 'a topology figure must be a JSON object');
    return null;
  }
  checkUnknownKeys(raw, FIGURE_KEYS, prefix, issues);
  const figureId = textField(raw, 'figureId', prefix, issues, MAX_ID);
  const unit = textField(raw, 'unit', prefix, issues);
  let kind: TopologyFigureKind | null = null;
  const kindRaw = raw['kind'];
  if (kindRaw === undefined) {
    issue(issues, joinPath(prefix, 'kind'), 'missing-field', 'kind is required');
  } else if (typeof kindRaw !== 'string' || !FIGURE_KIND_SET.has(kindRaw)) {
    issue(issues, joinPath(prefix, 'kind'), 'invalid-field',
      `kind must be one of ${TOPOLOGY_FIGURE_KINDS.join(', ')}`);
  } else {
    kind = kindRaw as TopologyFigureKind;
  }
  let value: number | null = null;
  const valueRaw = raw['value'];
  if (valueRaw === undefined) {
    issue(issues, joinPath(prefix, 'value'), 'missing-field', 'value is required');
  } else if (typeof valueRaw !== 'number' || !Number.isFinite(valueRaw) || valueRaw < 0) {
    issue(issues, joinPath(prefix, 'value'), 'invalid-field',
      'value must be a finite, non-negative number');
  } else {
    value = valueRaw;
  }
  let subjectComponentId: string | undefined;
  if (raw['subjectComponentId'] !== undefined) {
    if (!isBoundedText(raw['subjectComponentId'], MAX_ID)) {
      issue(issues, joinPath(prefix, 'subjectComponentId'), 'invalid-field',
        'subjectComponentId must be a non-empty string when present');
    } else {
      subjectComponentId = raw['subjectComponentId'];
    }
  }
  // The measured-or-labelled rule (AC-27): a figure that is neither
  // locally measured nor labelled simulated with its assumptions is
  // refused as evidence, naming the missing basis.
  let basis: TopologyFigureBasis | null = null;
  const basisRaw = raw['basis'];
  if (typeof basisRaw !== 'string' || !FIGURE_BASIS_SET.has(basisRaw)) {
    issue(issues, joinPath(prefix, 'basis'), 'unlabelled-figure',
      'figure has no basis: it must be labelled "measured" (locally measured) or "simulated" (with its assumptions stated); an unlabelled figure is refused as evidence');
  } else {
    basis = basisRaw as TopologyFigureBasis;
  }
  let basisNote: string | null = null;
  const noteRaw = raw['basisNote'];
  if (basis !== null) {
    if (!isBoundedText(noteRaw, MAX_DESCRIPTION)) {
      issue(issues, joinPath(prefix, 'basisNote'), 'unlabelled-figure',
        basis === 'measured'
          ? 'a measured figure must say how it was measured (its basis note)'
          : 'a simulated figure must state the assumptions it was simulated under (its basis note)');
    } else {
      basisNote = noteRaw;
    }
  }
  if (figureId === null || unit === null || kind === null || value === null || basis === null || basisNote === null) {
    return null;
  }
  return {
    figureId,
    kind,
    ...(subjectComponentId !== undefined ? { subjectComponentId } : {}),
    value,
    unit,
    basis,
    basisNote,
  };
}

function parseDecision(raw: unknown, prefix: string, issues: TopologyIssue[]): TopologyDecision | null {
  if (!isRecordValue(raw)) {
    issue(issues, prefix, 'not-an-object', 'a decision record must be a JSON object');
    return null;
  }
  checkUnknownKeys(raw, DECISION_KEYS, prefix, issues);
  const decisionId = textField(raw, 'decisionId', prefix, issues, MAX_ID);
  const context = textField(raw, 'context', prefix, issues, MAX_DESCRIPTION);
  const decision = textField(raw, 'decision', prefix, issues, MAX_DESCRIPTION);
  const consequences = textField(raw, 'consequences', prefix, issues, MAX_DESCRIPTION);
  let options: string[] | null = null;
  const optionsRaw = raw['options'];
  const optionsAt = joinPath(prefix, 'options');
  if (!Array.isArray(optionsRaw) || optionsRaw.length === 0) {
    issue(issues, optionsAt, 'invalid-field',
      'options must be a non-empty array of the alternatives considered');
  } else {
    options = [];
    for (let i = 0; i < optionsRaw.length; i += 1) {
      const option: unknown = optionsRaw[i];
      if (!isBoundedText(option, MAX_TEXT)) {
        issue(issues, `${optionsAt}[${i}]`, 'invalid-field', 'each option must be a non-empty string');
      } else {
        options.push(option);
      }
    }
    if (options.length !== optionsRaw.length) options = null;
  }
  if (decisionId === null || context === null || decision === null || consequences === null || options === null) {
    return null;
  }
  return { decisionId, context, options, decision, consequences };
}

function parseEdits(raw: unknown, prefix: string, issues: TopologyIssue[]): TopologyEdit[] {
  const at = joinPath(prefix, 'edits');
  const edits: TopologyEdit[] = [];
  if (raw === undefined) {
    issue(issues, at, 'missing-field', 'edits is required: a variant records the edits it makes');
    return edits;
  }
  if (!Array.isArray(raw)) {
    issue(issues, at, 'invalid-field', 'edits must be an array of { editId, kind, description }');
    return edits;
  }
  const ids = new Set<string>();
  for (let i = 0; i < raw.length; i += 1) {
    const item: unknown = raw[i];
    const itemAt = `${at}[${i}]`;
    if (!isRecordValue(item)) {
      issue(issues, itemAt, 'invalid-field', `${itemAt} must be an object`);
      continue;
    }
    checkUnknownKeys(item, EDIT_KEYS, itemAt, issues);
    const editId = textField(item, 'editId', itemAt, issues, MAX_ID);
    const kind = textField(item, 'kind', itemAt, issues);
    const description = textField(item, 'description', itemAt, issues, MAX_DESCRIPTION);
    if (editId === null || kind === null || description === null) continue;
    if (ids.has(editId)) {
      issue(issues, `${itemAt}.editId`, 'duplicate-id', `duplicate edit id "${editId}"`);
      continue;
    }
    ids.add(editId);
    edits.push({ editId, kind, description });
  }
  return edits;
}

function parseFigures(
  raw: unknown,
  prefix: string,
  issues: TopologyIssue[],
  componentIds: ReadonlySet<string>,
): TopologyFigure[] {
  const at = joinPath(prefix, 'figures');
  const figures: TopologyFigure[] = [];
  if (raw === undefined) return figures;
  if (!Array.isArray(raw)) {
    issue(issues, at, 'invalid-field', 'figures must be an array when present');
    return figures;
  }
  const ids = new Set<string>();
  for (let i = 0; i < raw.length; i += 1) {
    const figure = parseFigure(raw[i], `${at}[${i}]`, issues);
    if (figure === null) continue;
    if (ids.has(figure.figureId)) {
      issue(issues, `${at}[${i}].figureId`, 'duplicate-id', `duplicate figure id "${figure.figureId}"`);
      continue;
    }
    ids.add(figure.figureId);
    if (figure.subjectComponentId !== undefined && componentIds.size > 0
      && !componentIds.has(figure.subjectComponentId)) {
      issue(issues, `${at}[${i}].subjectComponentId`, 'unknown-component',
        `figure "${figure.figureId}" subjects unknown component "${figure.subjectComponentId}"`);
      continue;
    }
    figures.push(figure);
  }
  return figures;
}

/**
 * Validate a whole topology document (task 3.2): bounded component and
 * connector counts, known connector endpoints, an acyclic connector
 * graph, declared constraints consistent with their components, and — when
 * the document carries workload assumptions — complete ones. Total and
 * deterministic: every invalid shape refuses with field-path issues.
 */
export function validateTopologyDocument(raw: unknown): TopologyValidation<TopologyDocument> {
  const issues: TopologyIssue[] = [];
  const document = parseDocument(raw, '', issues);
  if (issues.length > 0 || document === null) return { status: 'refused', issues };
  return { status: 'ok', value: document };
}

/**
 * Validate a topology variant (tasks 3.1/3.2): its nested topology under
 * the `topology.` field paths, recorded workload assumptions present and
 * complete before comparison, every figure measured-or-labelled, and an
 * optional complete decision record.
 */
export function validateTopologyVariant(raw: unknown): TopologyValidation<TopologyVariant> {
  const issues: TopologyIssue[] = [];
  if (!isRecordValue(raw)) {
    issue(issues, '', 'not-an-object', 'a topology variant must be a JSON object');
    return { status: 'refused', issues };
  }
  checkUnknownKeys(raw, VARIANT_KEYS, '', issues);
  const variantId = textField(raw, 'variantId', '', issues, MAX_ID);
  const documentId = textField(raw, 'documentId', '', issues, MAX_ID);
  const label = textField(raw, 'label', '', issues);
  const edits = parseEdits(raw['edits'], '', issues);
  const topology = parseDocument(raw['topology'], 'topology', issues);
  const assumptions = parseAssumptions(raw['workloadAssumptions'], 'workloadAssumptions', issues, true);
  const componentIds = new Set<string>((topology?.components ?? []).map((c) => c.componentId));
  const figures = parseFigures(raw['figures'], '', issues, componentIds);
  let decision: TopologyDecision | null = null;
  if (raw['decision'] !== undefined && raw['decision'] !== null) {
    decision = parseDecision(raw['decision'], 'decision', issues);
  }
  if (issues.length > 0 || variantId === null || documentId === null || label === null
    || topology === null || assumptions === null) {
    return { status: 'refused', issues };
  }
  return {
    status: 'ok',
    value: { variantId, documentId, label, edits, topology, workloadAssumptions: assumptions, figures, decision },
  };
}

/**
 * Create the architecture-lab port over in-memory registries of validated
 * documents and variants. Registration and mutation are fail-closed:
 * invalid shapes, unknown documents/variants, duplicates and a second
 * decision all refuse with field-path issues and store nothing.
 */
export function createArchitectureLab(): ArchitectureLab {
  const documents = new Map<string, TopologyDocument>();
  const variants = new Map<string, TopologyVariant>();

  function refused<T>(issues: TopologyIssue[]): TopologyValidation<T> {
    return { status: 'refused', issues };
  }

  function registerDocument(document: unknown): TopologyValidation<TopologyDocument> {
    const validated = validateTopologyDocument(document);
    if (validated.status === 'refused') return validated;
    const value = validated.value;
    if (documents.has(value.documentId)) {
      return refused([{
        path: 'documentId',
        reason: 'duplicate-id',
        detail: `a topology document with id "${value.documentId}" is already registered`,
      }]);
    }
    documents.set(value.documentId, structuredClone(value));
    return validated;
  }

  function addVariant(variant: unknown): TopologyValidation<TopologyVariant> {
    const validated = validateTopologyVariant(variant);
    if (validated.status === 'refused') return validated;
    const value = validated.value;
    if (!documents.has(value.documentId)) {
      return refused([{
        path: 'documentId',
        reason: 'unknown-document',
        detail: `no topology document "${value.documentId}" is registered; register the baseline before adding variants`,
      }]);
    }
    if (variants.has(value.variantId)) {
      return refused([{
        path: 'variantId',
        reason: 'duplicate-id',
        detail: `a variant with id "${value.variantId}" is already recorded`,
      }]);
    }
    variants.set(value.variantId, structuredClone(value));
    return validated;
  }

  function recordFigure(variantId: string, figure: unknown): TopologyValidation<TopologyVariant> {
    const stored = variants.get(variantId);
    if (!stored) {
      return refused([{
        path: 'variantId',
        reason: 'unknown-variant',
        detail: `no variant "${String(variantId)}" is recorded`,
      }]);
    }
    const validated = validateTopologyFigure(figure);
    if (validated.status === 'refused') return validated;
    const next = validated.value;
    if (stored.figures.some((f) => f.figureId === next.figureId)) {
      return refused([{
        path: 'figureId',
        reason: 'duplicate-id',
        detail: `variant "${variantId}" already has a figure "${next.figureId}"`,
      }]);
    }
    if (next.subjectComponentId !== undefined
      && !stored.topology.components.some((c) => c.componentId === next.subjectComponentId)) {
      return refused([{
        path: 'subjectComponentId',
        reason: 'unknown-component',
        detail: `figure "${next.figureId}" subjects unknown component "${next.subjectComponentId}" in variant "${variantId}"`,
      }]);
    }
    stored.figures = [...stored.figures, structuredClone(next)];
    return { status: 'ok', value: structuredClone(stored) };
  }

  function recordDecision(variantId: string, decision: unknown): TopologyValidation<TopologyVariant> {
    const stored = variants.get(variantId);
    if (!stored) {
      return refused([{
        path: 'variantId',
        reason: 'unknown-variant',
        detail: `no variant "${String(variantId)}" is recorded`,
      }]);
    }
    const issues: TopologyIssue[] = [];
    const parsed = parseDecision(decision, 'decision', issues);
    if (issues.length > 0 || parsed === null) return refused(issues);
    if (stored.decision !== null) {
      return refused([{
        path: 'decision',
        reason: 'decision-already-recorded',
        detail: `variant "${variantId}" already records decision "${stored.decision.decisionId}"; a variant records exactly one ADR-style decision`,
      }]);
    }
    stored.decision = structuredClone(parsed);
    return { status: 'ok', value: structuredClone(stored) };
  }

  function getDocument(documentId: string): TopologyValidation<TopologyDocument> {
    const stored = documents.get(documentId);
    if (!stored) {
      return refused([{
        path: 'documentId',
        reason: 'unknown-document',
        detail: `no topology document "${String(documentId)}" is registered`,
      }]);
    }
    return { status: 'ok', value: structuredClone(stored) };
  }

  function getVariant(variantId: string): TopologyValidation<TopologyVariant> {
    const stored = variants.get(variantId);
    if (!stored) {
      return refused([{
        path: 'variantId',
        reason: 'unknown-variant',
        detail: `no variant "${String(variantId)}" is recorded`,
      }]);
    }
    return { status: 'ok', value: structuredClone(stored) };
  }

  function listVariants(documentId: string): TopologyValidation<TopologyVariant[]> {
    if (!documents.has(documentId)) {
      return refused([{
        path: 'documentId',
        reason: 'unknown-document',
        detail: `no topology document "${String(documentId)}" is registered`,
      }]);
    }
    const owned = [...variants.values()]
      .filter((v) => v.documentId === documentId)
      .map((v) => structuredClone(v));
    return { status: 'ok', value: owned };
  }

  return { registerDocument, addVariant, recordFigure, recordDecision, getDocument, getVariant, listVariants };
}
