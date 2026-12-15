// Architecture Lab topology model + structure validator
// (learning-debug-and-failure-labs tasks 3.1/3.2, DW-026/DW-025; EDU-07;
// AC-27; ADR-026/041; design D4): topology documents (components,
// connectors, constraints, workload assumptions), variant/decision records,
// the measured-or-labelled figure rule (an unlabelled capacity claim is
// refused naming the missing basis), and the deterministic total validator
// (bounded graph, assumptions present, per-figure basis) with field-path
// errors — cyclic and oversized graphs refused. Data only; documents are
// inert and never executed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_TOPOLOGY_COMPONENTS,
  MAX_TOPOLOGY_CONNECTORS,
  createArchitectureLab,
  validateTopologyDocument,
  validateTopologyFigure,
  validateTopologyVariant,
} from './architecture-lab.ts';
import type {
  TopologyFigure,
  TopologyIssue,
  TopologyValidation,
} from './architecture-lab.ts';

function okValue<T>(outcome: TopologyValidation<T>): T {
  if (outcome.status !== 'ok') {
    assert.fail(`expected ok, got refused: ${JSON.stringify(outcome.issues)}`);
  }
  return (outcome as { value: T }).value;
}

function issuesOf<T>(outcome: TopologyValidation<T>): TopologyIssue[] {
  assert.equal(outcome.status, 'refused', 'expected refused, got ok');
  return (outcome as { issues: TopologyIssue[] }).issues;
}

function hasIssue(issues: TopologyIssue[], path: string, reason?: string): TopologyIssue {
  const found = issues.find((i) => i.path === path && (reason === undefined || i.reason === reason));
  assert.ok(found, `expected issue at ${path}${reason ? ` (${reason})` : ''}, got ${JSON.stringify(issues)}`);
  return found;
}

const ASSUMPTIONS = {
  requestsPerSecond: 850,
  dataSize: 'orders table ~18 GB, growing 2 GB/month',
  growth: '12% monthly request growth over the next two quarters',
};

interface BaselineDocument {
  documentId: string;
  title: string;
  components: Array<{ componentId: string; kind: string; label: string }>;
  connectors: Array<{ connectorId: string; fromComponentId: string; toComponentId: string; protocol?: string }>;
  constraints: Array<{ constraintId: string; kind: string; description: string; subjectComponentId?: string; costClass?: string }>;
  workloadAssumptions: { requestsPerSecond: number; dataSize: string; growth: string };
}

function baselineDocument(): BaselineDocument {
  return {
    documentId: 'checkout-topology',
    title: 'Checkout service topology',
    components: [
      { componentId: 'api', kind: 'service', label: 'Checkout API' },
      { componentId: 'db', kind: 'database', label: 'Orders database' },
    ],
    connectors: [
      { connectorId: 'api-to-db', fromComponentId: 'api', toComponentId: 'db', protocol: 'postgres' },
    ],
    constraints: [
      { constraintId: 'durability', kind: 'consistency', description: 'no lost orders on crash', subjectComponentId: 'db' },
      { constraintId: 'cost-note', kind: 'cost', description: 'single-node database is the cheap baseline', costClass: 'low' },
    ],
    workloadAssumptions: { ...ASSUMPTIONS },
  };
}

function measuredFigure(over: Partial<TopologyFigure> = {}): TopologyFigure {
  return {
    figureId: 'cap-seeded',
    kind: 'capacity',
    subjectComponentId: 'api',
    value: 1200,
    unit: 'req/s',
    basis: 'measured',
    basisNote: 'local load run on this host, 2026-12-15, seeded fixture data',
    ...over,
  };
}

function cacheVariant(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    variantId: 'with-cache',
    documentId: 'checkout-topology',
    label: 'Add a read-through cache in front of the database',
    edits: [
      { editId: 'edit-add-cache', kind: 'add-component', description: 'add cache component in front of db' },
      { editId: 'edit-rewire', kind: 'add-connector', description: 'route reads api -> cache -> db' },
    ],
    topology: {
      documentId: 'checkout-topology-cache',
      title: 'Checkout topology with cache',
      components: [
        { componentId: 'api', kind: 'service', label: 'Checkout API' },
        { componentId: 'cache', kind: 'cache', label: 'Read-through cache' },
        { componentId: 'db', kind: 'database', label: 'Orders database' },
      ],
      connectors: [
        { connectorId: 'api-to-cache', fromComponentId: 'api', toComponentId: 'cache' },
        { connectorId: 'cache-to-db', fromComponentId: 'cache', toComponentId: 'db' },
      ],
      constraints: [
        { constraintId: 'staleness', kind: 'consistency', description: 'cache entries may lag price changes by up to 60s', subjectComponentId: 'cache' },
      ],
    },
    workloadAssumptions: { ...ASSUMPTIONS },
    figures: [
      measuredFigure(),
      {
        figureId: 'lat-p95',
        kind: 'latency',
        subjectComponentId: 'cache',
        value: 40,
        unit: 'ms',
        basis: 'simulated',
        basisNote: `simulated under the recorded assumptions (${ASSUMPTIONS.requestsPerSecond} req/s, ${ASSUMPTIONS.dataSize})`,
      },
    ],
    decision: null,
    ...over,
  };
}

const DECISION = {
  decisionId: 'adr-cache-1',
  context: 'p95 latency on order reads is too high at the recorded workload',
  options: ['add a cache', 'scale the database vertically', 'do nothing'],
  decision: 'add a read-through cache',
  consequences: 'reads get faster; prices may be stale for up to 60s and a new component must be operated',
};

test('3.1 a valid topology document validates and returns a detached copy', () => {
  const doc = baselineDocument();
  const value = okValue(validateTopologyDocument(doc));
  assert.equal(value.documentId, 'checkout-topology');
  assert.equal(value.components.length, 2);
  assert.deepEqual(value.workloadAssumptions, ASSUMPTIONS);
  // Detached: mutating the input afterwards must not leak into the value.
  doc.components.push({ componentId: 'x', kind: 'service', label: 'X' });
  (doc.workloadAssumptions as { requestsPerSecond: number }).requestsPerSecond = 1;
  assert.equal(value.components.length, 2);
  assert.equal(value.workloadAssumptions?.requestsPerSecond, ASSUMPTIONS.requestsPerSecond);
});

test('3.1 AC-27: cache variant under recorded assumptions, decision stored, every figure labelled with its basis', () => {
  const lab = createArchitectureLab();
  okValue(lab.registerDocument(baselineDocument()));
  const stored = okValue(lab.addVariant(cacheVariant()));
  assert.equal(stored.variantId, 'with-cache');
  assert.deepEqual(stored.workloadAssumptions, ASSUMPTIONS);
  assert.equal(stored.edits.length, 2);
  assert.equal(stored.topology.components.some((c) => c.componentId === 'cache'), true);

  const withDecision = okValue(lab.recordDecision('with-cache', DECISION));
  assert.equal(withDecision.decision?.decisionId, 'adr-cache-1');
  assert.deepEqual(withDecision.decision?.options, DECISION.options);

  const viewed = okValue(lab.getVariant('with-cache'));
  assert.equal(viewed.decision?.decision, 'add a read-through cache');
  const bases = viewed.figures.map((f) => `${f.kind}:${f.basis}`);
  assert.deepEqual(bases, ['capacity:measured', 'latency:simulated']);
  for (const figure of viewed.figures) {
    assert.ok(figure.basisNote.trim() !== '', 'each figure shows its basis note');
  }
  // The stored variant is what comparison reads — assumptions travel with it.
  assert.equal(viewed.workloadAssumptions?.requestsPerSecond, ASSUMPTIONS.requestsPerSecond);
});

test('3.1 an unlabelled capacity claim is refused naming the missing basis', () => {
  const lab = createArchitectureLab();
  okValue(lab.registerDocument(baselineDocument()));
  const unlabelled = { figureId: 'claim-10k', kind: 'capacity', value: 10000, unit: 'users' };
  const issues = issuesOf(lab.addVariant(cacheVariant({ figures: [unlabelled] })));
  const issue = hasIssue(issues, 'figures[0].basis', 'unlabelled-figure');
  assert.match(issue.detail, /measured|simulated/);

  // Same refusal at record time, and the stored variant is unchanged.
  okValue(lab.addVariant(cacheVariant()));
  const before = okValue(lab.getVariant('with-cache')).figures.length;
  const refused = issuesOf(lab.recordFigure('with-cache', unlabelled));
  hasIssue(refused, 'basis', 'unlabelled-figure');
  assert.equal(okValue(lab.getVariant('with-cache')).figures.length, before);
});

test('3.1 a simulated figure without its assumptions note is refused as unlabelled', () => {
  const figure = measuredFigure({ basis: 'simulated', basisNote: ' ' });
  const issues = issuesOf(validateTopologyFigure(figure));
  hasIssue(issues, 'basisNote', 'unlabelled-figure');
});

test('3.2 a cyclic connector graph is refused (including a self-loop)', () => {
  const cyclic = baselineDocument();
  cyclic.connectors = [
    { connectorId: 'a2b', fromComponentId: 'api', toComponentId: 'db' },
    { connectorId: 'b2a', fromComponentId: 'db', toComponentId: 'api' },
  ];
  const issues = issuesOf(validateTopologyDocument(cyclic));
  const issue = hasIssue(issues, 'connectors', 'cyclic-graph');
  assert.match(issue.detail, /api/);

  const selfLoop = baselineDocument();
  selfLoop.connectors = [{ connectorId: 'loop', fromComponentId: 'api', toComponentId: 'api' }];
  hasIssue(issuesOf(validateTopologyDocument(selfLoop)), 'connectors[0]', 'cyclic-graph');
});

test('3.2 an oversized graph is refused before any other judgement', () => {
  const big = baselineDocument();
  big.components = Array.from({ length: MAX_TOPOLOGY_COMPONENTS + 1 }, (_, i) => ({
    componentId: `c${i}`,
    kind: 'service',
    label: `C${i}`,
  }));
  big.connectors = [];
  hasIssue(issuesOf(validateTopologyDocument(big)), 'components', 'graph-too-large');

  const manyEdges: ReturnType<typeof baselineDocument>['connectors'] = Array.from(
    { length: MAX_TOPOLOGY_CONNECTORS + 1 },
    (_, i) => ({ connectorId: `e${i}`, fromComponentId: 'api', toComponentId: 'db' }),
  );
  const wide = baselineDocument();
  wide.connectors = manyEdges;
  hasIssue(issuesOf(validateTopologyDocument(wide)), 'connectors', 'graph-too-large');
});

test('3.2 missing workload assumptions are refused with the field path', () => {
  const noAssumptions = cacheVariant();
  delete noAssumptions['workloadAssumptions'];
  hasIssue(issuesOf(validateTopologyVariant(noAssumptions)), 'workloadAssumptions', 'missing-assumptions');

  const partial = cacheVariant({ workloadAssumptions: { requestsPerSecond: 10, dataSize: 'small' } });
  hasIssue(issuesOf(validateTopologyVariant(partial)), 'workloadAssumptions.growth', 'missing-assumptions');
});

test('3.2 unknown connector endpoints and duplicate component ids are refused by field path', () => {
  const ghost = baselineDocument();
  ghost.connectors = [{ connectorId: 'g', fromComponentId: 'api', toComponentId: 'ghost' }];
  hasIssue(issuesOf(validateTopologyDocument(ghost)), 'connectors[0].toComponentId', 'unknown-component');

  const dup = baselineDocument();
  dup.components.push({ componentId: 'api', kind: 'service', label: 'Again' });
  hasIssue(issuesOf(validateTopologyDocument(dup)), 'components[2].componentId', 'duplicate-id');
});

test('validator is total: hostile shapes refuse with named field-path issues, never throw', () => {
  for (const hostile of [null, undefined, 42, 'topology', [], true]) {
    const issues = issuesOf(validateTopologyDocument(hostile));
    assert.ok(issues.length >= 1);
    assert.ok(issues[0]!.path.length >= 0 && issues[0]!.detail.length > 0);
  }
  const issues = issuesOf(validateTopologyDocument({ components: 'nope', connectors: 7 }));
  hasIssue(issues, 'documentId');
  hasIssue(issues, 'components');
  hasIssue(issues, 'connectors');

  // Non-finite figure values refuse (a capacity claim must be a real number).
  hasIssue(issuesOf(validateTopologyFigure(measuredFigure({ value: Number.NaN }))), 'value');
  hasIssue(issuesOf(validateTopologyFigure(measuredFigure({ value: Number.POSITIVE_INFINITY }))), 'value');
  hasIssue(issuesOf(validateTopologyFigure(measuredFigure({ value: -1 }))), 'value');
});

test('documents are inert data: executable-looking or unknown fields are refused by path', () => {
  const doc = baselineDocument() as unknown as Record<string, unknown>;
  doc['script'] = 'run-me';
  hasIssue(issuesOf(validateTopologyDocument(doc)), 'script', 'unknown-field');

  const withCode = baselineDocument();
  (withCode.components[0] as Record<string, unknown>)['command'] = 'rm -rf /';
  hasIssue(issuesOf(validateTopologyDocument(withCode)), 'components[0].command', 'unknown-field');
});

test('constraints: costClass belongs to cost constraints only', () => {
  const doc = baselineDocument();
  doc.constraints = [
    { constraintId: 'c1', kind: 'capacity', description: 'at most 5k req/s', costClass: 'high' },
  ] as unknown as typeof doc.constraints;
  hasIssue(issuesOf(validateTopologyDocument(doc)), 'constraints[0].costClass');

  // And a cost constraint keeps its relative cost class (never a billing quote).
  const ok = baselineDocument();
  const value = okValue(validateTopologyDocument(ok));
  assert.equal(value.constraints.find((c) => c.kind === 'cost')?.costClass, 'low');
});

test('variant topology is itself validated (nested cyclic graph refused under topology path)', () => {
  const variant = cacheVariant();
  (variant['topology'] as { connectors: unknown[] }).connectors = [
    { connectorId: 'x', fromComponentId: 'api', toComponentId: 'cache' },
    { connectorId: 'y', fromComponentId: 'cache', toComponentId: 'api' },
  ];
  hasIssue(issuesOf(validateTopologyVariant(variant)), 'topology.connectors', 'cyclic-graph');
});

test('service refusals: unknown document/variant, duplicate registration, second decision', () => {
  const lab = createArchitectureLab();
  // Variant against a baseline that was never registered.
  hasIssue(issuesOf(lab.addVariant(cacheVariant())), 'documentId', 'unknown-document');

  okValue(lab.registerDocument(baselineDocument()));
  hasIssue(issuesOf(lab.registerDocument(baselineDocument())), 'documentId', 'duplicate-id');
  okValue(lab.addVariant(cacheVariant()));
  hasIssue(issuesOf(lab.addVariant(cacheVariant())), 'variantId', 'duplicate-id');

  hasIssue(issuesOf(lab.recordFigure('no-such-variant', measuredFigure())), 'variantId', 'unknown-variant');
  hasIssue(issuesOf(lab.getVariant('no-such-variant')), 'variantId', 'unknown-variant');
  hasIssue(issuesOf(lab.getDocument('no-such-document')), 'documentId', 'unknown-document');
  hasIssue(issuesOf(lab.listVariants('no-such-document')), 'documentId', 'unknown-document');
  assert.equal(okValue(lab.listVariants('checkout-topology')).length, 1);

  okValue(lab.recordDecision('with-cache', DECISION));
  hasIssue(
    issuesOf(lab.recordDecision('with-cache', { ...DECISION, decisionId: 'adr-2' })),
    'decision',
    'decision-already-recorded',
  );
});

test('decision records must be complete ADR-style records', () => {
  const lab = createArchitectureLab();
  okValue(lab.registerDocument(baselineDocument()));
  okValue(lab.addVariant(cacheVariant()));
  const issues = issuesOf(lab.recordDecision('with-cache', { ...DECISION, context: ' ', options: [] }));
  hasIssue(issues, 'decision.context');
  hasIssue(issues, 'decision.options');
  // The incomplete decision was not stored.
  assert.equal(okValue(lab.getVariant('with-cache')).decision, null);
});

test('recorded figures append in order and stay labelled in the stored variant', () => {
  const lab = createArchitectureLab();
  okValue(lab.registerDocument(baselineDocument()));
  okValue(lab.addVariant(cacheVariant({ figures: [] })));
  const after = okValue(lab.recordFigure('with-cache', measuredFigure({ figureId: 'only' })));
  assert.equal(after.figures.length, 1);
  assert.equal(after.figures[0]?.basis, 'measured');
  assert.match(after.figures[0]?.basisNote ?? '', /local load run/);
});
