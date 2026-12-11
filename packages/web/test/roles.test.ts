// Roles designer view-model (M10-04): pure chain edits, dirty
// tracking, candidate union, and the save-refusal message. Install-free.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addToChain,
  assignmentFor,
  availableCandidates,
  canEditRoles,
  candidateModels,
  isDirty,
  moveChainEntry,
  removeFromChain,
  reorderChainEntry,
  rolesEqual,
  rolesGuardNeeded,
  rolesSaveBody,
  saveRefusalMessage,
  setRoleEnabled,
  setRoleRules,
  type RolesConfig,
} from '../src/roles.ts';

function base(): RolesConfig {
  return {
    version: 1,
    assignments: [
      { role: 'architect', enabled: true, chain: ['omniroute/coding-free-fallback'], rules: { freeOnly: false, budgetCeiling: null, requireToolCalls: false } },
      { role: 'coder', enabled: true, chain: ['omniroute/coding-free-fallback', 'ollama/llama3.1'], rules: { freeOnly: true, budgetCeiling: null, requireToolCalls: true } },
    ],
  };
}

test('moveChainEntry reorders by one and stops at the ends (scenario: Chain reorder and edit update the draft)', () => {
  const cfg = base();
  const down = moveChainEntry(cfg, 'coder', 0, 1);
  assert.deepEqual(assignmentFor(down, 'coder')?.chain, ['ollama/llama3.1', 'omniroute/coding-free-fallback']);
  const atEnd = moveChainEntry(cfg, 'coder', 1, 1);
  assert.deepEqual(assignmentFor(atEnd, 'coder')?.chain, ['omniroute/coding-free-fallback', 'ollama/llama3.1']);
  const atStart = moveChainEntry(cfg, 'coder', 0, -1);
  assert.deepEqual(assignmentFor(atStart, 'coder')?.chain, ['omniroute/coding-free-fallback', 'ollama/llama3.1']);
});

test('reorderChainEntry moves to the drag target and ignores out-of-range', () => {
  const cfg: RolesConfig = {
    version: 1,
    assignments: [{ role: 'coder', enabled: true, chain: ['a/1', 'b/2', 'c/3'], rules: { freeOnly: false, budgetCeiling: null, requireToolCalls: false } }],
  };
  assert.deepEqual(assignmentFor(reorderChainEntry(cfg, 'coder', 2, 0), 'coder')?.chain, ['c/3', 'a/1', 'b/2']);
  assert.deepEqual(assignmentFor(reorderChainEntry(cfg, 'coder', 0, 9), 'coder')?.chain, ['a/1', 'b/2', 'c/3']);
});

test('addToChain appends provider/model ids and refuses duplicates and blanks', () => {
  const cfg = base();
  const added = addToChain(cfg, 'coder', 'lmstudio/local-model');
  assert.deepEqual(assignmentFor(added, 'coder')?.chain, ['omniroute/coding-free-fallback', 'ollama/llama3.1', 'lmstudio/local-model']);
  const dup = addToChain(cfg, 'coder', 'ollama/llama3.1');
  assert.deepEqual(assignmentFor(dup, 'coder')?.chain, ['omniroute/coding-free-fallback', 'ollama/llama3.1']);
  assert.deepEqual(assignmentFor(addToChain(cfg, 'coder', '  '), 'coder')?.chain, ['omniroute/coding-free-fallback', 'ollama/llama3.1']);
  assert.deepEqual(assignmentFor(addToChain(cfg, 'coder', 'no-slash'), 'coder')?.chain, ['omniroute/coding-free-fallback', 'ollama/llama3.1']);
});

test('removeFromChain removes by index; rules and enabled patch independently', () => {
  const cfg = base();
  assert.deepEqual(assignmentFor(removeFromChain(cfg, 'coder', 0), 'coder')?.chain, ['ollama/llama3.1']);
  const ruled = setRoleRules(cfg, 'coder', { budgetCeiling: 5, freeOnly: false });
  assert.deepEqual(assignmentFor(ruled, 'coder')?.rules, { freeOnly: false, budgetCeiling: 5, requireToolCalls: true });
  assert.equal(assignmentFor(setRoleEnabled(cfg, 'coder', false), 'coder')?.enabled, false);
});

test('rolesEqual and isDirty drive the unsaved guard (scenario: Navigation away with unsaved edits is guarded)', () => {
  const cfg = base();
  assert.equal(rolesEqual(cfg, base()), true);
  assert.equal(isDirty(cfg, cfg), false);
  assert.equal(isDirty(addToChain(cfg, 'coder', 'x/y'), cfg), true);
  assert.equal(isDirty(setRoleRules(cfg, 'coder', { freeOnly: false }), cfg), true);
});

test('candidateModels unions discovery and overlay, discovery first, deduped', () => {
  const candidates = candidateModels(
    {
      agents: [{ models: ['opencode/big-pickle'] }],
      gateways: [{ models: ['coding-free-fallback'] }],
      localServers: [{ models: [{ id: 'ollama/llama3.1' }] }],
    },
    [
      { provider: 'ollama', model: 'llama3.1' },
      { provider: 'acme', model: 'coder-x' },
      { provider: null, model: 'ignored' },
      { provider: 'acme', model: null },
    ],
  );
  assert.deepEqual(candidates, [
    { id: 'opencode/big-pickle', source: 'discovery' },
    { id: 'coding-free-fallback', source: 'discovery' },
    { id: 'ollama/llama3.1', source: 'discovery' },
    { id: 'acme/coder-x', source: 'overlay' },
  ]);
  assert.deepEqual(availableCandidates(candidates, ['acme/coder-x']).map((c) => c.id), ['opencode/big-pickle', 'coding-free-fallback', 'ollama/llama3.1']);
});

test('rolesSaveBody is the exact PUT body (scenario: Human-only refusal is shown, draft kept)', () => {
  const cfg = base();
  assert.deepEqual(rolesSaveBody(cfg), { roles: cfg });
});

test('saveRefusalMessage prefers the verbatim server message over generic classified copy', () => {
  const failure = { message: 'Not admitted. Re-run `devweft ui` to open a fresh session.' };
  assert.equal(
    saveRefusalMessage(failure, 'principal "bot" (remote) may not change account or policy state'),
    'principal "bot" (remote) may not change account or policy state',
  );
  assert.equal(saveRefusalMessage(failure, undefined), failure.message);
  assert.equal(saveRefusalMessage(failure, '  '), failure.message);
});

test('rolesGuardNeeded blocks every section exit while dirty, incl. palette task open to tasks (review correction)', () => {
  // Any non-roles target — sidebar, palette sections, palette/dashboard
  // task open ('tasks') — is guarded while the draft is dirty.
  assert.equal(rolesGuardNeeded('tasks', true), true);
  assert.equal(rolesGuardNeeded('dashboard', true), true);
  assert.equal(rolesGuardNeeded('recipes', true), true);
  // Staying on Roles is never guarded; a clean draft never blocks.
  assert.equal(rolesGuardNeeded('roles', true), false);
  assert.equal(rolesGuardNeeded('tasks', false), false);
  assert.equal(rolesGuardNeeded('dashboard', false), false);
});

test('canEditRoles requires local scope', () => {
  assert.equal(canEditRoles(['ui', 'local']), true);
  assert.equal(canEditRoles(['approve']), false);
  assert.equal(canEditRoles([]), false);
});
