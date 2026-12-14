// Skill registry view-model (R-N04, DW-012; ADR-024/017): the command
// matrix by entry state, exact command bodies, confirm copy, and
// rollback candidates. Pure functions — scenarios mirror the
// web-knowledge-catalogue delta spec.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  REGISTRY_COMMANDS,
  canActivateEntry,
  canRevokeEntry,
  canRollbackEntry,
  confirmationText,
  intakePromoteCommand,
  promoteCommandForIntake,
  registryCommandBody,
  registryRowText,
  rollbackCandidates,
  type RegistryEntryView,
  type RegistryIntakeView,
} from '../src/skill-registry.ts';

function entry(overrides: Partial<RegistryEntryView> = {}): RegistryEntryView {
  return {
    name: 'demo-skill',
    digest: 'abc123',
    origin: 'local',
    licence: 'MIT',
    status: 'active',
    active: true,
    approver: 'owner',
    approvedAt: 1700000000000,
    intakeId: 'intake-1',
    pinnedPath: '/data/skills/demo-skill/abc123',
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    ...overrides,
  };
}

const INTAKES: RegistryIntakeView[] = [
  { id: 'intake-new', sourceName: 'demo-skill', status: 'inspected', licence: 'MIT', treeDigest: 'def456' },
  { id: 'intake-approved', sourceName: 'demo-skill', status: 'approved', licence: 'MIT', treeDigest: 'abc123' },
  { id: 'intake-review', sourceName: 'other', status: 'review', licence: null, treeDigest: 'zzz999' },
  { id: 'intake-blocked', sourceName: 'dark', status: 'blocked', licence: null, treeDigest: null },
];

test('REGISTRY_COMMANDS is the exact serve-handler command set', () => {
  assert.deepEqual([...REGISTRY_COMMANDS], [
    'promote',
    'approve-promote',
    'verify',
    'revoke',
    'rollback',
    'activate',
    'mark-path-verified',
  ]);
});

test('verify is offered for every entry; revoke only when not revoked (scenario: Command matrix by state)', () => {
  assert.equal(canRevokeEntry(entry()), true);
  assert.equal(canRevokeEntry(entry({ status: 'revoked', active: false })), false);
});

test('activate is offered only for the active (non-revoked) entry', () => {
  assert.equal(canActivateEntry(entry()), true);
  assert.equal(canActivateEntry(entry({ status: 'revoked', active: false })), false);
  assert.equal(canActivateEntry(entry({ status: 'active', active: false })), false);
});

test('rollback needs another approved non-revoked digest of the same name (scenario: Command matrix by state)', () => {
  const rows = [
    entry(),
    entry({ digest: 'old111', active: false }),
    entry({ digest: 'gone22', status: 'revoked', active: false }),
    entry({ name: 'other', digest: 'oth333', active: false }),
  ];
  assert.equal(canRollbackEntry(entry(), rows), true);
  assert.deepEqual(rollbackCandidates(entry(), rows).map((r) => r.digest), ['old111']);
  assert.equal(canRollbackEntry(entry(), [entry()]), false);
});

test('promote binds to approved intakes; approve-promote to decidable ones', () => {
  assert.equal(promoteCommandForIntake(INTAKES[1]!), 'promote');
  assert.equal(promoteCommandForIntake(INTAKES[0]!), 'approve-promote');
  assert.equal(promoteCommandForIntake(INTAKES[2]!), 'approve-promote');
  assert.equal(promoteCommandForIntake(INTAKES[3]!), null);
  assert.equal(intakePromoteCommand(INTAKES[1]!), 'promote');
});

test('command bodies are exact wire shapes', () => {
  assert.deepEqual(registryCommandBody('verify', entry()), { command: 'verify', digest: 'abc123' });
  assert.deepEqual(registryCommandBody('revoke', entry()), { command: 'revoke', digest: 'abc123' });
  assert.deepEqual(registryCommandBody('rollback', entry(), { toDigest: 'old111' }), { command: 'rollback', digest: 'old111' });
  assert.deepEqual(registryCommandBody('promote', entry(), { intakeId: 'intake-9' }), { command: 'promote', intakeId: 'intake-9' });
  assert.deepEqual(registryCommandBody('approve-promote', entry(), { intakeId: 'intake-9' }), { command: 'approve-promote', intakeId: 'intake-9' });
});

test('activate body carries task, checkout and skill ids (server requires all three)', () => {
  assert.deepEqual(
    registryCommandBody('activate', entry(), { taskId: 't1', checkoutPath: '/wt', skillIds: ['demo-skill'] }),
    { command: 'activate', taskId: 't1', checkoutPath: '/wt', skillIds: ['demo-skill'] },
  );
});

test('mark-path-verified body defaults to the opencode agent', () => {
  assert.deepEqual(registryCommandBody('mark-path-verified', entry(), { platform: 'darwin' }), {
    command: 'mark-path-verified',
    agentId: 'opencode',
    platform: 'darwin',
  });
});

test('confirmation copy names skill, digest and effect (scenario: Confirm before send)', () => {
  assert.match(confirmationText(entry(), 'revoke'), /Revoke demo-skill@abc123/);
  assert.match(confirmationText(entry(), 'revoke'), /no longer be activated/i);
  assert.match(confirmationText(entry(), 'rollback', { toDigest: 'old111' }), /old111/);
  assert.match(confirmationText(entry(), 'verify'), /Re-verify/);
  assert.match(confirmationText(entry(), 'promote', { intakeId: 'intake-9' }), /pin/i);
});

test('registryRowText shows name, digest, state, licence and origin with unknown fallbacks', () => {
  assert.match(registryRowText(entry()), /demo-skill@abc123/);
  assert.match(registryRowText(entry()), /active/);
  assert.match(registryRowText(entry({ licence: null, origin: null })), /unknown/);
});
