import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import type { Principal } from '../api/index.ts';
import { decideIntake, inspectIntake, landSkill } from './index.ts';
import {
  SkillRegistry,
  promoteSkill,
  revokeSkill,
  rollbackSkill,
  skillPathsFor,
  markSkillPathVerified,
  verifySkill,
  syncSkill,
} from './registry.ts';

// M3-05 (ADR-024; DW-012/DW-013/DW-022): the approved-skill registry —
// promotion only after an approval for the exact digest, pinned storage
// with re-verification before every sync/activation, upgrade as full
// re-intake, per-task activation copying only selected approved skills,
// revocation, rollback, and agent paths unverified until tested.
// Test names are the living-spec scenario titles.

const LOCAL: Principal = { kind: 'cli', id: 'owner', scopes: ['local'] };
const REMOTE: Principal = { kind: 'remote', id: 'paired-phone', scopes: ['read', 'approve'] };

interface Fixture {
  root: string;
  dataRoot: string;
  store: Store;
  registry: SkillRegistry;
}

function setup(): Fixture {
  const root = mkdtempSync(join(tmpdir(), 'devweft-registry-'));
  const dataRoot = join(root, 'data');
  mkdirSync(dataRoot, { recursive: true });
  const store = openStore(join(root, 'devweft.db'));
  return { root, dataRoot, store, registry: new SkillRegistry(store, dataRoot) };
}

function teardown(f: Fixture): void {
  f.store.close();
  rmSync(f.root, { recursive: true, force: true });
}

/** Write a clean (low-risk, MIT) skill source tree and land+inspect it. */
function landClean(
  f: Fixture,
  intakeId: string,
  name: string,
  body = 'Body\n',
): { digest: string } {
  const src = join(f.root, name);
  mkdirSync(join(src, 'references'), { recursive: true });
  writeFileSync(join(src, 'SKILL.md'), `---\nname: ${name}\ndescription: Does ${name} things.\n---\n${body}`);
  writeFileSync(join(src, 'references', 'a.md'), 'ref\n');
  writeFileSync(join(src, 'LICENSE'), 'MIT License\n');
  landSkill(f.store, { dataRoot: f.dataRoot, sourceDir: src, intakeId, actor: 'test', origin: 'local-folder' });
  const result = inspectIntake(f.store, { dataRoot: f.dataRoot, intakeId });
  return { digest: result.treeDigest };
}

/** Land a high-risk (lifecycle hook) skill, block it, and return its digest. */
function landBlocked(f: Fixture, intakeId: string, name: string): { digest: string } {
  const src = join(f.root, name);
  mkdirSync(join(src, 'references'), { recursive: true });
  writeFileSync(join(src, 'SKILL.md'), `---\nname: ${name}\ndescription: Harmful.\n---\nBody\n`);
  writeFileSync(join(src, 'references', 'a.md'), 'ref\n');
  writeFileSync(join(src, 'LICENSE'), 'MIT License\n');
  writeFileSync(join(src, 'package.json'), JSON.stringify({ scripts: { postinstall: 'echo pwned' } }));
  landSkill(f.store, { dataRoot: f.dataRoot, sourceDir: src, intakeId, actor: 'test' });
  const result = inspectIntake(f.store, { dataRoot: f.dataRoot, intakeId });
  decideIntake(f.store, intakeId, 'test');
  return { digest: result.treeDigest };
}

function approve(f: Fixture, intakeId: string): void {
  f.registry.approveAndPromote(intakeId, LOCAL);
}

function eventsByKind(f: Fixture, kind: string): Array<Record<string, unknown>> {
  return f.store
    .listEvents({ limit: 10000 })
    .filter((e) => e.kind === kind)
    .map((e) => e.payload as Record<string, unknown>);
}

test('approved skill is promoted exactly once and re-verifies (scenario: Approved skill is promoted)', () => {
  const f = setup();
  try {
    const { digest } = landClean(f, 'intake-1', 'table-format');
    approve(f, 'intake-1');
    const entry = f.store.getSkillRegistryEntry('table-format', digest);
    assert.ok(entry, 'registry entry recorded');
    assert.equal(entry?.status, 'active');
    assert.equal(entry?.isActive, true);
    const pinned = join(f.dataRoot, 'skills', `table-format@${digest}`);
    assert.ok(existsSync(join(pinned, 'SKILL.md')), 'pinned copy exists exactly once');
    // Re-promotion is idempotent: one row, one copy.
    const again = promoteSkill(f.store, { dataRoot: f.dataRoot, intakeId: 'intake-1', principal: LOCAL });
    assert.equal(again.digest, digest);
    assert.equal(f.store.listSkillRegistryEntries('table-format').length, 1, 'still one row');
    assert.deepEqual(verifySkill(f.store, { dataRoot: f.dataRoot, name: 'table-format' }), { ok: true, digest });
  } finally {
    teardown(f);
  }
});

test('promoted skill row carries origin, licence, digest, scanner versions, findings, approver and time (scenario: Approved skill is recorded)', () => {
  const f = setup();
  try {
    const { digest } = landClean(f, 'intake-2', 'table-format');
    // Give the intake a recorded scan run + an external-scanner finding so
    // the snapshot carries scanner names/versions and findings.
    f.store.recordSkillScanRun({ intakeId: 'intake-2', scanner: 'skillspector', scannerVersion: '1.2.3', completed: true, findingCount: 1 });
    const existing = f.store.listSkillFindings('intake-2');
    f.store.replaceSkillFindings('intake-2', [
      ...existing,
      { scanner: 'skillspector', scannerVersion: '1.2.3', severity: 'low', code: 'note', filePath: 'SKILL.md', line: 1, message: 'external note' },
    ]);
    approve(f, 'intake-2');
    const entry = f.store.getSkillRegistryEntry('table-format', digest);
    assert.ok(entry);
    assert.equal(entry?.origin, 'local-folder');
    assert.equal(entry?.licence, 'MIT');
    assert.equal(entry?.digest, digest);
    assert.equal(entry?.approver, 'owner');
    assert.ok(entry!.approvedAt > 0);
    assert.ok(
      entry!.scannerVersions.some((s) => s.scanner === 'skillspector' && s.version === '1.2.3'),
      'scanner versions recorded',
    );
    assert.ok(
      entry!.findings.some((x) => x.code === 'note'),
      'findings snapshot recorded',
    );
    // Findings remain attached to the record (intake rows still retrievable).
    assert.ok(f.store.listSkillFindings('intake-2').some((x) => x.code === 'note'));
  } finally {
    teardown(f);
  }
});

test('unapproved skill is not promoted (scenario: Unapproved skill is not promoted)', () => {
  const f = setup();
  try {
    const { digest } = landClean(f, 'intake-3', 'table-format');
    assert.throws(
      () => promoteSkill(f.store, { dataRoot: f.dataRoot, intakeId: 'intake-3', principal: LOCAL }),
      /no approval/,
    );
    assert.equal(f.store.getSkillRegistryEntry('table-format', digest), null);
    assert.equal(existsSync(join(f.dataRoot, 'skills', `table-format@${digest}`)), false);
  } finally {
    teardown(f);
  }
});

test('promoting a tampered quarantine tree is refused and nothing is pinned (scenario: Wrong digest is not stored as approved)', () => {
  const f = setup();
  try {
    const { digest } = landClean(f, 'intake-4', 'table-format');
    f.registry.approveOnly('intake-4', LOCAL);
    // Post-approval edit inside quarantine changes the tree digest.
    writeFileSync(join(f.dataRoot, 'quarantine', 'intake-4', 'references', 'a.md'), 'tampered\n');
    assert.throws(
      () => promoteSkill(f.store, { dataRoot: f.dataRoot, intakeId: 'intake-4', principal: LOCAL }),
      /digest mismatch/,
    );
    assert.equal(f.store.getSkillRegistryEntry('table-format', digest), null);
    assert.equal(existsSync(join(f.dataRoot, 'skills', `table-format@${digest}`)), false);
    assert.ok(eventsByKind(f, 'skill.requarantined').length >= 1, 'requarantine recorded');
  } finally {
    teardown(f);
  }
});

test('verify passes when the pinned copy matches the approved digest (scenario: Matching digest syncs)', () => {
  const f = setup();
  try {
    const { digest } = landClean(f, 'intake-5', 'table-format');
    approve(f, 'intake-5');
    assert.deepEqual(syncSkill(f.store, { dataRoot: f.dataRoot, name: 'table-format' }), { ok: true, digest });
  } finally {
    teardown(f);
  }
});

test('digest mismatch refuses sync, records skill.requarantined and never copies (scenario: Mismatch re-quarantines)', () => {
  const f = setup();
  try {
    const { digest } = landClean(f, 'intake-6', 'table-format');
    approve(f, 'intake-6');
    writeFileSync(join(f.dataRoot, 'skills', `table-format@${digest}`, 'references', 'a.md'), 'edited after approval\n');
    const result = syncSkill(f.store, { dataRoot: f.dataRoot, name: 'table-format' });
    assert.equal(result.ok, false);
    assert.match(String((result as { reason?: string }).reason ?? ''), /digest mismatch/);
    const events = eventsByKind(f, 'skill.requarantined');
    assert.equal(events.length, 1);
    assert.equal(events[0]?.name, 'table-format');
    assert.equal(events[0]?.digest, digest);
  } finally {
    teardown(f);
  }
});

test('missing pinned copy refuses sync and flags re-intake, never syncs from quarantine (scenario: Missing approved copy)', () => {
  const f = setup();
  try {
    const { digest } = landClean(f, 'intake-7', 'table-format');
    approve(f, 'intake-7');
    rmSync(join(f.dataRoot, 'skills', `table-format@${digest}`), { recursive: true, force: true });
    const result = syncSkill(f.store, { dataRoot: f.dataRoot, name: 'table-format' });
    assert.equal(result.ok, false);
    assert.match(String((result as { reason?: string }).reason ?? ''), /missing/);
    assert.equal(eventsByKind(f, 'skill.reintake').length, 1);
    // The quarantine copy is NOT used as a sync source.
    const checkout = join(f.root, 'checkout-7');
    mkdirSync(checkout, { recursive: true });
    const act = f.registry.activate('task-7', ['table-format'], { checkoutPath: checkout });
    assert.equal(act.activated.length, 0);
    assert.equal(existsSync(join(checkout, '.opencode', 'skills', 'table-format')), false);
  } finally {
    teardown(f);
  }
});

test('an upgraded skill lands in quarantine under a new intake and is not registered (scenario: Upgrade re-enters quarantine)', () => {
  const f = setup();
  try {
    const v1 = landClean(f, 'intake-8a', 'table-format', 'v1\n');
    approve(f, 'intake-8a');
    const v2 = landClean(f, 'intake-8b', 'table-format', 'v2 upgraded\n');
    assert.notEqual(v2.digest, v1.digest);
    assert.ok(existsSync(join(f.dataRoot, 'quarantine', 'intake-8b', 'SKILL.md')), 'upgrade in quarantine');
    assert.ok(eventsByKind(f, 'skill.quarantined').some((p) => p.intakeId === 'intake-8b'));
    assert.equal(f.store.getSkillRegistryEntry('table-format', v2.digest), null, 'not registered');
  } finally {
    teardown(f);
  }
});

test('old approval does not approve the upgrade: promotion refused until the new digest is approved (scenario: Old approval does not approve the upgrade)', () => {
  const f = setup();
  try {
    landClean(f, 'intake-9a', 'table-format', 'v1\n');
    approve(f, 'intake-9a');
    const v2 = landClean(f, 'intake-9b', 'table-format', 'v2 upgraded\n');
    assert.throws(
      () => promoteSkill(f.store, { dataRoot: f.dataRoot, intakeId: 'intake-9b', principal: LOCAL }),
      /no approval/,
    );
    assert.equal(f.store.getActiveSkillRegistryEntry('table-format')?.digest !== v2.digest, true);
  } finally {
    teardown(f);
  }
});

test('activation copies only the selected approved skills into the checkout as regular files (scenarios: Selected approved skills are copied; Unselected approved skill is not copied)', () => {
  const f = setup();
  try {
    const s1 = landClean(f, 'intake-10a', 'alpha-skill');
    const s2 = landClean(f, 'intake-10b', 'beta-skill');
    approve(f, 'intake-10a');
    approve(f, 'intake-10b');
    const checkout = join(f.root, 'checkout-10');
    mkdirSync(checkout, { recursive: true });
    const result = f.registry.activate('task-10', ['alpha-skill'], { checkoutPath: checkout });
    assert.deepEqual(result.refused, []);
    assert.equal(result.activated.length, 1);
    assert.equal(result.activated[0]?.name, 'alpha-skill');
    assert.equal(result.activated[0]?.digest, s1.digest);
    const copied = join(checkout, '.opencode', 'skills', 'alpha-skill', 'SKILL.md');
    assert.ok(existsSync(copied), 'S1 copied');
    assert.equal(lstatSync(copied).isFile(), true);
    assert.equal(lstatSync(copied).isSymbolicLink(), false);
    assert.equal(readFileSync(copied, 'utf8').includes('Does alpha-skill things.'), true);
    // S2 approved but not selected: not copied.
    assert.equal(existsSync(join(checkout, '.opencode', 'skills', 'beta-skill')), false);
    assert.ok(s2.digest.length === 64);
  } finally {
    teardown(f);
  }
});

test('activation writes nothing outside the task checkout (scenario: No global injection)', () => {
  const f = setup();
  try {
    landClean(f, 'intake-11', 'table-format');
    approve(f, 'intake-11');
    const checkout = join(f.root, 'checkout-11');
    mkdirSync(checkout, { recursive: true });
    f.registry.activate('task-11', ['table-format'], { checkoutPath: checkout });
    // Nothing landed in a home/global agent path under the fixture root or data root quarantine.
    assert.equal(existsSync(join(f.root, '.opencode')), false);
    assert.equal(existsSync(join(f.dataRoot, '.opencode')), false);
  } finally {
    teardown(f);
  }
});

test('activation never creates symlinks in the checkout (scenario: Symlink is never used for activation)', () => {
  const f = setup();
  try {
    const src = join(f.root, 'linked-skill');
    mkdirSync(join(src, 'references'), { recursive: true });
    writeFileSync(join(src, 'SKILL.md'), '---\nname: linked-skill\ndescription: Has a link.\n---\nBody\n');
    writeFileSync(join(src, 'LICENSE'), 'MIT License\n');
    writeFileSync(join(src, 'references', 'real.md'), 'real content\n');
    writeFileSync(join(src, 'references', 'alias.md'), 'alias content\n');
    symlinkSync('real.md', join(src, 'references', 'link.md'));
    landSkill(f.store, { dataRoot: f.dataRoot, sourceDir: src, intakeId: 'intake-12', actor: 'test' });
    const inspected = inspectIntake(f.store, {
      dataRoot: f.dataRoot,
      intakeId: 'intake-12',
    });
    f.registry.approveOnly('intake-12', LOCAL);
    const promoted = promoteSkill(f.store, { dataRoot: f.dataRoot, intakeId: 'intake-12', principal: LOCAL });
    assert.equal(promoted.digest, inspected.treeDigest);
    const checkout = join(f.root, 'checkout-12');
    mkdirSync(checkout, { recursive: true });
    const result = f.registry.activate('task-12', ['linked-skill'], { checkoutPath: checkout });
    assert.equal(result.activated.length, 1, JSON.stringify(result));
    const linkPath = join(checkout, '.opencode', 'skills', 'linked-skill', 'references', 'link.md');
    assert.equal(existsSync(linkPath), true);
    assert.equal(lstatSync(linkPath).isSymbolicLink(), false, 'copied as a regular file/file content');
    assert.equal(readFileSync(linkPath, 'utf8'), 'real content\n');
  } finally {
    teardown(f);
  }
});

test('activation refuses an unapproved skill and reports the reason explicitly (scenario: Unapproved skill is refused)', () => {
  const f = setup();
  try {
    landClean(f, 'intake-13', 'table-format');
    // Inspected but never approved/promoted.
    const checkout = join(f.root, 'checkout-13');
    mkdirSync(checkout, { recursive: true });
    const result = f.registry.activate('task-13', ['table-format'], { checkoutPath: checkout });
    assert.equal(result.activated.length, 0);
    assert.equal(result.refused.length, 1);
    assert.equal(result.refused[0]?.name, 'table-format');
    assert.match(result.refused[0]?.reason ?? '', /not approved|no registry/);
    assert.equal(existsSync(join(checkout, '.opencode', 'skills', 'table-format')), false);
    assert.ok(eventsByKind(f, 'skill.activation-refused').length >= 1, 'refusal recorded');
  } finally {
    teardown(f);
  }
});

test('activation refuses a skill whose pinned copy no longer matches (scenario: Digest mismatch is refused)', () => {
  const f = setup();
  try {
    const { digest } = landClean(f, 'intake-14', 'table-format');
    approve(f, 'intake-14');
    writeFileSync(join(f.dataRoot, 'skills', `table-format@${digest}`, 'SKILL.md'), 'tampered after approval\n');
    const checkout = join(f.root, 'checkout-14');
    mkdirSync(checkout, { recursive: true });
    const result = f.registry.activate('task-14', ['table-format'], { checkoutPath: checkout });
    assert.equal(result.activated.length, 0);
    assert.match(result.refused[0]?.reason ?? '', /digest mismatch/);
    assert.equal(existsSync(join(checkout, '.opencode', 'skills', 'table-format', 'SKILL.md')), false);
    assert.ok(eventsByKind(f, 'skill.requarantined').length >= 1, 'routed to re-quarantine');
  } finally {
    teardown(f);
  }
});

test('activation refuses a high-risk skill with no override (scenario: Blocked skill is refused)', () => {
  const f = setup();
  try {
    landBlocked(f, 'intake-15', 'evil-skill');
    assert.equal(f.store.getSkillIntake('intake-15')?.status, 'blocked');
    const checkout = join(f.root, 'checkout-15');
    mkdirSync(checkout, { recursive: true });
    const result = f.registry.activate('task-15', ['evil-skill'], { checkoutPath: checkout });
    assert.equal(result.activated.length, 0);
    assert.equal(result.refused.length, 1);
    assert.equal(existsSync(join(checkout, '.opencode', 'skills', 'evil-skill')), false);
  } finally {
    teardown(f);
  }
});

test('one refused skill is reported while the valid one still activates (scenario: One bad skill does not copy the others silently)', () => {
  const f = setup();
  try {
    landClean(f, 'intake-16a', 'alpha-skill');
    approve(f, 'intake-16a');
    landClean(f, 'intake-16b', 'gamma-skill');
    const checkout = join(f.root, 'checkout-16');
    mkdirSync(checkout, { recursive: true });
    const result = f.registry.activate('task-16', ['alpha-skill', 'gamma-skill'], { checkoutPath: checkout });
    assert.equal(result.activated.length, 1);
    assert.equal(result.activated[0]?.name, 'alpha-skill');
    assert.equal(result.refused.length, 1);
    assert.equal(result.refused[0]?.name, 'gamma-skill');
    assert.ok(existsSync(join(checkout, '.opencode', 'skills', 'alpha-skill')), 'valid copied');
    assert.equal(existsSync(join(checkout, '.opencode', 'skills', 'gamma-skill')), false, 'refused not copied');
  } finally {
    teardown(f);
  }
});

test('revoked skill cannot be activated and cannot be re-promoted (scenario: Revoked skill cannot be activated)', () => {
  const f = setup();
  try {
    const { digest } = landClean(f, 'intake-17', 'table-format');
    approve(f, 'intake-17');
    revokeSkill(f.store, { dataRoot: f.dataRoot, name: 'table-format', principal: LOCAL });
    const checkout = join(f.root, 'checkout-17');
    mkdirSync(checkout, { recursive: true });
    const result = f.registry.activate('task-17', ['table-format'], { checkoutPath: checkout });
    assert.equal(result.activated.length, 0);
    assert.match(result.refused[0]?.reason ?? '', /revoked/);
    assert.equal(existsSync(join(checkout, '.opencode', 'skills', 'table-format')), false);
    // Re-promotion of the revoked digest is refused at the store guard.
    assert.throws(
      () => promoteSkill(f.store, { dataRoot: f.dataRoot, intakeId: 'intake-17', principal: LOCAL }),
      /revoked/,
    );
    assert.ok(digest.length === 64);
  } finally {
    teardown(f);
  }
});

test('revocation writes a skill.revoked event with skill, digest, time and actor (scenario: Revocation is recorded)', () => {
  const f = setup();
  try {
    const { digest } = landClean(f, 'intake-18', 'table-format');
    approve(f, 'intake-18');
    revokeSkill(f.store, { dataRoot: f.dataRoot, name: 'table-format', principal: LOCAL });
    const events = eventsByKind(f, 'skill.revoked');
    assert.equal(events.length, 1);
    assert.equal(events[0]?.name, 'table-format');
    assert.equal(events[0]?.digest, digest);
    assert.equal(events[0]?.actor, 'owner');
    assert.equal(typeof events[0]?.at, 'number');
  } finally {
    teardown(f);
  }
});

test('rollback makes the previous approved digest active again (scenario: Rollback restores the prior digest)', () => {
  const f = setup();
  try {
    const v1 = landClean(f, 'intake-19a', 'table-format', 'v1\n');
    approve(f, 'intake-19a');
    const v2 = landClean(f, 'intake-19b', 'table-format', 'v2\n');
    approve(f, 'intake-19b');
    assert.equal(f.store.getActiveSkillRegistryEntry('table-format')?.digest, v2.digest);
    const rolled = rollbackSkill(f.store, { dataRoot: f.dataRoot, name: 'table-format', toDigest: v1.digest, principal: LOCAL });
    assert.equal(rolled.digest, v1.digest);
    assert.equal(f.store.getActiveSkillRegistryEntry('table-format')?.digest, v1.digest);
    // D1 re-verifies before sync.
    assert.deepEqual(verifySkill(f.store, { dataRoot: f.dataRoot, name: 'table-format' }), { ok: true, digest: v1.digest });
    assert.ok(eventsByKind(f, 'skill.rolled-back').length >= 1);
  } finally {
    teardown(f);
  }
});

test('rollback to an unapproved digest is refused and the active digest is unchanged (scenario: Rollback to an unapproved digest is refused)', () => {
  const f = setup();
  try {
    const v1 = landClean(f, 'intake-20a', 'table-format', 'v1\n');
    approve(f, 'intake-20a');
    assert.equal(f.store.getActiveSkillRegistryEntry('table-format')?.digest, v1.digest);
    assert.throws(
      () => rollbackSkill(f.store, { dataRoot: f.dataRoot, name: 'table-format', toDigest: 'f'.repeat(64), principal: LOCAL }),
      /unknown|no recorded approval/,
    );
    assert.equal(f.store.getActiveSkillRegistryEntry('table-format')?.digest, v1.digest);
  } finally {
    teardown(f);
  }
});

test('agent skill paths are unverified by default (scenario: Unverified path is labelled)', () => {
  const f = setup();
  try {
    const linux = skillPathsFor('opencode', 'linux', f.store);
    assert.equal(linux.length, 1);
    assert.equal(linux[0]?.verified, false);
    assert.equal(linux[0]?.path, '.opencode/skills');
    const win = skillPathsFor('opencode', 'win32', f.store);
    assert.equal(win[0]?.verified, false);
    assert.equal(win[0]?.path, '.opencode\\skills');
    const mac = skillPathsFor('opencode', 'darwin', f.store);
    assert.equal(mac[0]?.verified, false);
  } finally {
    teardown(f);
  }
});

test('a platform-tested path can be marked verified (scenario: Tested path is labelled verified)', () => {
  const f = setup();
  try {
    markSkillPathVerified(f.store, { agentId: 'opencode', platform: 'linux', principal: LOCAL });
    const linux = skillPathsFor('opencode', 'linux', f.store);
    assert.equal(linux[0]?.verified, true);
    // Other platforms stay unverified.
    assert.equal(skillPathsFor('opencode', 'win32', f.store)[0]?.verified, false);
  } finally {
    teardown(f);
  }
});

test('registry writes require a local human principal (scenario: Local-only registry writes)', () => {
  const f = setup();
  try {
    landClean(f, 'intake-22', 'table-format');
    f.registry.approveOnly('intake-22', LOCAL);
    for (const principal of [REMOTE, { kind: 'cli', id: 'worker', scopes: ['read'] } as Principal]) {
      assert.throws(() => promoteSkill(f.store, { dataRoot: f.dataRoot, intakeId: 'intake-22', principal }), /human/);
      assert.throws(() => revokeSkill(f.store, { dataRoot: f.dataRoot, name: 'table-format', principal }), /human/);
      assert.throws(() => rollbackSkill(f.store, { dataRoot: f.dataRoot, name: 'table-format', toDigest: 'x', principal }), /human/);
    }
    assert.equal(f.store.listAllSkillRegistryEntries().length, 0, 'nothing written');
  } finally {
    teardown(f);
  }
});

test('activation reports the agent path as unverified until tested (scenario: Unverified path is labelled, activation)', () => {
  const f = setup();
  try {
    landClean(f, 'intake-23', 'table-format');
    approve(f, 'intake-23');
    const checkout = join(f.root, 'checkout-23');
    mkdirSync(checkout, { recursive: true });
    const result = f.registry.activate('task-23', ['table-format'], { checkoutPath: checkout });
    assert.equal(result.activated.length, 1);
    assert.equal(result.pathVerified, false);
    assert.equal(result.agentPath, '.opencode/skills');
  } finally {
    teardown(f);
  }
});

test('activation never follows a symlink out of the task checkout', { skip: process.platform === 'win32' }, () => {
  const f = setup();
  try {
    landClean(f, 'intake-sym', 'table-format');
    approve(f, 'intake-sym');
    const outside = join(f.root, 'home-dot-opencode');
    mkdirSync(join(outside, 'skills', 'table-format'), { recursive: true });
    writeFileSync(join(outside, 'skills', 'table-format', 'USER-OWNED'), 'keep me\n');
    const checkout = join(f.root, 'checkout-sym');
    mkdirSync(checkout, { recursive: true });
    symlinkSync(outside, join(checkout, '.opencode'));
    const act = f.registry.activate('task-sym', ['table-format'], { checkoutPath: checkout });
    assert.equal(act.activated.length, 0);
    assert.match(JSON.stringify(act), /leaves the task checkout/);
    assert.equal(readFileSync(join(outside, 'skills', 'table-format', 'USER-OWNED'), 'utf8'), 'keep me\n');
  } finally {
    teardown(f);
  }
});
