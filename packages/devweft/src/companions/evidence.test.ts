import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createKnowledgeIndex } from '../knowledge/index.ts';
import type { KnowledgeIndex } from '../knowledge/index.ts';
import { linkDesignFileAsEvidence, listDesignEvidenceForTask } from './index.ts';

// R-P01g task 3.3 (DW-025; ADR-017, ADR-025, ADR-026; design-companions
// "Saved screens become evidence"): design files saved into the task
// checkout's design/ folder link as task evidence by EXACT sha256 through
// the existing KnowledgeIndex artefact path (record bytes by hash, then
// linkArtefact to the task). Checkout-confined only: traversal, absolute
// paths, symlink escapes and tampered bytes are refused and link nothing.
// No launch, no execution, no network. Tests run against a real
// per-project KnowledgeIndex file and real hash-keyed byte store.

const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
const NOW = '2026-12-15T00:00:00.000Z';
const PROJECT = 'proj-1';
const TASK = 'task-42';

interface Fixture {
  base: string;
  checkout: string;
  outside: string;
  index: KnowledgeIndex;
  write(rel: string, content: string | Buffer): void;
  hashOf(bytes: Buffer): string;
  cleanup(): void;
}

function fixture(): Fixture {
  const base = mkdtempSync(join(tmpdir(), 'devweft-companions-evidence-'));
  const checkout = join(base, 'checkout');
  const outside = join(base, 'outside');
  mkdirSync(join(checkout, 'design'), { recursive: true });
  mkdirSync(outside, { recursive: true });
  const index = createKnowledgeIndex({
    dataRoot: join(base, 'data'),
    projectRoot: (id) => (id === PROJECT ? checkout : undefined),
    now: () => NOW,
  });
  return {
    base,
    checkout,
    outside,
    index,
    write(rel, content) {
      const abs = join(checkout, ...rel.split('/'));
      mkdirSync(join(abs, '..'), { recursive: true });
      writeFileSync(abs, content);
    },
    hashOf: (bytes) => createHash('sha256').update(bytes).digest('hex'),
    cleanup() {
      index.close();
      rmSync(base, { recursive: true, force: true });
    },
  };
}

function link(f: Fixture, overrides: Partial<Parameters<typeof linkDesignFileAsEvidence>[1]> = {}) {
  return linkDesignFileAsEvidence(f.index, {
    projectId: PROJECT,
    taskId: TASK,
    checkoutRoot: f.checkout,
    designPath: 'design/screen.png',
    now: () => NOW,
    ...overrides,
  });
}

test('checkout design file links to the task by exact sha256 (scenario: Saved screens become evidence)', () => {
  const f = fixture();
  try {
    f.write('design/screen.png', PNG_BYTES);
    const result = link(f);
    assert.equal(result.ok, true, JSON.stringify(result));
    if (!result.ok) return;
    const expected = f.hashOf(PNG_BYTES);
    assert.equal(result.evidence.sha256, expected);
    assert.equal(result.evidence.path, 'design/screen.png');
    assert.equal(result.evidence.format, 'png');
    assert.equal(result.evidence.bytes, PNG_BYTES.length);
    assert.equal(result.evidence.taskId, TASK);

    // The task evidence listing names exactly the linked version.
    const listed = listDesignEvidenceForTask(f.index, { projectId: PROJECT, taskId: TASK });
    assert.equal(listed.length, 1);
    assert.equal(listed[0]!.hash, expected);
    assert.equal(listed[0]!.version, expected);
    assert.equal(listed[0]!.path, 'design/screen.png');

    // Bytes are readable and verifiable by exact hash through the same path.
    assert.deepEqual(f.index.readArtefact({ projectId: PROJECT, hash: expected }), PNG_BYTES);
    assert.deepEqual(f.index.verifyArtefact({ projectId: PROJECT, hash: expected }), { status: 'ok', hash: expected });
  } finally {
    f.cleanup();
  }
});

test('linking is idempotent per (hash, task) and scoped to the task', () => {
  const f = fixture();
  try {
    f.write('design/screen.png', PNG_BYTES);
    assert.equal(link(f).ok, true);
    assert.equal(link(f).ok, true);
    assert.equal(listDesignEvidenceForTask(f.index, { projectId: PROJECT, taskId: TASK }).length, 1);
    // Not listed for another task; an unlinked file is never claimed.
    assert.deepEqual(listDesignEvidenceForTask(f.index, { projectId: PROJECT, taskId: 'task-other' }), []);
    f.write('design/unlinked.png', PNG_BYTES);
    assert.equal(
      listDesignEvidenceForTask(f.index, { projectId: PROJECT, taskId: TASK }).length,
      1,
      'an unlinked checkout file is not evidence for the task',
    );
  } finally {
    f.cleanup();
  }
});

test('a changed checkout file never links under the earlier hash (tamper refusal)', () => {
  const f = fixture();
  try {
    f.write('design/screen.png', PNG_BYTES);
    const original = f.hashOf(PNG_BYTES);
    const tampered = Buffer.concat([PNG_BYTES, Buffer.from('tampered')]);
    f.write('design/screen.png', tampered);
    const result = link(f, { expectedSha256: original });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.code, 'hash-mismatch');
    assert.deepEqual(
      listDesignEvidenceForTask(f.index, { projectId: PROJECT, taskId: TASK }),
      [],
      'no link is created for mismatched bytes',
    );
    // And the recorded bytes are never the tampered ones under the old hash.
    assert.equal(f.index.readArtefact({ projectId: PROJECT, hash: original }), null);
  } finally {
    f.cleanup();
  }
});

test('paths escaping the checkout are refused and link nothing', () => {
  const f = fixture();
  try {
    writeFileSync(join(f.outside, 'screen.png'), PNG_BYTES);
    for (const designPath of ['../outside/screen.png', 'design/../../outside/screen.png', join(f.outside, 'screen.png')]) {
      const result = link(f, { designPath });
      assert.equal(result.ok, false, designPath);
      if (!result.ok) assert.equal(result.code, 'outside-checkout', designPath);
    }
    assert.deepEqual(listDesignEvidenceForTask(f.index, { projectId: PROJECT, taskId: TASK }), []);
  } finally {
    f.cleanup();
  }
});

test('a symlinked design file pointing outside the checkout is refused', () => {
  const f = fixture();
  try {
    writeFileSync(join(f.outside, 'screen.png'), PNG_BYTES);
    symlinkSync(join(f.outside, 'screen.png'), join(f.checkout, 'design', 'screen.png'));
    const result = link(f);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, 'outside-checkout');
    assert.deepEqual(listDesignEvidenceForTask(f.index, { projectId: PROJECT, taskId: TASK }), []);
  } finally {
    f.cleanup();
  }
});

test('files outside the design folder are refused as evidence targets', () => {
  const f = fixture();
  try {
    f.write('notes/screen.png', PNG_BYTES);
    const result = link(f, { designPath: 'notes/screen.png' });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, 'outside-design-folder');
    assert.deepEqual(listDesignEvidenceForTask(f.index, { projectId: PROJECT, taskId: TASK }), []);
  } finally {
    f.cleanup();
  }
});

test('missing files and invalid design bytes refuse without linking', () => {
  const f = fixture();
  try {
    const missing = link(f);
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.equal(missing.code, 'not-found');

    // Bytes that do not match the claimed format are refused (manual gate).
    f.write('design/screen.png', Buffer.from('not a png at all'));
    const bogus = link(f);
    assert.equal(bogus.ok, false);
    if (!bogus.ok) assert.equal(bogus.code, 'format-mismatch');
    assert.deepEqual(listDesignEvidenceForTask(f.index, { projectId: PROJECT, taskId: TASK }), []);
  } finally {
    f.cleanup();
  }
});

test('unknown project and blank ids refuse honestly', () => {
  const f = fixture();
  try {
    f.write('design/screen.png', PNG_BYTES);
    const unknown = link(f, { projectId: 'no-such-project' });
    assert.equal(unknown.ok, false);
    if (!unknown.ok) assert.equal(unknown.code, 'recording-refused');

    const blankTask = link(f, { taskId: '  ' });
    assert.equal(blankTask.ok, false);
    if (!blankTask.ok) assert.equal(blankTask.code, 'invalid-input');

    const blankProject = link(f, { projectId: '' });
    assert.equal(blankProject.ok, false);
    if (!blankProject.ok) assert.equal(blankProject.code, 'invalid-input');

    const badHash = link(f, { expectedSha256: 'design/screen.png' });
    assert.equal(badHash.ok, false);
    if (!badHash.ok) assert.equal(badHash.code, 'invalid-input');
  } finally {
    f.cleanup();
  }
});

test('an index without the recording seam refuses instead of fabricating a link', () => {
  const f = fixture();
  try {
    f.write('design/screen.png', PNG_BYTES);
    const partial: Partial<KnowledgeIndex> = { ...f.index };
    delete partial.recordArtefact;
    const result = linkDesignFileAsEvidence(partial as KnowledgeIndex, {
      projectId: PROJECT,
      taskId: TASK,
      checkoutRoot: f.checkout,
      designPath: 'design/screen.png',
      now: () => NOW,
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, 'recording-unavailable');
    assert.deepEqual(listDesignEvidenceForTask(f.index, { projectId: PROJECT, taskId: TASK }), []);
  } finally {
    f.cleanup();
  }
});

test('recordArtefact port method stores bytes by hash without text indexing', () => {
  const f = fixture();
  try {
    assert.equal(typeof f.index.recordArtefact, 'function');
    const recorded = f.index.recordArtefact!({
      projectId: PROJECT,
      path: 'design/screen.png',
      kind: 'png',
      content: PNG_BYTES,
      labels: {
        source: 'task checkout design file (png)',
        date: '2026-12-15',
        confidence: 'exact content hash',
        assumptions: 'linked by exact sha256',
        verification: 'unverified',
        importedAt: NOW,
      },
    });
    assert.deepEqual(recorded, { ok: true, hash: f.hashOf(PNG_BYTES) });
    assert.deepEqual(f.index.readArtefact({ projectId: PROJECT, hash: recorded.hash }), PNG_BYTES);
    // Stored-only artefact: its bytes never become searchable text.
    assert.deepEqual(f.index.search({ projectId: PROJECT, query: 'screen' }), []);
    const refused = f.index.recordArtefact!({
      projectId: 'no-such-project',
      path: 'design/screen.png',
      kind: 'png',
      content: PNG_BYTES,
      labels: {
        source: 'x',
        date: '2026-12-15',
        confidence: 'x',
        assumptions: 'x',
        verification: 'unverified',
        importedAt: NOW,
      },
    });
    assert.equal(refused.ok, false);
  } finally {
    f.cleanup();
  }
});

test('the checkout file bytes are untouched by linking', () => {
  const f = fixture();
  try {
    f.write('design/screen.png', PNG_BYTES);
    assert.equal(link(f).ok, true);
    assert.deepEqual(readFileSync(join(f.checkout, 'design', 'screen.png')), PNG_BYTES);
    assert.ok(existsSync(join(f.checkout, 'design', 'screen.png')));
  } finally {
    f.cleanup();
  }
});
