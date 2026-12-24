// specsync (R-U03b task-openspec-sync): list/count/archived, stub
// creation, append/duplicate-safety, the fourteen-status checkbox
// mapping, hand-tick acceptance/refusal, dirty-tree refusal,
// merge-conflict refusal, and integration-branch commits on a temp
// project tree with real git.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  allocateSpecItemId,
  commitSpecFiles,
  appendTaskLine,
  appendTaskLineAndCommit,
  countUntrackedFiles,
  ensureStubChange,
  listChanges,
  syncAll,
  syncChange,
  ticksForStatus,
  validateChangeName,
  SpecsyncError,
} from './index.ts';

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' }).trim();
}

function project(): { dir: string; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), 'dw-specsync-'));
  git(dir, 'init', '-q', '-b', 'main');
  writeFileSync(join(dir, 'README.md'), 'hi\n');
  git(dir, 'add', '.');
  git(dir, 'commit', '-q', '-m', 'init', '--author=Test <test@localhost>');
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

function writeChange(root: string, name: string, tasksBody: string, archived = false): string {
  const base = archived
    ? join(root, 'openspec', 'changes', 'archive', `2026-12-15-${name}`)
    : join(root, 'openspec', 'changes', name);
  mkdirSync(base, { recursive: true });
  writeFileSync(join(base, 'tasks.md'), tasksBody, 'utf8');
  writeFileSync(join(base, 'proposal.md'), `# Proposal — ${name}\n`, 'utf8');
  return base;
}

test('validateChangeName enforces ^[a-z0-9][a-z0-9-]*$ (no .., no slash)', () => {
  for (const bad of ['../escape', 'a/b', 'Upper', '', '-lead', 'a..b', 'a\\b', 'has space']) {
    assert.throws(() => validateChangeName(bad), SpecsyncError, JSON.stringify(bad));
  }
  for (const good of ['task-openspec-sync', 'legacy-tasks', 'a', 'abc-123']) {
    assert.doesNotThrow(() => validateChangeName(good));
  }
});

test('ticksForStatus ticks only integrated and approved-merge (mapping table)', () => {
  assert.equal(ticksForStatus('integrated'), true);
  assert.equal(ticksForStatus('approved-merge'), true);
  for (const s of [
    'draft', 'ready', 'leased', 'running', 'checkpointed', 'blocked',
    'retryable', 'awaiting-review', 'reviewed', 'rejected', 'failed', 'cancelled',
  ]) {
    assert.equal(ticksForStatus(s), false, s);
  }
});

test('listChanges reports counts and the archived flag (scenario: Change list reads metadata from the project tree)', () => {
  const p = project();
  try {
    writeChange(p.dir, 'alpha', '# Tasks\n\n- [x] 1.1 done\n- [ ] 1.2 open\n- [ ] 1.3 open\n');
    writeChange(p.dir, 'beta', '# Tasks\n\n- [ ] 1.1 open\n', true);
    const listed = listChanges(p.dir);
    assert.deepEqual(listed, [
      { name: 'alpha', archived: false, ticked: 1, total: 3 },
      { name: 'beta', archived: true, ticked: 0, total: 1 },
    ]);
  } finally {
    p.cleanup();
  }
});

test('listChanges skips symlinked change folders escaping the root', () => {
  const p = project();
  const outside = project();
  try {
    mkdirSync(join(p.dir, 'openspec', 'changes'), { recursive: true });
    symlinkSync(outside.dir, join(p.dir, 'openspec', 'changes', 'escape'), 'dir');
    writeChange(p.dir, 'safe', '- [ ] 1.1 x\n');
    const listed = listChanges(p.dir);
    assert.deepEqual(listed.map((c) => c.name), ['safe']);
  } finally {
    p.cleanup();
    outside.cleanup();
  }
});

test('ensureStubChange creates proposal stub + tasks.md, no design.md (scenario: Manual create creates a missing change)', () => {
  const p = project();
  try {
    const dir = ensureStubChange(p.dir, 'new-thing', 'T-9', 'Do the thing');
    assert.equal(existsSync(join(dir, 'proposal.md')), true);
    assert.equal(existsSync(join(dir, 'tasks.md')), true);
    assert.equal(existsSync(join(dir, 'design.md')), false);
    const proposal = readFileSync(join(dir, 'proposal.md'), 'utf8');
    assert.match(proposal, /Created by DevWeft for task T-9: Do the thing\. Fill in Why and What\./);
    // Idempotent: a second call returns the same folder unchanged.
    assert.equal(ensureStubChange(p.dir, 'new-thing', 'T-10', 'Other'), dir);
  } finally {
    p.cleanup();
  }
});

test('appendTaskLine appends to an existing change and allocates an id (scenario: Manual create appends to an existing change)', () => {
  const p = project();
  try {
    const base = writeChange(p.dir, 'alpha', '# Tasks\n\n- [ ] 1.1 first\n');
    git(p.dir, 'add', '.');
    git(p.dir, 'commit', '-q', '-m', 'seed', '--author=Test <test@localhost>');
    const result = appendTaskLine(p.dir, {
      changeName: 'alpha', title: 'Second task', objective: 'o', taskId: 'T-2',
    });
    assert.equal(result.appended, true);
    assert.equal(result.specItemId, '1.2');
    const text = readFileSync(join(base, 'tasks.md'), 'utf8');
    assert.match(text, /- \[ \] 1\.2 Second task/);
  } finally {
    p.cleanup();
  }
});

test('appendTaskLine reuses an existing specItemId without duplicating (scenario: Re-creating with an existing specItemId appends nothing)', () => {
  const p = project();
  try {
    const base = writeChange(p.dir, 'alpha', '# Tasks\n\n- [ ] 1.1 first\n');
    const result = appendTaskLine(p.dir, {
      changeName: 'alpha', specItemId: '1.1', title: 'Again', objective: 'o', taskId: 'T-2',
    });
    assert.equal(result.appended, false);
    assert.equal(result.specItemId, '1.1');
    const text = readFileSync(join(base, 'tasks.md'), 'utf8');
    assert.equal(text.match(/1\.1/g)?.length, 1);
  } finally {
    p.cleanup();
  }
});

test('appendTaskLine creates the change first when the folder is absent', () => {
  const p = project();
  try {
    const result = appendTaskLine(p.dir, {
      changeName: 'fresh-change', title: 'First', objective: 'Build it', taskId: 'T-1',
    });
    assert.equal(result.appended, true);
    const tasksPath = join(p.dir, 'openspec', 'changes', 'fresh-change', 'tasks.md');
    const text = readFileSync(tasksPath, 'utf8');
    assert.match(text, new RegExp(`- \\[ \\] ${result.specItemId} First`));
    assert.equal(existsSync(join(p.dir, 'openspec', 'changes', 'fresh-change', 'proposal.md')), true);
  } finally {
    p.cleanup();
  }
});

test('appendTaskLine refuses an invalid changeName with nothing written (scenario: Invalid changeName is refused)', () => {
  const p = project();
  try {
    assert.throws(() => appendTaskLine(p.dir, {
      changeName: '../escape', title: 'x', objective: 'o', taskId: 'T-1',
    }), SpecsyncError);
    assert.equal(existsSync(join(p.dir, 'openspec', 'changes', 'escape')), false);
  } finally {
    p.cleanup();
  }
});

test('allocateSpecItemId uses the last numbered section, else Manual tasks M<N>', () => {
  assert.equal(allocateSpecItemId('- [ ] 1.1 a\n- [ ] 1.2 b\n'), '1.3');
  assert.equal(allocateSpecItemId('- [ ] 2.9 a\n'), '2.10');
  assert.equal(allocateSpecItemId('- [ ] M1 a\n- [ ] M2 b\n'), 'M3');
  assert.equal(allocateSpecItemId(''), 'M1');
});

test('syncChange ticks integrated/approved-merge only and annotates failed (mapping over statuses)', () => {
  const p = project();
  try {
    const base = writeChange(p.dir, 'alpha', [
      '# Tasks',
      '',
      '- [ ] 1.1 reviewed task',
      '- [ ] 1.2 integrated task',
      '- [ ] 1.3 approved task',
      '- [ ] 1.4 failed task',
      '- [ ] 1.5 running task',
      '',
    ].join('\n'));
    git(p.dir, 'add', '.');
    git(p.dir, 'commit', '-q', '-m', 'seed', '--author=Test <test@localhost>');
    const result = syncChange(p.dir, 'alpha', [
      { taskId: 'T-1', changeName: 'alpha', specItemId: '1.1', status: 'reviewed' },
      { taskId: 'T-2', changeName: 'alpha', specItemId: '1.2', status: 'integrated' },
      { taskId: 'T-3', changeName: 'alpha', specItemId: '1.3', status: 'approved-merge' },
      { taskId: 'T-4', changeName: 'alpha', specItemId: '1.4', status: 'failed' },
      { taskId: 'T-5', changeName: 'alpha', specItemId: '1.5', status: 'running' },
    ]);
    assert.equal(result.status, 'committed', result.message);
    // The commit landed on ai/integration, not as a working-tree edit.
    const branchTip = git(p.dir, 'rev-parse', 'ai/integration');
    const committedText = git(p.dir, 'show', `${branchTip}:openspec/changes/alpha/tasks.md`);
    assert.match(committedText, /- \[ \] 1\.1 reviewed task/);
    assert.match(committedText, /- \[x\] 1\.2 integrated task/);
    assert.match(committedText, /- \[x\] 1\.3 approved task/);
    assert.match(committedText, /- \[ \] 1\.4 failed task <!-- failed: T-4 -->/);
    assert.match(committedText, /- \[ \] 1\.5 running task/);
    // Counts reported after reconciliation.
    const summary = result.changes.find((c) => c.name === 'alpha');
    assert.equal(summary?.ticked, 2);
    assert.equal(summary?.total, 5);
    void base;
  } finally {
    p.cleanup();
  }
});

test('syncChange surfaces a hand tick as a conflict when the store cannot accept it (scenario: Store cannot accept a hand tick)', () => {
  const p = project();
  try {
    writeChange(p.dir, 'alpha', '# Tasks\n\n- [x] 1.1 running task\n');
    git(p.dir, 'add', '.');
    git(p.dir, 'commit', '-q', '-m', 'seed', '--author=Test <test@localhost>');
    const result = syncChange(p.dir, 'alpha', [
      { taskId: 'T-1', changeName: 'alpha', specItemId: '1.1', status: 'running' },
    ]);
    assert.equal(result.status, 'noop');
    assert.equal(result.conflicts.length, 1);
    assert.equal(result.conflicts[0]?.taskId, 'T-1');
    // The owner's line is never unticked silently.
    const text = readFileSync(join(p.dir, 'openspec', 'changes', 'alpha', 'tasks.md'), 'utf8');
    assert.match(text, /- \[x\] 1\.1 running task/);
  } finally {
    p.cleanup();
  }
});

test('syncChange keeps a hand tick the owner acceptor accepts (scenario: Hand tick becomes owner-confirmed completion)', () => {
  const p = project();
  try {
    writeChange(p.dir, 'alpha', '# Tasks\n\n- [x] 1.1 done by hand\n');
    git(p.dir, 'add', '.');
    git(p.dir, 'commit', '-q', '-m', 'seed', '--author=Test <test@localhost>');
    const result = syncChange(p.dir, 'alpha', [
      { taskId: 'T-1', changeName: 'alpha', specItemId: '1.1', status: 'integrated' },
    ], { onHandTick: () => true });
    assert.equal(result.conflicts.length, 0);
    const text = readFileSync(join(p.dir, 'openspec', 'changes', 'alpha', 'tasks.md'), 'utf8');
    assert.match(text, /- \[x\] 1\.1 done by hand/);
  } finally {
    p.cleanup();
  }
});

test('syncChange refuses a dirty tree (scenario: Dirty tree is refused)', () => {
  const p = project();
  try {
    writeChange(p.dir, 'alpha', '# Tasks\n\n- [ ] 1.1 task\n');
    git(p.dir, 'add', '.');
    git(p.dir, 'commit', '-q', '-m', 'seed', '--author=Test <test@localhost>');
    // Unrelated dirty file.
    writeFileSync(join(p.dir, 'scratch.txt'), 'dirty\n');
    const result = syncChange(p.dir, 'alpha', [
      { taskId: 'T-1', changeName: 'alpha', specItemId: '1.1', status: 'integrated' },
    ]);
    assert.equal(result.status, 'refused');
    assert.match(result.message ?? '', /dirty/);
    // No commit was made on the integration branch.
    assert.throws(() => git(p.dir, 'rev-parse', '--verify', 'ai/integration'));
  } finally {
    p.cleanup();
  }
});

test('syncChange refuses when tasks.md has a git merge conflict (scenario: Git conflict never changes a status)', () => {
  const p = project();
  try {
    const base = writeChange(p.dir, 'alpha', '# Tasks\n\n- [ ] 1.1 task\n');
    git(p.dir, 'add', '.');
    git(p.dir, 'commit', '-q', '-m', 'seed', '--author=Test <test@localhost>');
    // Create a genuine mid-merge state: divergent edits to tasks.md on
    // two branches, merged with a conflict.
    git(p.dir, 'checkout', '-q', '-b', 'side');
    writeFileSync(base + '/tasks.md', '# Tasks\n\n- [ ] 1.1 side edit\n');
    git(p.dir, 'add', '.');
    git(p.dir, 'commit', '-q', '-m', 'side', '--author=Test <test@localhost>');
    git(p.dir, 'checkout', '-q', 'main');
    writeFileSync(base + '/tasks.md', '# Tasks\n\n- [ ] 1.1 main edit\n');
    git(p.dir, 'add', '.');
    git(p.dir, 'commit', '-q', '-m', 'main edit', '--author=Test <test@localhost>');
    execFileSync('git', ['-C', p.dir, 'merge', 'side', '--no-edit'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch {
    // The merge conflicted (expected): the tree is now mid-merge with
    // unmerged index entries for tasks.md.
  }
  try {
    const result = syncChange(p.dir, 'alpha', [
      { taskId: 'T-1', changeName: 'alpha', specItemId: '1.1', status: 'integrated' },
    ]);
    assert.equal(result.status, 'refused');
    assert.match(result.message ?? '', /merge conflict/);
    assert.throws(() => git(p.dir, 'rev-parse', '--verify', 'ai/integration'));
  } finally {
    p.cleanup();
  }
});

test('concurrent writes serialise under the lock (scenario: Concurrent writes are serialised)', () => {
  const p = project();
  try {
    writeChange(p.dir, 'alpha', '# Tasks\n\n- [ ] 1.1 task\n');
    git(p.dir, 'add', '.');
    git(p.dir, 'commit', '-q', '-m', 'seed', '--author=Test <test@localhost>');
    // Hold the lock ourselves, then a sync must report contention.
    mkdirSync(join(p.dir, '.devweft'), { recursive: true });
    writeFileSync(join(p.dir, '.devweft', 'specsync.lock'), 'held\n');
    const result = syncChange(p.dir, 'alpha', [
      { taskId: 'T-1', changeName: 'alpha', specItemId: '1.1', status: 'integrated' },
    ]);
    assert.equal(result.status, 'refused');
    assert.match(result.message ?? '', /lock contention/);
    rmSync(join(p.dir, '.devweft', 'specsync.lock'));
  } finally {
    p.cleanup();
  }
});

test('syncAll reconciles multiple changes in one pass and reports orphans', () => {
  const p = project();
  try {
    writeChange(p.dir, 'alpha', '# Tasks\n\n- [ ] 1.1 a\n- [ ] 1.2 orphan\n');
    writeChange(p.dir, 'beta', '# Tasks\n\n- [ ] 1.1 b\n');
    git(p.dir, 'add', '.');
    git(p.dir, 'commit', '-q', '-m', 'seed', '--author=Test <test@localhost>');
    const result = syncAll(p.dir, [
      { taskId: 'T-1', changeName: 'alpha', specItemId: '1.1', status: 'approved-merge' },
      { taskId: 'T-2', changeName: 'beta', specItemId: '1.1', status: 'integrated' },
    ]);
    assert.equal(result.status, 'committed', result.message);
    assert.deepEqual(result.orphaned, ['1.2']);
    assert.equal(result.changes.find((c) => c.name === 'alpha')?.ticked, 1);
    assert.equal(result.changes.find((c) => c.name === 'beta')?.ticked, 1);
  } finally {
    p.cleanup();
  }
});

test('countUntrackedFiles caps counting at threshold + 1 (project-onboarding prompt)', () => {
  const p = project();
  try {
    for (let i = 0; i < 25; i += 1) {
      writeFileSync(join(p.dir, `untracked-${i}.txt`), 'x\n');
    }
    assert.equal(countUntrackedFiles(p.dir, 20), 21);
  } finally {
    p.cleanup();
  }
});

// --- R-U03b review regressions (#2/#3, MED 6, LOW a/b) ------------------

test('sync keeps a line that exists only on ai/integration (review #3: committed base, no data loss)', () => {
  const p = project();
  try {
    // Tree carries alpha with one line only.
    writeChange(p.dir, 'alpha', '# Tasks\n\n- [ ] 1.1 tree line\n');
    git(p.dir, 'add', '.');
    git(p.dir, 'commit', '-q', '-m', 'seed', '--author=Test <test@localhost>');
    // The integration branch carries an EXTRA appended line the tree
    // lacks (the real append plumbing lands it there only).
    const appended = appendTaskLineAndCommit(p.dir, {
      changeName: 'alpha',
      specItemId: '1.2',
      title: 'extra-on-integration',
      objective: '',
      taskId: 'T-2',
      status: 'draft',
    });
    assert.equal(appended.appended, true);
    // Syncing from the tree (which lacks the line) must NOT drop it:
    // edits base on committed content, tree is read only for hand ticks.
    const result = syncChange(p.dir, 'alpha', [
      { taskId: 'T-1', changeName: 'alpha', specItemId: '1.1', status: 'integrated' },
      { taskId: 'T-2', changeName: 'alpha', specItemId: '1.2', status: 'draft' },
    ]);
    assert.equal(result.status, 'committed', result.message);
    const tip = git(p.dir, 'rev-parse', 'ai/integration');
    const committedText = git(p.dir, 'show', `${tip}:openspec/changes/alpha/tasks.md`);
    assert.match(committedText, /- \[x\] 1\.1 tree line/);
    assert.match(committedText, /- \[ \] 1\.2 extra-on-integration/, 'integration-only line survived the sync');
  } finally {
    p.cleanup();
  }
});

test('hand tick is not applied under a dirty unrelated tree (review #2: guards before acceptor)', () => {
  const p = project();
  try {
    writeChange(p.dir, 'alpha', '# Tasks\n\n- [x] 1.1 hand ticked\n');
    git(p.dir, 'add', '.');
    git(p.dir, 'commit', '-q', '-m', 'seed', '--author=Test <test@localhost>');
    // Unrelated dirty file trips the dirty-tree guard.
    writeFileSync(join(p.dir, 'scratch.txt'), 'dirty\n');
    let accepted = 0;
    const result = syncChange(p.dir, 'alpha', [
      { taskId: 'T-1', changeName: 'alpha', specItemId: '1.1', status: 'reviewed' },
    ], {
      onHandTick: () => {
        accepted += 1;
        return true;
      },
    });
    assert.equal(result.status, 'refused');
    assert.equal(accepted, 0, 'acceptor never runs before guards pass');
    assert.equal(result.conflicts.length, 1);
    assert.match(result.conflicts[0]?.reason ?? '', /not applied/);
    // Owner's ticked line untouched in the tree.
    const text = readFileSync(join(p.dir, 'openspec', 'changes', 'alpha', 'tasks.md'), 'utf8');
    assert.match(text, /- \[x\] 1\.1 hand ticked/);
  } finally {
    p.cleanup();
  }
});

test('hand tick is not applied under fresh lock contention (review #2)', () => {
  const p = project();
  try {
    writeChange(p.dir, 'alpha', '# Tasks\n\n- [x] 1.1 hand ticked\n');
    git(p.dir, 'add', '.');
    git(p.dir, 'commit', '-q', '-m', 'seed', '--author=Test <test@localhost>');
    mkdirSync(join(p.dir, '.devweft'), { recursive: true });
    writeFileSync(join(p.dir, '.devweft', 'specsync.lock'), `${process.pid}\n${Date.now()}\n`);
    let accepted = 0;
    const result = syncChange(p.dir, 'alpha', [
      { taskId: 'T-1', changeName: 'alpha', specItemId: '1.1', status: 'reviewed' },
    ], {
      onHandTick: () => {
        accepted += 1;
        return true;
      },
    });
    assert.equal(result.status, 'refused');
    assert.match(result.message ?? '', /lock contention/);
    assert.equal(accepted, 0, 'acceptor never runs under lock contention');
    rmSync(join(p.dir, '.devweft', 'specsync.lock'));
  } finally {
    p.cleanup();
  }
});

test('stale specsync lock (dead holder, old timestamp) is recovered (review LOW a)', () => {
  const p = project();
  try {
    writeChange(p.dir, 'alpha', '# Tasks\n\n- [ ] 1.1 task\n');
    git(p.dir, 'add', '.');
    git(p.dir, 'commit', '-q', '-m', 'seed', '--author=Test <test@localhost>');
    mkdirSync(join(p.dir, '.devweft'), { recursive: true });
    // Leftover from a crashed holder: pid 999999 does not exist and the
    // stamp is long past the 60 s horizon (R-U03b re-review #3).
    writeFileSync(join(p.dir, '.devweft', 'specsync.lock'), `999999\n${Date.now() - 600_000}\n`);
    const result = syncChange(p.dir, 'alpha', [
      { taskId: 'T-1', changeName: 'alpha', specItemId: '1.1', status: 'integrated' },
    ]);
    assert.equal(result.status, 'committed', result.message);
    // Our own lock was released after the commit.
    assert.equal(existsSync(join(p.dir, '.devweft', 'specsync.lock')), false);
  } finally {
    p.cleanup();
  }
});

test('live holder lock is never stolen, however old (R-U03b re-review #3)', () => {
  const p = project();
  try {
    writeChange(p.dir, 'alpha', '# Tasks\n\n- [ ] 1.1 task\n');
    git(p.dir, 'add', '.');
    git(p.dir, 'commit', '-q', '-m', 'seed', '--author=Test <test@localhost>');
    mkdirSync(join(p.dir, '.devweft'), { recursive: true });
    // This very process holds the lock (live pid) with an ancient stamp:
    // age alone must not steal it — only a provably dead holder recovers.
    writeFileSync(join(p.dir, '.devweft', 'specsync.lock'), `${process.pid}\n${Date.now() - 3_600_000}\n`);
    const result = syncChange(p.dir, 'alpha', [
      { taskId: 'T-1', changeName: 'alpha', specItemId: '1.1', status: 'integrated' },
    ]);
    assert.equal(result.status, 'refused');
    assert.match(result.message ?? '', /lock contention/);
    // The live holder's lockfile is untouched.
    assert.equal(existsSync(join(p.dir, '.devweft', 'specsync.lock')), true);
    rmSync(join(p.dir, '.devweft', 'specsync.lock'));
  } finally {
    p.cleanup();
  }
});

test('sync works from a linked git worktree (review MED 6: rev-parse --git-path)', () => {
  const p = project();
  const wt = mkdtempSync(join(tmpdir(), 'dw-specsync-wt-'));
  try {
    writeChange(p.dir, 'alpha', '# Tasks\n\n- [ ] 1.1 task\n');
    git(p.dir, 'add', '.');
    git(p.dir, 'commit', '-q', '-m', 'seed', '--author=Test <test@localhost>');
    const wtDir = join(wt, 'linked');
    git(p.dir, 'worktree', 'add', '-q', '-b', 'linked-wt', wtDir);
    const result = syncChange(wtDir, 'alpha', [
      { taskId: 'T-1', changeName: 'alpha', specItemId: '1.1', status: 'integrated' },
    ]);
    assert.equal(result.status, 'committed', result.message);
    const tip = git(p.dir, 'rev-parse', 'ai/integration');
    const committedText = git(p.dir, 'show', `${tip}:openspec/changes/alpha/tasks.md`);
    assert.match(committedText, /- \[x\] 1\.1 task/);
    git(p.dir, 'worktree', 'remove', '--force', wtDir);
  } finally {
    p.cleanup();
    rmSync(wt, { recursive: true, force: true });
  }
});


test('ACT-21 committing the same spec content twice is a noop, not an empty commit', () => {
  const p = project();
  try {
    const edit = [{ relPath: 'docs/requirements/x.md', content: '# BRS\n' }];
    assert.equal(commitSpecFiles(p.dir, edit, 'ideation: BRS x (DevWeft)').status, 'committed');
    const before = git(p.dir, 'rev-parse', 'ai/integration');
    assert.equal(commitSpecFiles(p.dir, edit, 'ideation: BRS x (DevWeft)').status, 'noop');
    assert.equal(git(p.dir, 'rev-parse', 'ai/integration'), before);
  } finally {
    p.cleanup();
  }
});
