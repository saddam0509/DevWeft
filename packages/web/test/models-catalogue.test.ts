// Model catalogue view-model (R-N04, DW-005/DW-021; ADR-021): price
// classes (unknown = paid), eligibility reasons mirroring the pure
// server rules, filters, and overlay-form validation mirroring
// validateOverlayEntry. Pure functions — scenarios mirror the
// web-knowledge-catalogue delta spec.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  OVERLAY_ACCESS_CLASSES,
  catalogueRow,
  catalogueRows,
  eligibleReasons,
  filterCatalogueRows,
  overlayEntryBody,
  priceClassLabel,
  validateOverlayForm,
  type CatalogueModelView,
  type OverlayFormInput,
} from '../src/models-catalogue.ts';

const ROWS: CatalogueModelView[] = [
  {
    provider: 'ollama',
    model: 'llama3',
    entry: { cost: { input: 0, output: 0 }, tool_call: true, limit: { context: 8192 } },
    overlayAccess: 'local',
    overlayTrains: false,
    source: 'snapshot',
  },
  {
    provider: 'openai',
    model: 'gpt-x',
    entry: { cost: { input: 3, output: 15 }, tool_call: true, limit: { context: 128000 } },
    overlayAccess: 'api-key',
    overlayTrains: false,
    source: 'snapshot',
  },
  {
    provider: 'mystery',
    model: 'no-price',
    entry: { tool_call: false },
    overlayAccess: null,
    overlayTrains: null,
    source: 'snapshot',
  },
  {
    provider: 'partial',
    model: 'half-price',
    entry: { cost: { input: 0 }, tool_call: true, limit: { context: 4096 } },
    overlayAccess: 'free-tier',
    overlayTrains: null,
    source: 'snapshot',
  },
];

test('price class mirrors the server rule: both-zero or local is free, partial/missing is unknown', () => {
  const rows = catalogueRows(ROWS);
  const byKey = new Map(rows.map((r) => [`${r.provider}/${r.model}`, r]));
  assert.equal(byKey.get('ollama/llama3')!.priceClass, 'free');
  assert.equal(byKey.get('openai/gpt-x')!.priceClass, 'paid');
  assert.equal(byKey.get('mystery/no-price')!.priceClass, 'unknown');
  assert.equal(byKey.get('partial/half-price')!.priceClass, 'unknown');
});

test('unknown price reads as paid (scenario: Unknown price reads as paid)', () => {
  assert.equal(priceClassLabel('unknown'), 'paid (unknown price)');
  assert.equal(priceClassLabel('free'), 'free');
  assert.equal(priceClassLabel('paid'), 'paid');
});

test('eligibility mirrors eligible(): access, spend, tools, context, training consent', () => {
  const rows = catalogueRows(ROWS);
  const byKey = new Map(rows.map((r) => [`${r.provider}/${r.model}`, r]));
  assert.deepEqual(byKey.get('ollama/llama3')!.reasons, []);
  assert.equal(byKey.get('ollama/llama3')!.eligible, true);
  // Paid under free-only spend + no training consent row for free-tier.
  assert.ok(byKey.get('openai/gpt-x')!.reasons.includes('spend-paid'));
  assert.ok(byKey.get('mystery/no-price')!.reasons.includes('access-unverified'));
  assert.ok(byKey.get('mystery/no-price')!.reasons.includes('spend-unknown'));
  assert.ok(byKey.get('mystery/no-price')!.reasons.includes('no-tool-calls'));
  assert.ok(byKey.get('partial/half-price')!.reasons.includes('training-consent-missing'));
});

test('filters: free-only excludes unknown; eligible-only keeps only eligible rows', () => {
  const rows = catalogueRows(ROWS);
  assert.deepEqual(filterCatalogueRows(rows, { freeOnly: true, eligibleOnly: false }).map((r) => r.model), ['llama3']);
  assert.deepEqual(filterCatalogueRows(rows, { freeOnly: false, eligibleOnly: true }).map((r) => r.model), ['llama3']);
  assert.equal(filterCatalogueRows(rows, { freeOnly: false, eligibleOnly: false }).length, 4);
});

test('tool support reads tool_call true/false/absent honestly', () => {
  const rows = catalogueRows(ROWS);
  const byKey = new Map(rows.map((r) => [`${r.provider}/${r.model}`, r]));
  assert.equal(byKey.get('ollama/llama3')!.toolSupport, 'yes');
  assert.equal(byKey.get('mystery/no-price')!.toolSupport, 'no');
  assert.equal(catalogueRow({ provider: 'p', model: 'm', entry: {}, overlayAccess: 'local', overlayTrains: false, source: 's' }).toolSupport, 'unknown');
});

const VALID_FORM: OverlayFormInput = {
  provider: 'acme',
  model: 'fast-1',
  access: 'free-tier',
  toolCall: true,
  trainsOnPrompts: false,
  costInput: '0',
  costOutput: '0',
  context: '32000',
  evidence: 'Provider pricing page reviewed 2026-12-14: free tier, no training.',
};

test('a valid overlay form passes with no issues', () => {
  assert.deepEqual(validateOverlayForm(VALID_FORM), {});
});

test('overlay validation is inline: bad access, negative cost, empty evidence (scenario: Overlay validation is inline)', () => {
  const issues = validateOverlayForm({ ...VALID_FORM, access: 'bogus', costInput: '-1', evidence: '  ' });
  assert.match(issues.access ?? '', /access/i);
  assert.match(issues.costInput ?? '', /cost/i);
  assert.match(issues.evidence ?? '', /evidence/i);
  assert.equal(issues.model, undefined);
});

test('overlay validation: empty provider/model and non-positive context', () => {
  const issues = validateOverlayForm({ ...VALID_FORM, provider: '', model: '', context: '0' });
  assert.match(issues.provider ?? '', /provider/i);
  assert.match(issues.model ?? '', /model/i);
  assert.match(issues.context ?? '', /context/i);
});

test('the overlay POST body mirrors the CLI contract with an acknowledged confirmation', () => {
  const body = overlayEntryBody(VALID_FORM);
  assert.deepEqual(body.entry.provider, 'acme');
  assert.deepEqual(body.entry.cost, { input: 0, output: 0 });
  assert.deepEqual(body.entry.limit, { context: 32000 });
  assert.equal(body.entry.toolCall, true);
  assert.deepEqual(body.confirmation, { reviewedBy: 'owner', acknowledged: true, evidence: VALID_FORM.evidence });
});

test('the authorised access classes match the overlay loader', () => {
  assert.deepEqual([...OVERLAY_ACCESS_CLASSES], ['local', 'api-key', 'free-tier', 'subscription-cli']);
});
