import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, readdirSync, statSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createKnowledgeIndex } from './index.ts';
import type { KnowledgeIndex } from './index.ts';

interface Project {
  dir: string;
  id: string;
  root: string;
}

function makeProject(base: string, id: string, files: Record<string, string>): Project {
  const root = join(base, id);
  mkdirSync(root, { recursive: true });
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(join(abs, '..'), { recursive: true });
    writeFileSync(abs, content);
  }
  return { dir: base, id, root };
}

function fixture(): { base: string; index: KnowledgeIndex; cleanup(): void } {
  const base = mkdtempSync(join(tmpdir(), 'devweft-knowledge-'));
  const projects = new Map<string, string>();
  const index = createKnowledgeIndex({
    dataRoot: join(base, 'data'),
    projectRoot: (id) => projects.get(id),
  });
  return {
    base,
    index,
    cleanup() {
      index.close();
      rmSync(base, { recursive: true, force: true });
    },
  };
}

test('per-project isolation: cross-project term is not leaked (scenario: Cross-project term is not leaked)', () => {
  const { base, index, cleanup } = fixture();
  try {
    const a = makeProject(base, 'proj-a', { 'a.md': 'alpha apple orchard notes' });
    const b = makeProject(base, 'proj-b', { 'b.md': 'only zebracorn lives here' });
    // Register roots through a fresh index bound to both projects.
    index.close();
    const idx = createKnowledgeIndex({
      dataRoot: join(base, 'data'),
      projectRoot: (id) => (id === a.id ? a.root : id === b.id ? b.root : undefined),
    });
    try {
      idx.sync(a.id);
      idx.sync(b.id);
      assert.deepEqual(idx.search({ projectId: a.id, query: 'zebracorn' }), []);
      assert.equal(idx.search({ projectId: b.id, query: 'zebracorn' }).length, 1);
      assert.deepEqual(idx.search({ projectId: b.id, query: 'orchard' }), []);
    } finally {
      idx.close();
    }
  } finally {
    cleanup();
  }
});

test('each project has its own index file (scenario: Index lives apart from the store)', () => {
  const { base, index, cleanup } = fixture();
  try {
    const a = makeProject(base, 'proj-x', { 'a.md': 'body text' });
    index.close();
    const idx = createKnowledgeIndex({
      dataRoot: join(base, 'data'),
      projectRoot: (id) => (id === a.id ? a.root : undefined),
    });
    try {
      idx.sync(a.id);
      const dataRoot = join(base, 'data');
      const projectsDir = join(dataRoot, 'projects');
      const segments = readdirSync(projectsDir);
      assert.equal(segments.length, 1);
      const segmentDir = join(projectsDir, segments[0] ?? '');
      assert.equal(statSync(segmentDir).isDirectory(), true);
      assert.ok(existsSync(join(segmentDir, 'knowledge.db')));
    } finally {
      idx.close();
    }
  } finally {
    cleanup();
  }
});

test('deleting the index file does not affect the main store path (scenario: Index lives apart from the store)', () => {
  const { base, index, cleanup } = fixture();
  try {
    const a = makeProject(base, 'proj-y', { 'a.md': 'searchable body' });
    const mainStore = join(base, 'devweft.db');
    writeFileSync(mainStore, 'main store bytes stay untouched');
    index.close();
    const idx = createKnowledgeIndex({
      dataRoot: join(base, 'data'),
      projectRoot: (id) => (id === a.id ? a.root : undefined),
    });
    try {
      idx.sync(a.id);
      const counts = idx.rebuild(a.id);
      assert.equal(counts.added, 1);
      assert.equal(readFileSync(mainStore, 'utf8'), 'main store bytes stay untouched');
    } finally {
      idx.close();
    }
  } finally {
    cleanup();
  }
});

test('corrupt index is rebuilt before search (scenario: Corrupt index file is detected)', () => {
  const reports: string[] = [];
  const base = mkdtempSync(join(tmpdir(), 'devweft-knowledge-'));
  const root = join(base, 'proj');
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, 'a.md'), 'recoverable zebraterm content');
  const idx = createKnowledgeIndex({
    dataRoot: join(base, 'data'),
    projectRoot: () => root,
    onCorrupt: (_id, message) => reports.push(message),
  });
  try {
    idx.sync('proj-corrupt');
    assert.equal(idx.search({ projectId: 'proj-corrupt', query: 'zebraterm' }).length, 1);
    idx.close();

    // Corrupt the file on disk, then reopen through a fresh index.
    const projectsDir = join(base, 'data', 'projects');
    const segment = readdirSync(projectsDir)[0] ?? '';
    writeFileSync(join(projectsDir, segment, 'knowledge.db'), 'garbage not sqlite');
    const idx2 = createKnowledgeIndex({
      dataRoot: join(base, 'data'),
      projectRoot: () => root,
      onCorrupt: (_id, message) => reports.push(message),
    });
    try {
      // First search triggers open + corruption recovery + rebuild from source.
      const hits = idx2.search({ projectId: 'proj-corrupt', query: 'zebraterm' });
      assert.equal(hits.length, 1);
      assert.ok(reports.length >= 1);
    } finally {
      idx2.close();
    }
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('unknown project sync throws KnowledgeError', () => {
  const { base, index, cleanup } = fixture();
  try {
    assert.throws(() => index.sync('nope'), /unknown project/);
    assert.throws(() => index.rebuild('nope'), /unknown project/);
  } finally {
    cleanup();
  }
});

test('search and sync after close behave predictably', () => {
  const { base, index, cleanup } = fixture();
  try {
    const a = makeProject(base, 'proj-z', { 'a.md': 'body' });
    index.close();
    const idx = createKnowledgeIndex({
      dataRoot: join(base, 'data'),
      projectRoot: (id) => (id === a.id ? a.root : undefined),
    });
    idx.sync(a.id);
    idx.close();
    assert.throws(() => idx.search({ projectId: a.id, query: 'body' }), /closed/);
    assert.throws(() => idx.sync(a.id), /closed/);
    idx.close(); // idempotent
  } finally {
    cleanup();
  }
});
