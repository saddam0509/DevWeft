// R-Q08c1 learning-retention-and-knowledge task 2.1 (DW-026/DW-022; EDU-18;
// AC-31; ADR-017/026; design D2/D9): learner-owned knowledge entries in the
// existing Store via forward-only migration 24 — provenance-carrying kinds,
// save-from-error with an evidence link, edit-as-revision with history kept,
// delete removing the entry and its index rows while linked evidence stays
// intact, and survival across pack removal/reinstall (AC-13). Entries are
// learner data only: no model call exists in this path (counting seam = 0).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, LATEST_SCHEMA_VERSION, MIGRATIONS } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import {
  KNOWLEDGE_ENTRY_KINDS,
  KNOWLEDGE_ENTRY_ORIGINS,
  createLearningKnowledgeEntries,
} from './knowledge-entry.ts';
import type {
  KnowledgeEntryOutcome,
  SaveKnowledgeEntryInput,
} from './knowledge-entry.ts';

const SHA_A = 'a'.repeat(64);

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-knowledge-entry-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

function withStore(fn: (store: Store) => void): void {
  const dir = tmpDir();
  const store = openStore(join(dir, 'devweft.db'));
  try {
    fn(store);
  } finally {
    store.close();
    cleanup(dir);
  }
}

/** Seed one task + one evidence row so save-from-error has a real link target. */
function seedEvidence(store: Store): { evidenceId: number; sha256: string } {
  store.insertTask({ id: 't1', projectId: 'proj-a', status: 'running' });
  const rec = store.insertEvidence({ taskId: 't1', attempt: 1, kind: 'log', sha256: SHA_A, size: 42 });
  return { evidenceId: rec.id, sha256: rec.sha256 };
}

function base(over: Partial<SaveKnowledgeEntryInput> = {}): SaveKnowledgeEntryInput {
  return {
    entryId: 'entry-1',
    kind: 'debugging-history',
    title: 'Lesson from the failed check',
    body: 'Stage only the files the commit needs.',
    projectRef: 'proj-a',
    origin: 'learner',
    assistanceMode: 'practice-with-hints',
    ...over,
  };
}

function okValue<T>(outcome: KnowledgeEntryOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

function refusedReason<T>(outcome: KnowledgeEntryOutcome<T>): string {
  if (outcome.status !== 'refused') assert.fail('expected refused');
  return (outcome as { reason: string }).reason;
}

test('entry kinds and origins are the closed settled sets (design D2)', () => {
  assert.deepEqual([...KNOWLEDGE_ENTRY_KINDS], [
    'note', 'decision', 'debugging-history', 'command', 'reference',
  ]);
  assert.deepEqual([...KNOWLEDGE_ENTRY_ORIGINS], [
    'learner', 'ai-generated', 'tool-result', 'unattributed',
  ]);
});

test('AC-31: lesson saved from an actual error carries evidence link, project and assistance mode; pack body unchanged', () => {
  const dir = tmpDir();
  const packFile = join(dir, 'pack', 'lesson.md');
  mkdirSync(join(dir, 'pack'), { recursive: true });
  const packBody = '# Pack lesson\nDo not edit pack content.\n';
  writeFileSync(packFile, packBody);
  const packDigestBefore = createHash('sha256').update(readFileSync(packFile)).digest('hex');
  try {
    withStore((store) => {
      const { sha256 } = seedEvidence(store);
      const entries = createLearningKnowledgeEntries(store);
      const saved = okValue(entries.saveFromError({
        ...base(),
        evidenceRef: `evidence:${sha256}`,
      }));
      assert.equal(saved.kind, 'debugging-history');
      assert.equal(saved.evidenceRef, `evidence:${sha256}`);
      assert.equal(saved.projectRef, 'proj-a');
      assert.equal(saved.assistanceMode, 'practice-with-hints');
      assert.equal(saved.origin, 'learner');
      assert.ok(saved.createdAt > 0 && saved.updatedAt >= saved.createdAt);
      // The pack body is byte-identical: entries never overwrite pack content.
      const packDigestAfter = createHash('sha256').update(readFileSync(packFile)).digest('hex');
      assert.equal(packDigestAfter, packDigestBefore);
      assert.equal(readFileSync(packFile, 'utf8'), packBody);
    });
  } finally {
    cleanup(dir);
  }
});

test('save-from-error without an evidence link is refused fail-closed and stores nothing', () => {
  withStore((store) => {
    seedEvidence(store);
    const entries = createLearningKnowledgeEntries(store);
    const { evidenceRef: _dropped, ...withoutEvidence } = base();
    const outcome = entries.saveFromError({ ...withoutEvidence, evidenceRef: '' });
    assert.equal(refusedReason(outcome), 'missing-evidence');
    assert.deepEqual(entries.listForProject('proj-a'), []);
  });
});

test('edit creates a learner-owned revision keyed to the entry and preserves history', () => {
  withStore((store) => {
    const entries = createLearningKnowledgeEntries(store);
    const saved = okValue(entries.save(base({ tags: ['git'] })));
    assert.equal(saved.title, 'Lesson from the failed check');

    const edited = okValue(entries.revise('entry-1', {
      title: 'Lesson from the failed check (revised)',
      body: 'Stage with git add -p so unrelated files stay out.',
      tags: ['git', 'staging'],
    }));
    assert.equal(edited.body, 'Stage with git add -p so unrelated files stay out.');
    assert.deepEqual(edited.tags, ['git', 'staging']);
    assert.equal(edited.entryId, 'entry-1');
    assert.ok(edited.updatedAt >= saved.updatedAt);

    // History preserved: the revision row holds the pre-edit snapshot.
    const revisions = entries.listRevisions('entry-1');
    assert.equal(revisions.length, 1);
    assert.equal(revisions[0]?.entryId, 'entry-1');
    assert.equal(revisions[0]?.revision, 1);
    assert.equal(revisions[0]?.title, 'Lesson from the failed check');
    assert.equal(revisions[0]?.body, 'Stage only the files the commit needs.');
    assert.deepEqual(revisions[0]?.tags, ['git']);

    // A second edit appends revision 2 with the intermediate snapshot.
    okValue(entries.revise('entry-1', { body: 'Third wording.' }));
    const all = entries.listRevisions('entry-1');
    assert.deepEqual(all.map((r) => r.revision), [1, 2]);
    assert.equal(all[1]?.body, 'Stage with git add -p so unrelated files stay out.');
  });
});

test('delete removes the entry and its index rows while the linked evidence stays intact', () => {
  withStore((store) => {
    const { sha256 } = seedEvidence(store);
    const entries = createLearningKnowledgeEntries(store);
    okValue(entries.saveFromError({ ...base(), evidenceRef: `evidence:${sha256}` }));
    // An index row exists for the live entry (retrieval seam for task 2.2).
    const before = entries.indexRowsForEntry('entry-1');
    assert.equal(before.length, 1);
    assert.equal(before[0]?.projectRef, 'proj-a');

    const deleted = okValue(entries.delete('entry-1'));
    assert.equal(deleted.deleted, true);
    assert.equal(okValue(entries.get('entry-1')), null);
    assert.deepEqual(entries.listForProject('proj-a'), []);
    assert.deepEqual(entries.indexRowsForEntry('entry-1'), []);
    assert.deepEqual(entries.listRevisions('entry-1'), []);
    // Referenced evidence is untouched by the delete.
    assert.equal(store.evidenceByHash(sha256).length, 1);
    // Deleting again refuses honestly instead of pretending.
    assert.equal(refusedReason(entries.delete('entry-1')), 'not-found');
  });
});

test('knowledge survives pack removal and reinstall at the same version (AC-13)', () => {
  const dir = tmpDir();
  const file = join(dir, 'devweft.db');
  const packDir = join(dir, 'pack');
  mkdirSync(packDir, { recursive: true });
  writeFileSync(join(packDir, 'pack.json'), '{"id":"git-basics","version":"1.2.0"}\n');
  try {
    let savedId = '';
    let savedCreatedAt = 0;
    {
      const store = openStore(file);
      const entries = createLearningKnowledgeEntries(store);
      const saved = okValue(entries.save(base({
        kind: 'note',
        primitiveRef: 'git-basics.commit',
        instanceRef: 'inst-1',
      })));
      savedId = saved.entryId;
      savedCreatedAt = saved.createdAt;
      store.close();
    }
    // Remove the pack entirely, then reinstall the identical version.
    rmSync(packDir, { recursive: true, force: true });
    mkdirSync(packDir, { recursive: true });
    writeFileSync(join(packDir, 'pack.json'), '{"id":"git-basics","version":"1.2.0"}\n');

    const second = openStore(file);
    const reopened = createLearningKnowledgeEntries(second);
    const restored = okValue(reopened.get(savedId));
    assert.ok(restored);
    assert.equal(restored.entryId, savedId);
    assert.equal(restored.primitiveRef, 'git-basics.commit');
    assert.equal(restored.instanceRef, 'inst-1');
    assert.equal(restored.createdAt, savedCreatedAt);
    assert.equal(restored.body, 'Stage only the files the commit needs.');
    assert.deepEqual(reopened.listForProject('proj-a').map((e) => e.entryId), [savedId]);
    second.close();
  } finally {
    cleanup(dir);
  }
});

test('entries are project-scoped: another project lists nothing (never cross-project)', () => {
  withStore((store) => {
    const entries = createLearningKnowledgeEntries(store);
    okValue(entries.save(base()));
    assert.equal(entries.listForProject('proj-a').length, 1);
    assert.deepEqual(entries.listForProject('proj-b'), []);
  });
});

test('invalid input is refused: unknown kind/origin/assistance, blank fields, duplicate id', () => {
  withStore((store) => {
    const entries = createLearningKnowledgeEntries(store);
    assert.equal(refusedReason(entries.save(base({ kind: 'essay' as never }))), 'invalid-input');
    assert.equal(refusedReason(entries.save(base({ origin: 'model' as never }))), 'invalid-input');
    assert.equal(
      refusedReason(entries.save(base({ assistanceMode: 'hover' as never }))),
      'invalid-input',
    );
    assert.equal(refusedReason(entries.save(base({ title: '  ' }))), 'invalid-input');
    assert.equal(refusedReason(entries.save(base({ body: '' }))), 'invalid-input');
    assert.equal(refusedReason(entries.save(base({ projectRef: '' }))), 'invalid-input');
    assert.equal(refusedReason(entries.save(base({ entryId: '' }))), 'invalid-input');
    assert.deepEqual(entries.listForProject('proj-a'), []);

    okValue(entries.save(base()));
    assert.equal(refusedReason(entries.save(base())), 'invalid-input', 'duplicate entry id');
    assert.equal(entries.listForProject('proj-a').length, 1, 'duplicate refused without overwriting');
  });
});

test('migration 24 is forward-only: a v23 database migrates and entries record there', () => {
  assert.equal(LATEST_SCHEMA_VERSION, 37);
  const dir = tmpDir();
  const file = join(dir, 'devweft.db');
  try {
    const v23 = openStore(file, { migrations: MIGRATIONS.filter((m) => m.version <= 23) });
    assert.equal(v23.schemaVersion(), 23);
    v23.insertMissionEnrolment({
      projectId: 'proj-a', missionId: 'm-1', missionVersion: '1.0.0',
      chapters: [{ id: 'c1', position: 0 }],
    });
    v23.close();

    const store = openStore(file);
    try {
      assert.equal(store.schemaVersion(), 37);
      // Pre-migration learner rows survive the forward migration.
      assert.ok(store.getMissionEnrolment('proj-a', 'm-1'));
      const entries = createLearningKnowledgeEntries(store);
      const saved = okValue(entries.save(base()));
      assert.equal(saved.kind, 'debugging-history');
      assert.equal(entries.listForProject('proj-a').length, 1);
    } finally {
      store.close();
    }
  } finally {
    cleanup(dir);
  }
});
