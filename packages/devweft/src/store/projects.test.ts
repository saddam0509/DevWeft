import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, LATEST_SCHEMA_VERSION } from './index.ts';
import type { Store } from './index.ts';

// M8-04 (ADR-017; DW-009): the projects registry table + accessors.
// Schema version is never pinned — tests read LATEST_SCHEMA_VERSION.

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-store-projects-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

test('fresh database reaches the latest schema version (scenario: Fresh database migrates to the latest version)', () => {
  const dir = tmpDir();
  try {
    const store: Store = openStore(join(dir, 'devweft.db'));
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('project row is added and read back (scenario: Project row is added and read back)', () => {
  const dir = tmpDir();
  try {
    const store: Store = openStore(join(dir, 'devweft.db'), { now: () => 4242 });
    const added = store.addProject({ id: 'alpha', repositoryPath: '/srv/alpha', targetBranch: 'main' });
    assert.equal(added.id, 'alpha');
    assert.equal(added.repositoryPath, '/srv/alpha');
    assert.equal(added.targetBranch, 'main');
    assert.equal(added.createdAt, 4242);

    const got = store.getProject('alpha');
    assert.deepEqual(got, added);
    assert.equal(store.getProject('nope'), null);

    store.addProject({ id: 'beta', repositoryPath: '/srv/beta', targetBranch: 'develop' });
    assert.deepEqual(store.listProjects().map((p) => p.id), ['alpha', 'beta'], 'listed in id order');
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('duplicate project id is refused (scenario: Duplicate project id is refused)', () => {
  const dir = tmpDir();
  try {
    const store: Store = openStore(join(dir, 'devweft.db'));
    store.addProject({ id: 'alpha', repositoryPath: '/srv/alpha', targetBranch: 'main' });
    assert.throws(
      () => store.addProject({ id: 'alpha', repositoryPath: '/srv/other', targetBranch: 'main' }),
      /already|duplicate/i,
    );
    assert.equal(store.getProject('alpha')?.repositoryPath, '/srv/alpha', 'stored row unchanged');
    assert.equal(store.listProjects().length, 1);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('blank or relative project registration is refused', () => {
  const dir = tmpDir();
  try {
    const store: Store = openStore(join(dir, 'devweft.db'));
    assert.throws(() => store.addProject({ id: '', repositoryPath: '/srv/x', targetBranch: 'main' }), /id/);
    assert.throws(() => store.addProject({ id: 'x', repositoryPath: '', targetBranch: 'main' }), /repositoryPath/);
    assert.throws(() => store.addProject({ id: 'x', repositoryPath: 'relative/path', targetBranch: 'main' }), /absolute/);
    assert.throws(() => store.addProject({ id: 'x', repositoryPath: '/srv/x', targetBranch: '' }), /targetBranch/);
    assert.deepEqual(store.listProjects(), [], 'nothing stored');
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('removed project is gone after reopen (scenario: Removed project is gone)', () => {
  const dir = tmpDir();
  try {
    const file = join(dir, 'devweft.db');
    const store: Store = openStore(file);
    store.addProject({ id: 'alpha', repositoryPath: '/srv/alpha', targetBranch: 'main' });
    assert.equal(store.removeProject('alpha'), true);
    assert.equal(store.removeProject('alpha'), false, 'second removal reports false');
    store.close();

    const reopened: Store = openStore(file);
    assert.equal(reopened.getProject('alpha'), null);
    assert.deepEqual(reopened.listProjects(), []);
    reopened.close();
  } finally {
    cleanup(dir);
  }
});

test('auto-integrate defaults off, persists and goes with the project', () => {
  const dir = tmpDir();
  const file = join(dir, 'devweft.db');
  try {
    let store = openStore(file);
    store.addProject({ id: 'a', repositoryPath: dir, targetBranch: 'main', autoIntegrate: true });
    store.addProject({ id: 'b', repositoryPath: dir, targetBranch: 'main' });
    store.close();
    store = openStore(file);
    assert.equal(store.getAutoIntegrate('a'), true);
    assert.equal(store.getAutoIntegrate('b'), false);
    store.removeProject('a');
    store.addProject({ id: 'a', repositoryPath: dir, targetBranch: 'main' });
    assert.equal(store.getAutoIntegrate('a'), false);
    store.close();
  } finally { cleanup(dir); }
});
