import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import { inspectIntake, landSkill } from './index.ts';
import type { Store } from '../store/index.ts';

function tmpDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

function makeSource(base: string, name: string): string {
  const dir = join(base, name);
  mkdirSync(join(dir, 'references'), { recursive: true });
  writeFileSync(join(dir, 'SKILL.md'), `---\nname: ${name}\ndescription: Formats tables.\n---\nBody\n`);
  writeFileSync(join(dir, 'references', 'a.md'), 'ref\n');
  writeFileSync(join(dir, 'LICENSE'), 'MIT License\n');
  return dir;
}

function openTestStore(base: string): Store {
  return openStore(join(base, 'devweft.db'), { now: () => 4242 });
}

test('new skill lands in quarantine only (scenario: New skill lands in quarantine)', () => {
  const base = tmpDir('devweft-skill-land-');
  try {
    const dataRoot = join(base, 'data');
    const source = makeSource(base, 'table-format');
    const store = openTestStore(base);
    const landed = landSkill(store, {
      dataRoot,
      sourceDir: source,
      intakeId: 'intake-1',
      origin: 'local-folder',
      actor: 'tester',
    });
    assert.equal(landed.intakeId, 'intake-1');
    assert.equal(landed.quarantinePath, join(dataRoot, 'quarantine', 'intake-1'));
    // The tree exists only under quarantine.
    assert.equal(readFileSync(join(landed.quarantinePath, 'SKILL.md'), 'utf8'), readFileSync(join(source, 'SKILL.md'), 'utf8'));
    assert.deepEqual(readdirSync(join(dataRoot, 'quarantine')), ['intake-1']);
    assert.equal(store.getSkillIntake('intake-1')?.status, 'quarantined');
    assert.equal(store.getSkillIntake('intake-1')?.sourceName, 'table-format');
    // The skill.quarantined event is written.
    const events = store.listEvents().filter((e) => e.kind === 'skill.quarantined');
    assert.equal(events.length, 1);
    // No copy exists in any agent skill path: <data>/skills does not exist at all.
    assert.equal(existsSync(join(dataRoot, 'skills')), false);
    store.close();
  } finally {
    cleanup(base);
  }
});

test('landed skill is not synchronised after inspection (scenario: Quarantined skill is not synchronised)', () => {
  const base = tmpDir('devweft-skill-nosync-');
  try {
    const dataRoot = join(base, 'data');
    const source = makeSource(base, 'table-format');
    const store = openTestStore(base);
    const landed = landSkill(store, { dataRoot, sourceDir: source, intakeId: 'intake-2', actor: 'tester' });
    const inspected = inspectIntake(store, { dataRoot, intakeId: 'intake-2' });
    assert.equal(inspected.licence, 'MIT');
    assert.equal(inspected.provisionalRisk, 'low');
    assert.equal(store.listSkillFindings('intake-2').length, 0);
    // Still nothing under <data>/skills/ and no task checkout receives a copy.
    assert.equal(existsSync(join(dataRoot, 'skills')), false);
    assert.equal(existsSync(join(landed.quarantinePath, 'SKILL.md')), true);
    store.close();
  } finally {
    cleanup(base);
  }
});

test('landSkill copies symlinks as symlinks without following them', () => {
  const base = tmpDir('devweft-skill-link-');
  try {
    const dataRoot = join(base, 'data');
    const source = makeSource(base, 'linky');
    symlinkSync('references/a.md', join(source, 'cur'));
    const store = openTestStore(base);
    const landed = landSkill(store, { dataRoot, sourceDir: source, intakeId: 'intake-3', actor: 'tester' });
    assert.equal(lstatSync(join(landed.quarantinePath, 'cur')).isSymbolicLink(), true);
    assert.equal(readlinkSync(join(landed.quarantinePath, 'cur')), 'references/a.md');
    // Inspection sees the internal symlink as medium, never following it outside.
    const inspected = inspectIntake(store, { dataRoot, intakeId: 'intake-3' });
    assert.ok(inspected.findings.some((f) => f.code === 'symlink' && f.severity === 'medium'));
    store.close();
  } finally {
    cleanup(base);
  }
});
