// Controller spec-link cases (R-U03b task-openspec-sync, task 3.1;
// DW-003/DW-004; ADR-036): unlinked creates record the standalone
// warning, completion ticks the linked tasks.md line on the integration
// branch, archived-linked tasks refuse to advance (with durable audit),
// and hand ticks route through `syncSpecs` into the store (accepted as
// owner-confirmed, or surfaced as a sync conflict — never reverted).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { harness, completeTaskInput } from './harness.ts';
import { IllegalTransitionError } from './index.ts';

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' }).trim();
}

/** A temp git project root seeded on `main`, registered as project `p1`. */
function linkedHarness(): { h: ReturnType<typeof harness>; root: string; cleanup: () => void } {
  const root = mkdtempSync(join(tmpdir(), 'dw-spec-link-'));
  git(root, 'init', '-q', '-b', 'main');
  writeFileSync(join(root, 'README.md'), 'hi\n');
  git(root, 'add', '.');
  git(root, 'commit', '-q', '-m', 'init', '--author=Test <test@localhost>');
  const h = harness({ projects: [{ id: 'p1', trainingConsent: true }] });
  h.store.addProject({ id: 'p1', repositoryPath: root, targetBranch: 'main' });
  return {
    h,
    root,
    cleanup: () => {
      h.cleanup();
      rmSync(root, { recursive: true, force: true });
    },
  };
}

function integrationTasks(root: string, changeName: string): string {
  const ref = git(root, 'rev-parse', '--verify', 'refs/heads/ai/integration');
  return git(root, 'cat-file', '-p', `${ref}:openspec/changes/${changeName}/tasks.md`);
}

function eventsOf(h: ReturnType<typeof harness>, kind: string, taskId?: string) {
  return h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === kind && (taskId === undefined || e.taskId === taskId));
}

test('unlinked create persists null link and records the standalone warning event (R-U03b)', () => {
  const { h, cleanup } = linkedHarness();
  try {
    const row = h.controller.createTask(completeTaskInput('t-plain'));
    assert.equal(row.changeName, null);
    assert.equal(row.specItemId, null);
    // No link write happened: no change folder on disk, no spec-linked event.
    assert.equal(existsSync(join(h.store.getProject('p1')!.repositoryPath!, 'openspec')), false);
    assert.equal(eventsOf(h, 'spec-linked').length, 0);
    assert.equal(eventsOf(h, 'spec-link-failed').length, 0);

    // The one-time migration then links the standalone row onto the
    // generated `legacy-tasks` change.
    const result = h.controller.linkStandaloneTasks('p1', '');
    assert.deepEqual(result, { linked: ['t-plain'], legacy: [] });
    const migrated = h.store.getTask('t-plain');
    assert.equal(migrated?.changeName, 'legacy-tasks');
    assert.ok(migrated?.specItemId);
    assert.match(integrationTasks(h.store.getProject('p1')!.repositoryPath!, 'legacy-tasks'), /- \[ \] M1 t-plain/);
  } finally {
    cleanup();
  }
});

test('completion ticks the linked tasks.md line on ai/integration (R-U03b)', () => {
  const { h, root, cleanup } = linkedHarness();
  try {
    const row = h.controller.createTask(completeTaskInput('t-1', { changeName: 'alpha', title: 'First link' }));
    assert.equal(row.changeName, 'alpha');
    assert.ok(row.specItemId, 'specItemId allocated on append');
    assert.match(integrationTasks(root, 'alpha'), new RegExp(`- \\[ \\] ${row.specItemId!.replace('.', '\\.')} First link`));

    // Walk the task to reviewed, then integrate (legacy bare transition,
    // no integration seam wired): the line must tick on
    // ai/integration without touching the working tree.
    h.controller.transition('t-1', 'ready', { actor: 'test' });
    h.controller.transition('t-1', 'leased', { actor: 'test' });
    h.controller.transition('t-1', 'running', { actor: 'test' });
    h.controller.transition('t-1', 'awaiting-review', { actor: 'test' });
    h.controller.transition('t-1', 'reviewed', { actor: 'test' });
    const { task } = h.controller.integrate('t-1', 'test');
    assert.equal(task.status, 'integrated');
    assert.match(integrationTasks(root, 'alpha'), new RegExp(`- \\[x\\] ${row.specItemId!.replace('.', '\\.')} First link`));
    assert.equal(eventsOf(h, 'spec-synced', 't-1').length >= 1, true);
    // Working tree untouched: the change file does not exist on disk.
    assert.equal(existsSync(join(root, 'openspec', 'changes', 'alpha')), false);
  } finally {
    cleanup();
  }
});

test('archived-linked task refuses to advance, with a durable audit event (R-U03b)', () => {
  const { h, root, cleanup } = linkedHarness();
  try {
    // Seed an archived change by hand (folder under archive/).
    const archivedDir = join(root, 'openspec', 'changes', 'archive', '2026-12-15-old-change');
    mkdirSync(archivedDir, { recursive: true });
    writeFileSync(join(archivedDir, 'proposal.md'), '# Proposal — old-change\n');
    writeFileSync(join(archivedDir, 'tasks.md'), '# Tasks\n\n- [ ] 1.1 seed line\n');
    git(root, 'add', '.');
    git(root, 'commit', '-q', '-m', 'seed archived change', '--author=Test <test@localhost>');

    // Create a linked row pointing at the archived change: the specsync
    // append refuses BEFORE the row exists (R-U03b review #4) — no row,
    // no spec-link-failed event (there is no task to attach it to).
    assert.throws(
      () => h.controller.createTask(completeTaskInput('t-arch', { changeName: 'old-change' })),
      /archived/,
    );
    assert.equal(h.store.getTask('t-arch'), null, 'a refused linked create leaves no row');
    assert.equal(eventsOf(h, 'spec-link-failed', 't-arch').length, 0);

    // A row linked to an archived change by other means (direct store
    // write here) still refuses to advance, with a durable audit event.
    h.store.insertTask({ id: 't-arch', projectId: 'p1', status: 'draft', changeName: 'old-change', specItemId: '1.1' });
    assert.throws(() => h.controller.transition('t-arch', 'ready', { actor: 'test' }), IllegalTransitionError);
    assert.equal(h.store.getTask('t-arch')?.status, 'draft');
    const refused = eventsOf(h, 'transition-refused', 't-arch');
    assert.equal(refused.length >= 1, true);
    assert.match(JSON.stringify(refused[refused.length - 1]?.payload), /archived-change/);
  } finally {
    cleanup();
  }
});

test('syncSpecs accepts a hand tick as owner-confirmed completion and records it (R-U03b)', () => {
  const { h, root, cleanup } = linkedHarness();
  try {
    // Create + run the task to reviewed: only a `reviewed` hand tick is
    // accepted (R-U03b review #1) — through integrate(), not a forced
    // edge walk.
    const row = h.controller.createTask(completeTaskInput('t-1', { changeName: 'alpha', title: 'Hand tick me' }));
    h.controller.transition('t-1', 'ready', { actor: 'test' });
    h.controller.transition('t-1', 'leased', { actor: 'test' });
    h.controller.transition('t-1', 'running', { actor: 'test' });
    h.controller.transition('t-1', 'awaiting-review', { actor: 'test' });
    h.controller.transition('t-1', 'reviewed', { actor: 'test' });

    // Sync reads the committed baseline on `ai/integration`, so the
    // owner's hand tick lands there first — simulate exactly that with
    // plumbing + update-ref (the same objects specsync would write).
    const headRef = git(root, 'rev-parse', 'refs/heads/ai/integration');
    const tasksRel = 'openspec/changes/alpha/tasks.md';
    const current = git(root, 'cat-file', '-p', `${headRef}:${tasksRel}`);
    const handTicked = current.replace(`- [ ] ${row.specItemId}`, `- [x] ${row.specItemId}`);
    assert.notEqual(handTicked, current, 'hand tick applied to committed text');
    const tmpIndex = join(root, '.git', 'dw-test-index');
    const env = { ...process.env, GIT_INDEX_FILE: tmpIndex };
    const gitEnv = (...args: string[]) =>
      execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', env }).trim();
    gitEnv('read-tree', headRef);
    const tmpFile = join(root, '.git', 'dw-test-tasks.md');
    writeFileSync(tmpFile, handTicked, 'utf8');
    const blobSha = execFileSync('git', ['-C', root, 'hash-object', '-w', tmpFile], { encoding: 'utf8' }).trim();
    gitEnv('update-index', '--cacheinfo', `100644,${blobSha},${tasksRel}`);
    const tree = gitEnv('write-tree');
    const newCommit = gitEnv('commit-tree', tree, '-p', headRef, '-m', 'hand tick');
    git(root, 'update-ref', 'refs/heads/ai/integration', newCommit, headRef);

    const result = h.controller.syncSpecs('p1', 'alpha', 'owner');
    // Acceptance now ticks the committed line inside the same sync, so
    // the sync lands a real commit rather than a bare noop.
    assert.equal(result.status, 'committed', result.message);
    assert.deepEqual(result.conflicts, []);
    assert.equal(h.store.getTask('t-1')?.status, 'integrated');
    // Owner-confirmed completion is audited (task-complete via hand tick).
    const completes = eventsOf(h, 'task-complete', 't-1');
    assert.equal(completes.length, 1);
    assert.match(JSON.stringify(completes[0]?.payload), /hand-tick/);
  } finally {
    cleanup();
  }
});

test('hand tick on a running task is refused: status unchanged, conflict surfaced (R-U03b review #1)', () => {
  const { h, root, cleanup } = linkedHarness();
  try {
    const row = h.controller.createTask(completeTaskInput('t-run', { changeName: 'alpha', title: 'Still running' }));
    h.controller.transition('t-run', 'ready', { actor: 'test' });
    h.controller.transition('t-run', 'leased', { actor: 'test' });
    h.controller.transition('t-run', 'running', { actor: 'test' });

    // Owner hand-ticks the committed line while the task is running.
    const headRef = git(root, 'rev-parse', 'refs/heads/ai/integration');
    const tasksRel = 'openspec/changes/alpha/tasks.md';
    const current = git(root, 'cat-file', '-p', `${headRef}:${tasksRel}`);
    const handTicked = current.replace(`- [ ] ${row.specItemId}`, `- [x] ${row.specItemId}`);
    assert.notEqual(handTicked, current);
    const tmpIndex = join(root, '.git', 'dw-test-index-run');
    const env = { ...process.env, GIT_INDEX_FILE: tmpIndex };
    const gitEnv = (...args: string[]) =>
      execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', env }).trim();
    gitEnv('read-tree', headRef);
    const tmpFile = join(root, '.git', 'dw-test-tasks-run.md');
    writeFileSync(tmpFile, handTicked, 'utf8');
    const blobSha = execFileSync('git', ['-C', root, 'hash-object', '-w', tmpFile], { encoding: 'utf8' }).trim();
    gitEnv('update-index', '--cacheinfo', `100644,${blobSha},${tasksRel}`);
    const tree = gitEnv('write-tree');
    const newCommit = gitEnv('commit-tree', tree, '-p', headRef, '-m', 'hand tick');
    git(root, 'update-ref', 'refs/heads/ai/integration', newCommit, headRef);

    const result = h.controller.syncSpecs('p1', 'alpha', 'owner');
    assert.equal(result.conflicts.length, 1);
    assert.match(result.conflicts[0]?.reason ?? '', /running/);
    assert.equal(h.store.getTask('t-run')?.status, 'running', 'hand tick must not complete a running task');
    // The owner's ticked line on the integration branch is never reverted.
    assert.match(integrationTasks(root, 'alpha'), new RegExp(`- \\[x\\] ${row.specItemId!.replace('.', '\\.')} Still running`));
  } finally {
    cleanup();
  }
});

test('linked create with no registered project root is refused and leaves no row (R-U03b review #4)', () => {
  const { h, cleanup } = linkedHarness();
  try {
    // A project with no repository path anywhere links nowhere:
    // `p-no-root` is never registered with the store or the handler.
    assert.throws(
      () => h.controller.createTask(completeTaskInput('t-noroot', { projectId: 'p-no-root', changeName: 'alpha' })),
      /no repository path registered/,
    );
    assert.equal(h.store.getTask('t-noroot'), null, 'no row left behind');
  } finally {
    cleanup();
  }
});

test('plain completion tick under lock contention is deferred-audited, never silent (R-U03b re-review #2)', () => {
  const { h, root, cleanup } = linkedHarness();
  try {
    const row = h.controller.createTask(completeTaskInput('t-lock', { changeName: 'alpha', title: 'Contention victim' }));
    h.controller.transition('t-lock', 'ready', { actor: 'test' });
    h.controller.transition('t-lock', 'leased', { actor: 'test' });
    h.controller.transition('t-lock', 'running', { actor: 'test' });
    h.controller.transition('t-lock', 'awaiting-review', { actor: 'test' });
    h.controller.transition('t-lock', 'reviewed', { actor: 'test' });

    // A live holder owns the specsync lock: the post-completion tick
    // refuses with contention. Outside a hand-tick sync this must be
    // audited as deferred — the tick cannot vanish silently.
    mkdirSync(join(root, '.devweft'), { recursive: true });
    writeFileSync(join(root, '.devweft', 'specsync.lock'), `${process.pid}\n${Date.now()}\n`);
    const { task } = h.controller.integrate('t-lock', 'test');
    assert.equal(task.status, 'integrated', 'completion itself still lands');
    rmSync(join(root, '.devweft', 'specsync.lock'));

    const deferred = eventsOf(h, 'spec-tick-deferred', 't-lock');
    assert.equal(deferred.length, 1);
    assert.match(JSON.stringify(deferred[0]?.payload), /lock contention/);
    assert.equal(eventsOf(h, 'spec-sync-conflict', 't-lock').length, 0);
    void row;
  } finally {
    cleanup();
  }
});

test('linked create whose row insert fails records a spec-link-orphan audit (R-U03b re-review #4)', () => {
  const { h, root, cleanup } = linkedHarness();
  try {
    // Pre-seed a row with the target id so insertTask fails AFTER the
    // specsync line committed: the line is an orphan, audited as such.
    h.store.insertTask({ id: 't-orphan', projectId: 'p1', status: 'draft' });
    assert.throws(
      () => h.controller.createTask(completeTaskInput('t-orphan', { changeName: 'alpha', title: 'Orphan line' })),
      /already exists|UNIQUE|duplicate/i,
    );
    const orphans = eventsOf(h, 'spec-link-orphan', 't-orphan');
    assert.equal(orphans.length, 1);
    assert.match(JSON.stringify(orphans[0]?.payload), /alpha/);
    // The orphan line is visible on the integration branch.
    assert.match(integrationTasks(root, 'alpha'), /Orphan line/);
    // And no spec-linked event pretends the row took the line.
    assert.equal(eventsOf(h, 'spec-linked', 't-orphan').length, 0);
  } finally {
    cleanup();
  }
});

test('createTask refuses a specItemId outside the dotted-decimal grammar (R-U03b review #5)', () => {
  const { h, cleanup } = linkedHarness();
  try {
    assert.throws(
      () => h.controller.createTask(completeTaskInput('t-bad-id', { changeName: 'alpha', specItemId: '1.2\n- [x] 9.9 smuggled' })),
      /specItemId/,
    );
    assert.equal(h.store.getTask('t-bad-id'), null);
  } finally {
    cleanup();
  }
});

test('retry and request-changes follow-ups keep the OpenSpec link of the task they replace', () => {
  const { h, root, cleanup } = linkedHarness();
  try {
    const row = h.controller.createTask(completeTaskInput('t-1', { changeName: 'alpha', title: 'Linked' }));
    h.controller.transition('t-1', 'ready', { actor: 'test' });
    h.controller.transition('t-1', 'leased', { actor: 'test' });
    h.controller.transition('t-1', 'running', { actor: 'test' });
    h.controller.transition('t-1', 'awaiting-review', { actor: 'test' });
    const { followUp } = h.controller.requestChanges('t-1', 'test', 'tighten the tests');
    assert.equal(followUp.changeName, 'alpha');
    assert.equal(followUp.specItemId, row.specItemId);
    // The follow-up must not append a second tasks.md line for the same work.
    const lines = integrationTasks(root, 'alpha').split('\n').filter((l) => l.includes('Linked'));
    assert.equal(lines.length, 1, `one tasks.md line, got:\n${lines.join('\n')}`);
  } finally {
    cleanup();
  }
});
