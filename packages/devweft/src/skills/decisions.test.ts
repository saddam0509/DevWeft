import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import type { Principal } from '../api/index.ts';
import {
  approveSkill,
  classifyRisk,
  decideIntake,
  inspectIntake,
  landSkill,
  overrideSkill,
  rejectSkill,
  runScanners,
  verdictFor,
} from './index.ts';
import type { ScanOutcome, SkillScannerPort } from './index.ts';

// M3-04 (ADR-024, DW-012/DW-022): final risk classification across all
// scanners, high blocked/owner override, medium human review, low one-click,
// local-only gates (unit level; HTTP level in cli/serve-skills.test.ts), and
// never-labelled-safe verdict wording.

function tmpDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

function makeSource(base: string, name: string, opts: { withLicence?: boolean; executable?: boolean; lifecycle?: boolean } = {}): string {
  const dir = join(base, name);
  mkdirSync(join(dir, 'references'), { recursive: true });
  writeFileSync(join(dir, 'SKILL.md'), `---\nname: ${name}\ndescription: Formats tables.\n---\nBody\n`);
  writeFileSync(join(dir, 'references', 'a.md'), 'ref\n');
  if (opts.withLicence !== false) writeFileSync(join(dir, 'LICENSE'), 'MIT License\n');
  if (opts.executable) {
    writeFileSync(join(dir, 'run.sh'), '#!/bin/sh\necho hi\n');
    chmodSync(join(dir, 'run.sh'), 0o755);
  }
  if (opts.lifecycle) {
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { postinstall: 'echo pwned' } }));
  }
  return dir;
}

function openTestStore(base: string): Store {
  return openStore(join(base, 'devweft.db'));
}

const human: Principal = { kind: 'cli', id: 'owner@local', scopes: ['local'] };
const remote: Principal = { kind: 'remote', id: 'paired-phone', scopes: ['read'] };
const agentPrincipal: Principal = { kind: 'cli', id: 'worker-1', scopes: ['read'] };

function fakeScanner(name: string, version: string | null, outcome: ScanOutcome): SkillScannerPort {
  return {
    name,
    version,
    async scan(): Promise<ScanOutcome> {
      return outcome;
    },
  };
}

async function landAndInspect(store: Store, base: string, intakeId: string, src: string): Promise<string> {
  const { intakeId: id } = landSkill(store, { dataRoot: base, sourceDir: src, intakeId, actor: 'test' });
  inspectIntake(store, { dataRoot: base, intakeId: id });
  return id;
}

function eventsOfKind(store: Store, kind: string): number {
  return store.listEvents({ limit: 10000 }).filter((e) => e.kind === kind).length;
}

test('classifyRisk: high finding dominates a medium finding', () => {
  assert.equal(
    classifyRisk([
      { scanner: 'builtin', scannerVersion: null, severity: 'medium', code: 'executable', filePath: 'run.sh', line: null, message: 'x' },
      { scanner: 'extscan', scannerVersion: '1', severity: 'high', code: 'evil', filePath: null, line: null, message: 'y' },
    ]),
    'high',
  );
});

test('classifyRisk: medium findings only classify as medium', () => {
  assert.equal(
    classifyRisk([
      { scanner: 'builtin', scannerVersion: null, severity: 'medium', code: 'unknown-licence', filePath: null, line: null, message: 'x' },
    ]),
    'medium',
  );
});

test('classifyRisk: no findings classifies as low', () => {
  assert.equal(classifyRisk([]), 'low');
});

test('high without override is blocked with a skill.blocked event', async () => {
  const base = tmpDir('devweft-skill-blocked-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'evil-skill', { lifecycle: true });
    const intakeId = await landAndInspect(store, base, 'intake-blocked', src);
    const decision = decideIntake(store, intakeId, 'test');
    assert.equal(decision.risk, 'high');
    assert.equal(decision.status, 'blocked');
    assert.equal(store.getSkillIntake(intakeId)?.status, 'blocked');
    assert.equal(eventsOfKind(store, 'skill.blocked'), 1);
    decideIntake(store, intakeId, 'test');
    assert.equal(eventsOfKind(store, 'skill.blocked'), 1, 're-deciding does not duplicate the blocked event');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('owner override unblocks one digest with an approval row and skill.overridden event', async () => {
  const base = tmpDir('devweft-skill-override-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'evil-skill', { lifecycle: true });
    const intakeId = await landAndInspect(store, base, 'intake-override', src);
    decideIntake(store, intakeId, 'test');
    const digest = store.getSkillIntake(intakeId)?.treeDigest as string;
    const result = overrideSkill(store, { intakeId, principal: human, reason: 'audited; postinstall only prints a banner' });
    assert.equal(result.status, 'approved');
    const approvals = store.listSkillApprovals(intakeId);
    assert.equal(approvals.length, 1);
    assert.equal(approvals[0]?.kind, 'override');
    assert.equal(approvals[0]?.treeDigest, digest);
    assert.equal(approvals[0]?.approver, 'owner@local');
    assert.equal(approvals[0]?.reason, 'audited; postinstall only prints a banner');
    assert.equal(eventsOfKind(store, 'skill.overridden'), 1);
    // The decision pass now leaves the overridden digest alone.
    const after = decideIntake(store, intakeId, 'test');
    assert.equal(after.status, 'approved');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('override without a reason is refused and the skill remains blocked', async () => {
  const base = tmpDir('devweft-skill-noreason-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'evil-skill', { lifecycle: true });
    const intakeId = await landAndInspect(store, base, 'intake-noreason', src);
    decideIntake(store, intakeId, 'test');
    assert.throws(() => overrideSkill(store, { intakeId, principal: human, reason: '   ' }), /reason/);
    assert.equal(store.getSkillIntake(intakeId)?.status, 'blocked');
    assert.equal(store.listSkillApprovals(intakeId).length, 0);
    assert.equal(eventsOfKind(store, 'skill.overridden'), 0);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('override does not carry to a new digest', async () => {
  const base = tmpDir('devweft-skill-newdigest-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'evil-skill', { lifecycle: true });
    const intakeId = await landAndInspect(store, base, 'intake-newdigest', src);
    decideIntake(store, intakeId, 'test');
    overrideSkill(store, { intakeId, principal: human, reason: 'known risk, accepted' });
    assert.equal(store.getSkillIntake(intakeId)?.status, 'approved');
    // A changed copy (still high) lands as a new intake with a new digest.
    const src2 = makeSource(base, 'evil-skill-v2', { lifecycle: true });
    const intakeId2 = await landAndInspect(store, base, 'intake-newdigest2', src2);
    const decision = decideIntake(store, intakeId2, 'test');
    assert.equal(decision.status, 'blocked');
    // Re-inspection of the overridden intake after a content change also
    // re-blocks it: mutate the quarantined tree and re-inspect.
    writeFileSync(join(base, 'quarantine', intakeId, 'references', 'a.md'), 'changed\n');
    inspectIntake(store, { dataRoot: base, intakeId });
    const reconsidered = decideIntake(store, intakeId, 'test');
    assert.equal(store.getSkillIntake(intakeId)?.treeDigest === store.listSkillApprovals(intakeId)[0]?.treeDigest, false);
    assert.equal(reconsidered.status, 'blocked');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('medium awaits review with findings shown and is not auto-approved', async () => {
  const base = tmpDir('devweft-skill-medium-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'table-format', { executable: true });
    const intakeId = await landAndInspect(store, base, 'intake-medium', src);
    const decision = decideIntake(store, intakeId, 'test');
    assert.equal(decision.risk, 'medium');
    assert.equal(decision.status, 'review');
    assert.equal(store.listSkillApprovals(intakeId).length, 0);
    assert.ok(decision.findings.some((f) => f.code === 'executable'), 'findings are listed for review');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('human rejects a medium skill: no approval row, remains unapproved in quarantine', async () => {
  const base = tmpDir('devweft-skill-reject-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'table-format', { executable: true });
    const intakeId = await landAndInspect(store, base, 'intake-reject', src);
    decideIntake(store, intakeId, 'test');
    const result = rejectSkill(store, { intakeId, principal: human });
    assert.equal(result.status, 'review');
    assert.equal(store.listSkillApprovals(intakeId).length, 0);
    assert.equal(store.getSkillIntake(intakeId)?.status, 'review');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('human approves a medium skill at review with an approval row and skill.approved event', async () => {
  const base = tmpDir('devweft-skill-medapprove-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'table-format', { executable: true });
    const intakeId = await landAndInspect(store, base, 'intake-medapprove', src);
    decideIntake(store, intakeId, 'test');
    const result = approveSkill(store, { intakeId, principal: human });
    assert.equal(result.kind, 'review');
    assert.equal(result.status, 'approved');
    const approvals = store.listSkillApprovals(intakeId);
    assert.equal(approvals.length, 1);
    assert.equal(approvals[0]?.kind, 'review');
    assert.equal(eventsOfKind(store, 'skill.approved'), 1);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('low skill approved in one click records approver, digest and time', async () => {
  const base = tmpDir('devweft-skill-low-');
  const at = Date.parse('2026-12-10T12:00:00Z');
  const store = openStore(join(base, 'devweft.db'), { now: () => at });
  try {
    const src = makeSource(base, 'table-format');
    const intakeId = await landAndInspect(store, base, 'intake-low', src);
    const scanner = fakeScanner('extscan', '1.0', {
      scanner: 'extscan',
      scannerVersion: '1.0',
      completed: true,
      findings: [],
    });
    await runScanners(store, { dataRoot: base, intakeId, scanners: [scanner], actor: 'test' });
    const result = approveSkill(store, { intakeId, principal: human, at });
    assert.equal(result.kind, 'one-click');
    assert.equal(result.status, 'approved');
    const approvals = store.listSkillApprovals(intakeId);
    assert.equal(approvals.length, 1);
    assert.equal(approvals[0]?.approver, 'owner@local');
    assert.equal(approvals[0]?.treeDigest, store.getSkillIntake(intakeId)?.treeDigest);
    assert.equal(approvals[0]?.createdAt, at);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('low skill with unknown licence is not one-click approved and follows the review path', async () => {
  const base = tmpDir('devweft-skill-unknownlic-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'table-format', { withLicence: false });
    const intakeId = await landAndInspect(store, base, 'intake-unknownlic', src);
    // Built-in inspector records the medium unknown-licence finding, so the
    // final risk is medium — the one-click gate must refuse `kind: one-click`.
    const decision = decideIntake(store, intakeId, 'test');
    assert.equal(decision.risk, 'medium');
    const result = approveSkill(store, { intakeId, principal: human });
    assert.equal(result.kind, 'review');
    assert.equal(store.listSkillApprovals(intakeId)[0]?.kind, 'review');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('low skill with incomplete scan is not approved as clean on the low path', async () => {
  const base = tmpDir('devweft-skill-lowinc-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'table-format');
    const intakeId = await landAndInspect(store, base, 'intake-lowinc', src);
    const scanner = fakeScanner('extscan', '1.0', {
      scanner: 'extscan',
      scannerVersion: '1.0',
      completed: false,
      findings: [],
    });
    await runScanners(store, { dataRoot: base, intakeId, scanners: [scanner], actor: 'test' });
    assert.equal(store.getSkillIntake(intakeId)?.status, 'review');
    const result = approveSkill(store, { intakeId, principal: human });
    // A human MAY decide with the incomplete state shown — but via review,
    // never as a clean one-click approval.
    assert.equal(result.kind, 'review');
    assert.equal(store.listSkillApprovals(intakeId)[0]?.kind, 'review');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('remote principal cannot approve (unit-level local-only gate)', async () => {
  const base = tmpDir('devweft-skill-remote-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'table-format');
    const intakeId = await landAndInspect(store, base, 'intake-remote', src);
    const before = store.getSkillIntake(intakeId)?.status;
    assert.throws(() => approveSkill(store, { intakeId, principal: remote }), /may not/);
    assert.equal(store.listSkillApprovals(intakeId).length, 0);
    assert.equal(store.getSkillIntake(intakeId)?.status, before);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('remote principal cannot override (unit-level local-only gate)', async () => {
  const base = tmpDir('devweft-skill-remoteovr-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'evil-skill', { lifecycle: true });
    const intakeId = await landAndInspect(store, base, 'intake-remoteovr', src);
    decideIntake(store, intakeId, 'test');
    assert.throws(() => overrideSkill(store, { intakeId, principal: remote, reason: 'let it in' }), /may not/);
    assert.equal(store.listSkillApprovals(intakeId).length, 0);
    assert.equal(store.getSkillIntake(intakeId)?.status, 'blocked');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('agent or architect principal cannot approve or override', async () => {
  const base = tmpDir('devweft-skill-agent-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'table-format');
    const intakeId = await landAndInspect(store, base, 'intake-agent', src);
    assert.throws(() => approveSkill(store, { intakeId, principal: agentPrincipal }), /may not/);
    assert.throws(() => overrideSkill(store, { intakeId, principal: agentPrincipal, reason: 'x' }), /may not/);
    assert.throws(() => rejectSkill(store, { intakeId, principal: agentPrincipal }), /may not/);
    assert.equal(store.listSkillApprovals(intakeId).length, 0);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('clean result wording is "no findings by <scanners, versions> on <date>"', async () => {
  const base = tmpDir('devweft-skill-verdict-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'table-format');
    const intakeId = await landAndInspect(store, base, 'intake-verdict', src);
    const scanner = fakeScanner('extscan', '1.0', {
      scanner: 'extscan',
      scannerVersion: '1.0',
      completed: true,
      findings: [],
    });
    await runScanners(store, { dataRoot: base, intakeId, scanners: [scanner], actor: 'test' });
    const at = Date.parse('2026-12-10T12:00:00Z');
    const verdict = verdictFor(store, intakeId, at);
    assert.equal(verdict.label, 'no findings by builtin, extscan@1.0 on 2026-12-10');
    assert.deepEqual(verdict.incompleteScanners, []);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('incomplete scan is not shown as no findings for that scanner', async () => {
  const base = tmpDir('devweft-skill-verdictinc-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'table-format');
    const intakeId = await landAndInspect(store, base, 'intake-verdictinc', src);
    const scanner = fakeScanner('extscan', '1.0', {
      scanner: 'extscan',
      scannerVersion: '1.0',
      completed: false,
      findings: [],
    });
    await runScanners(store, { dataRoot: base, intakeId, scanners: [scanner], actor: 'test' });
    const verdict = verdictFor(store, intakeId, Date.parse('2026-12-10T12:00:00Z'));
    // The no-findings label is not shown for the incomplete scanner: it is
    // excluded from the "by …" list and named as incomplete instead.
    assert.equal(/no findings by[^;]*extscan/.test(verdict.label), false);
    assert.deepEqual(verdict.incompleteScanners, ['extscan']);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('the word safe is not used as a verdict in any branch', async () => {
  const base = tmpDir('devweft-skill-nosafe-');
  const store = openTestStore(base);
  try {
    const cleanSrc = makeSource(base, 'table-format');
    const cleanId = await landAndInspect(store, base, 'intake-nosafe-clean', cleanSrc);
    const scanner = fakeScanner('extscan', '1.0', {
      scanner: 'extscan',
      scannerVersion: '1.0',
      completed: true,
      findings: [],
    });
    await runScanners(store, { dataRoot: base, intakeId: cleanId, scanners: [scanner], actor: 'test' });
    const dirtySrc = makeSource(base, 'evil-skill', { lifecycle: true });
    const dirtyId = await landAndInspect(store, base, 'intake-nosafe-dirty', dirtySrc);
    const at = Date.parse('2026-12-10T12:00:00Z');
    for (const id of [cleanId, dirtyId]) {
      const label = verdictFor(store, id, at).label;
      assert.equal(/\bsafe\b/i.test(label), false, `verdict must not claim safety: ${label}`);
    }
  } finally {
    store.close();
    cleanup(base);
  }
});

test('approval is atomic: a failed status write leaves no approval row', async () => {
  const base = tmpDir('devweft-skill-atomic-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'table-format', { executable: true });
    const intakeId = await landAndInspect(store, base, 'intake-atomic', src);
    decideIntake(store, intakeId, 'test');
    const failing = Object.create(store) as Store;
    failing.updateSkillStatus = () => { throw new Error('disk full'); };
    assert.throws(() => approveSkill(failing, { intakeId, principal: human }), /disk full/);
    assert.equal(store.listSkillApprovals(intakeId).length, 0);
    assert.equal(store.getSkillIntake(intakeId)?.status, 'review');
  } finally {
    store.close();
    cleanup(base);
  }
});
