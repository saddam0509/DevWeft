import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore } from './index.ts';

test('event ids increase monotonically (scenario: Event ids increase monotonically)', () => {
  const store = openStore(':memory:');
  const a = store.appendEvent({ projectId: 'p1', kind: 'test.a', actor: 'tester' });
  const b = store.appendEvent({ projectId: 'p1', kind: 'test.b', actor: 'tester', payload: { x: 1 } });
  const c = store.appendEvent({ projectId: 'p1', kind: 'test.c', actor: 'tester' });
  assert.ok(b > a && c > b);
  const events = store.listEvents({ projectId: 'p1' });
  assert.deepEqual(events.map((e) => e.id), [a, b, c]);
  assert.deepEqual(events[1]?.payload, { x: 1 });
  store.close();
});

test('event ids strictly increase within one store (scenario: Event ids are never reused after deletion)', () => {
  const store = openStore(':memory:');
  let prev = 0;
  for (let i = 0; i < 5; i++) {
    const id = store.appendEvent({ projectId: 'p1', kind: 'test.x', actor: 'tester' });
    assert.ok(id > prev);
    prev = id;
  }
  store.close();
});

test('event ids never reused after raw deletion and reopen (scenario: Events ids are append-only and never reused)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-store-events-'));
  try {
    const file = join(dir, 'devweft.db');
    const store = openStore(file);
    store.appendEvent({ projectId: 'p1', kind: 'test.a', actor: 'tester' });
    const last = store.appendEvent({ projectId: 'p1', kind: 'test.b', actor: 'tester' });
    store.close();
    const raw = new DatabaseSync(file);
    raw.prepare('DELETE FROM events WHERE id = ?').run(last);
    raw.close();
    const reopened = openStore(file);
    const next = reopened.appendEvent({ projectId: 'p1', kind: 'test.c', actor: 'tester' });
    assert.ok(next > last);
    reopened.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('events after a given id replay in order (scenario: Events after a given id replay in order)', () => {
  const store = openStore(':memory:');
  const a = store.appendEvent({ projectId: 'p1', kind: 'test.a', actor: 'tester' });
  store.appendEvent({ projectId: 'p1', kind: 'test.b', actor: 'tester' });
  store.appendEvent({ projectId: 'p2', kind: 'test.c', actor: 'tester' });
  const all = store.listEvents({ afterId: a });
  assert.equal(all.length, 2);
  assert.ok((all[0]?.id ?? 0) > a);
  const p1 = store.listEvents({ projectId: 'p1', afterId: a });
  assert.equal(p1.length, 1);
  assert.equal(p1[0]?.kind, 'test.b');
  store.close();
});

test('every project-scoped row carries project_id and schema refuses missing project_id (scenarios: Every row carries project_id, Insert without project_id is refused)', () => {
  const store = openStore(':memory:');
  assert.throws(() => store.insertTask({ id: 'bad', projectId: '', status: 'draft' }), /project_id/);
  store.insertTask({ id: 't1', projectId: 'p1', status: 'ready' });
  const lease = store.acquireLease({ taskId: 't1', owner: 'w', ttlMs: 1000 });
  assert.equal(lease?.projectId, 'p1');
  const cp = lease ? store.saveCheckpoint({ taskId: 't1', owner: 'w', token: lease.token, attempt: 1, state: {} }) : null;
  assert.equal(cp?.projectId, 'p1');
  store.close();
});

test('newestFirst returns the tail window in descending id order (R-U04b re-review)', () => {
  const store = openStore(':memory:');
  const ids: number[] = [];
  for (let i = 0; i < 6; i += 1) {
    ids.push(store.appendEvent({ projectId: 'p1', kind: `test.e${i}`, actor: 'tester' }));
  }
  // Ascending (default) with a limit takes the OLDEST rows.
  const head = store.listEvents({ projectId: 'p1', limit: 2 });
  assert.deepEqual(head.map((e) => e.id), [ids[0], ids[1]]);
  // newestFirst with the same limit takes the TAIL (newest) rows.
  const tail = store.listEvents({ projectId: 'p1', limit: 2, newestFirst: true });
  assert.deepEqual(tail.map((e) => e.id), [ids[5], ids[4]]);
  store.close();
});

test('migration 25 indexes events and the history query uses the project/kind/created index (F11)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-store-events-'));
  try {
    const file = join(dir, 'devweft.db');
    const store = openStore(file);
    store.appendEvent({ projectId: 'p1', kind: 'transition', actor: 'tester', taskId: 't1' });
    store.close();
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const names = raw
        .prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='events'")
        .all()
        .map((r) => r.name as string);
      for (const idx of [
        'events_project_id_idx',
        'events_task_id_idx',
        'events_project_kind_created_idx',
        'events_created_at_idx',
      ]) {
        assert.ok(names.includes(idx), `missing index ${idx}: ${names.join(',')}`);
      }
      const plan = (raw
        .prepare("EXPLAIN QUERY PLAN SELECT * FROM events WHERE project_id = ? AND kind = 'transition' AND created_at >= ?")
        .all('p1', 0) as Array<{ detail: string }>)
        .map((r) => r.detail)
        .join(' | ');
      assert.match(plan, /events_project_kind_created_idx/, plan);
      const prunePlan = (raw
        .prepare('EXPLAIN QUERY PLAN DELETE FROM events WHERE created_at < ?')
        .all(0) as Array<{ detail: string }>)
        .map((r) => r.detail)
        .join(' | ');
      assert.match(prunePlan, /events_created_at_idx/, prunePlan);
    } finally {
      raw.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('pruneEvents deletes only old events and records one audit event (F11)', () => {
  let t = 1_000_000;
  const store = openStore(':memory:', { now: () => t });
  store.appendEvent({ projectId: 'p1', kind: 'old.a', actor: 'tester' });
  t = 1_000_100;
  store.appendEvent({ projectId: 'p1', kind: 'fresh.b', actor: 'tester' });
  t = 1_000_200;
  assert.equal(store.pruneEvents(1_000_050), 1);
  const after = store.listEvents();
  assert.deepEqual(after.map((e) => e.kind), ['fresh.b', 'events-pruned']);
  const audit = after[1];
  assert.ok(audit, 'expected the events-pruned audit event');
  assert.equal((audit.payload as { deleted?: number }).deleted, 1);
  // A second prune with nothing old enough deletes nothing and adds no audit event.
  assert.equal(store.pruneEvents(1_000_050), 0);
  assert.equal(store.listEvents().length, 2);
  assert.throws(() => store.pruneEvents(0), /positive epoch-ms/);
  store.close();
});

test('foreign keys refuse rows for missing tasks (scenario: Foreign-key violations are refused)', () => {
  const store = openStore(':memory:');
  assert.throws(() => store.addTaskDep({ projectId: 'p1', taskId: 'nope', dependsOnTaskId: 'alsono' }), /FOREIGN KEY/);
  store.close();
});
