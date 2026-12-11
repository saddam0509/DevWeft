import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Candidate, EligibilityContext, ModelEntry } from '../models/index.ts';
import {
  ROLE_IDS,
  defaultRolesConfig,
  previewRoles,
  roleRulesFor,
  validateRolesConfig,
} from './index.ts';
import type { RoleRules, RolesConfig } from './index.ts';

// M9-04 roles designer backend (ADR-041 decision 6; DW-011): pure preview
// over the existing eligible() + rank() ports. Role rules compose outside
// eligible() and only ever remove eligibility.

const NOW = Date.parse('2026-12-10T12:00:00Z');

const freeToolEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const paidToolEntry: ModelEntry = { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const unknownEntry: ModelEntry = { tool_call: true, reasoning: true, limit: { context: 128000 } };
const noToolEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: false, reasoning: true, limit: { context: 128000 } };

function cand(provider: string, model: string, entry: ModelEntry, over: Partial<Candidate> = {}): Candidate {
  return {
    provider,
    model,
    entry,
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { signedIn: true },
    ...over,
  };
}

const freeA = cand('acme', 'free-a', freeToolEntry);
const paidB = cand('acme', 'paid-b', paidToolEntry);
const unknownC = cand('acme', 'unknown-c', unknownEntry);
const noToolD = cand('acme', 'notool-d', noToolEntry);
const all = [freeA, paidB, unknownC, noToolD];

const ctx = (over: Partial<EligibilityContext> = {}): EligibilityContext => ({
  role: 'worker',
  minContext: 0,
  now: NOW,
  policy: { spend: 'budget', approvedUnknown: new Set(['acme/unknown-c']) },
  project: { trainingConsent: true },
  ...over,
});

/** Full RoleRules with the permissive defaults filled in. */
function rules(over: Partial<RoleRules> = {}): RoleRules {
  return { freeOnly: false, budgetCeiling: null, requireToolCalls: false, egmReview: 'off', ...over };
}

function rolesWith(assignment: Partial<RolesConfig['assignments'][number]> & { role: RolesConfig['assignments'][number]['role'] }): RolesConfig {
  const base = defaultRolesConfig();
  return {
    version: 1,
    assignments: base.assignments.map((a) => (a.role === assignment.role
      ? { ...a, ...assignment, rules: assignment.rules ? { ...a.rules, ...assignment.rules } : a.rules }
      : a)),
  };
}

function previewFor(config: RolesConfig, role: string, candidates: readonly Candidate[] = all, over: Partial<EligibilityContext> = {}) {
  const preview = previewRoles(config, candidates, ctx(over));
  const row = preview.roles.find((r) => r.role === role);
  assert.ok(row, `preview row for ${role}`);
  return row;
}

// --- Defaults ---

test('default config: all six roles, enabled, empty chains, permissive rules', () => {
  const config = defaultRolesConfig();
  assert.equal(config.version, 1);
  assert.deepEqual(config.assignments.map((a) => a.role), [...ROLE_IDS]);
  for (const a of config.assignments) {
    assert.equal(a.enabled, true);
    assert.deepEqual(a.chain, []);
    assert.deepEqual(a.rules, { freeOnly: false, budgetCeiling: null, requireToolCalls: false, egmReview: 'off' });
  }
});

test('default preview reproduces ranked-eligible behaviour (coder picks ranked eligible)', () => {
  const row = previewFor(defaultRolesConfig(), 'coder');
  assert.equal(row.active, 'acme/free-a');
  assert.equal(row.reason, 'ranked-default');
});

test('default preview with no eligible candidates reports ranked-default-none', () => {
  const denied = cand('acme', 'denied-e', freeToolEntry);
  const row = previewFor(defaultRolesConfig(), 'coder', [denied], { project: { trainingConsent: true, deny: ['acme/denied-e'] } });
  assert.equal(row.active, null);
  assert.equal(row.reason, 'ranked-default-none');
});

// --- Chain resolution ---

test('eligible primary wins with chain-primary', () => {
  const config = rolesWith({ role: 'coder', chain: ['acme/free-a', 'acme/paid-b'] });
  const row = previewFor(config, 'coder');
  assert.equal(row.active, 'acme/free-a');
  assert.equal(row.reason, 'chain-primary');
});

test('ineligible primary falls back in chain order with reasons', () => {
  const config = rolesWith({ role: 'coder', chain: ['acme/notool-d', 'acme/paid-b'] });
  const row = previewFor(config, 'coder');
  assert.equal(row.active, 'acme/paid-b');
  assert.equal(row.reason, 'chain-fallback');
  assert.deepEqual(row.fallbacks, [
    { model: 'acme/notool-d', eligible: false, reasons: ['no-tool-calls'] },
  ]);
});

test('whole chain blocked reports every member and no active model', () => {
  const config = rolesWith({ role: 'coder', chain: ['acme/notool-d', 'acme/missing-0'] });
  const row = previewFor(config, 'coder');
  assert.equal(row.active, null);
  assert.equal(row.reason, 'chain-blocked');
  assert.equal(row.fallbacks.length, 2);
  assert.deepEqual(row.fallbacks[0], { model: 'acme/notool-d', eligible: false, reasons: ['no-tool-calls'] });
  assert.equal(row.fallbacks[1]?.model, 'acme/missing-0');
  assert.equal(row.fallbacks[1]?.eligible, false);
  assert.ok((row.fallbacks[1]?.reasons.length ?? 0) > 0);
});

test('disabled role reports disabled with no fallbacks', () => {
  const config = rolesWith({ role: 'reviewer', enabled: false, chain: ['acme/free-a'] });
  const row = previewFor(config, 'reviewer');
  assert.equal(row.active, null);
  assert.equal(row.reason, 'disabled');
  assert.deepEqual(row.fallbacks, []);
});

// --- Role rules ---

test('free-only rule excludes a paid model under a budget spend policy', () => {
  const config = rolesWith({ role: 'coder', chain: ['acme/paid-b', 'acme/free-a'], rules: rules({ freeOnly: true }) });
  const row = previewFor(config, 'coder');
  assert.equal(row.active, 'acme/free-a');
  assert.equal(row.reason, 'chain-fallback');
  assert.deepEqual(row.fallbacks[0], { model: 'acme/paid-b', eligible: false, reasons: ['spend-paid'] });
});

test('free-only rule excludes an unknown-price model', () => {
  const config = rolesWith({ role: 'coder', chain: ['acme/unknown-c'], rules: rules({ freeOnly: true }) });
  const row = previewFor(config, 'coder');
  assert.equal(row.active, null);
  assert.deepEqual(row.fallbacks[0]?.reasons, ['spend-unknown']);
});

test('budget-ceiling rule excludes a candidate above the ceiling', () => {
  const config = rolesWith({ role: 'coder', chain: ['acme/paid-b', 'acme/free-a'], rules: rules({ budgetCeiling: 10 }) });
  const row = previewFor(config, 'coder');
  assert.equal(row.active, 'acme/free-a');
  assert.deepEqual(row.fallbacks[0]?.reasons, ['over-budget-ceiling']);
});

test('budget-ceiling rule passes a candidate at or under the ceiling', () => {
  const config = rolesWith({ role: 'coder', chain: ['acme/paid-b'], rules: rules({ budgetCeiling: 18 }) });
  const row = previewFor(config, 'coder');
  assert.equal(row.active, 'acme/paid-b');
});

test('budget-ceiling rule excludes unknown price as never free', () => {
  const config = rolesWith({ role: 'coder', chain: ['acme/unknown-c'], rules: rules({ budgetCeiling: 5 }) });
  const row = previewFor(config, 'coder');
  assert.equal(row.active, null);
  assert.deepEqual(row.fallbacks[0]?.reasons, ['price-unknown']);
});

test('tool-calls rule excludes a no-tool model for the architect role', () => {
  const config = rolesWith({ role: 'architect', chain: ['acme/notool-d', 'acme/free-a'], rules: rules({ requireToolCalls: true }) });
  const row = previewFor(config, 'architect', all, { role: 'architect' });
  assert.equal(row.active, 'acme/free-a');
  assert.equal(row.fallbacks[0]?.model, 'acme/notool-d');
  assert.ok((row.fallbacks[0]?.reasons.includes('no-tool-calls') ?? false));
});

test('without the tool-calls rule, an architect chain member without tools stays eligible', () => {
  const config = rolesWith({ role: 'architect', chain: ['acme/notool-d'] });
  const row = previewFor(config, 'architect', all, { role: 'architect' });
  assert.equal(row.active, 'acme/notool-d');
  assert.equal(row.reason, 'chain-primary');
});

test('eligibility still gates chain members regardless of permissive rules', () => {
  const config = rolesWith({ role: 'coder', chain: ['acme/free-a'] });
  const row = previewFor(config, 'coder', all, { project: { trainingConsent: true, deny: ['acme/free-a'] } });
  assert.equal(row.active, null);
  assert.equal(row.reason, 'chain-blocked');
  assert.deepEqual(row.fallbacks[0]?.reasons, ['denied']);
});

// --- Helpers ---

test('roleRulesFor returns the default permissive rules for an unset role', () => {
  assert.deepEqual(roleRulesFor(defaultRolesConfig(), 'tester'), { freeOnly: false, budgetCeiling: null, requireToolCalls: false, egmReview: 'off' });
});

test('preview covers all six roles in contract order', () => {
  const preview = previewRoles(defaultRolesConfig(), all, ctx());
  assert.deepEqual(preview.roles.map((r) => r.role), [...ROLE_IDS]);
  assert.ok(typeof preview.computedAt === 'string' && preview.computedAt.length > 0);
});

// --- Validation ---

test('validateRolesConfig accepts the default and a configured chain', () => {
  assert.deepEqual(validateRolesConfig(defaultRolesConfig()), []);
  assert.deepEqual(validateRolesConfig(rolesWith({ role: 'coder', chain: ['acme/free-a'], rules: rules({ budgetCeiling: 5 }) })), []);
});

test('validateRolesConfig rejects unknown role ids', () => {
  const issues = validateRolesConfig({ version: 1, assignments: [{ role: 'chief', enabled: true, chain: [], rules: { freeOnly: false, budgetCeiling: null, requireToolCalls: false } }] });
  assert.equal(issues.length, 1);
  assert.match(issues[0] ?? '', /unknown role/);
});

test('validateRolesConfig rejects duplicate roles', () => {
  const one = { role: 'coder', enabled: true, chain: [], rules: { freeOnly: false, budgetCeiling: null, requireToolCalls: false } };
  const issues = validateRolesConfig({ version: 1, assignments: [one, one] });
  assert.ok(issues.some((i) => /duplicate role/.test(i)));
});

test('validateRolesConfig rejects malformed chain entries and duplicate chain members', () => {
  const bad = validateRolesConfig(rolesWith({ role: 'coder', chain: ['noslash'] }));
  assert.ok(bad.some((i) => /chain/.test(i)));
  const dup = validateRolesConfig(rolesWith({ role: 'coder', chain: ['acme/free-a', 'acme/free-a'] }));
  assert.ok(dup.some((i) => /duplicate chain/.test(i)));
});

test('validateRolesConfig rejects negative or non-finite ceilings and wrong version', () => {
  assert.ok(validateRolesConfig(rolesWith({ role: 'coder', rules: rules({ budgetCeiling: -1 }) })).length > 0);
  assert.ok(validateRolesConfig(rolesWith({ role: 'coder', rules: rules({ budgetCeiling: Number.NaN }) })).length > 0);
  const versionIssues = validateRolesConfig({ version: 2, assignments: [] } as unknown as RolesConfig);
  assert.ok(versionIssues.some((i) => /version/.test(i)));
});

// --- M10-02 reviewer egmReview rule (ADR-042) ---

test('stored config without egmReview stays valid and fills off', () => {
  const stored = JSON.parse(JSON.stringify(defaultRolesConfig())) as RolesConfig;
  for (const a of stored.assignments) delete (a.rules as Partial<RoleRules>).egmReview;
  assert.deepEqual(validateRolesConfig(stored), []);
  const coerced = roleRulesFor(stored as RolesConfig, 'reviewer');
  assert.equal(coerced.egmReview, 'off');
});

test('egmReview before-start validates on reviewer and preview eligibility is unchanged', () => {
  const config = rolesWith({ role: 'reviewer', chain: ['acme/free-a'], rules: rules({ egmReview: 'before-start' }) });
  assert.deepEqual(validateRolesConfig(config), []);
  const row = previewFor(config, 'reviewer');
  assert.equal(row.active, 'acme/free-a');
  assert.equal(row.reason, 'chain-primary');
  assert.equal(roleRulesFor(config, 'reviewer').egmReview, 'before-start');
});

test('egmReview invalid value is rejected naming egmReview', () => {
  const raw = JSON.parse(JSON.stringify(defaultRolesConfig())) as Record<string, unknown>;
  const assignments = raw.assignments as Array<Record<string, unknown>>;
  const reviewer = assignments.find((a) => a.role === 'reviewer') as Record<string, unknown>;
  (reviewer.rules as Record<string, unknown>).egmReview = 'sometimes';
  const issues = validateRolesConfig(raw);
  assert.ok(issues.some((i) => /egmReview/.test(i)), issues.join('; '));
});

test('validateRolesConfig rejects non-objects and extra keys', () => {
  assert.ok(validateRolesConfig(null).length > 0);
  assert.ok(validateRolesConfig('roles').length > 0);
  const extra = validateRolesConfig({ ...defaultRolesConfig(), surprise: true });
  assert.ok(extra.some((i) => /unknown key/.test(i)));
});
