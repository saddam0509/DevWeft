import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createKnowledgeIndex } from './index.ts';
import type { KnowledgeIndex } from './index.ts';

interface Fixture {
  dir: string;
  projectDir: string;
  projectId: string;
  index: KnowledgeIndex;
}

function makeFixture(trigram: boolean): Fixture {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-search-'));
  const projectDir = join(dir, 'project');
  mkdirSync(projectDir, { recursive: true });
  const projectId = 'proj-search';
  const index = createKnowledgeIndex({
    dataRoot: join(dir, 'data'),
    projectRoot: (id) => (id === projectId ? projectDir : undefined),
    trigram: () => trigram,
  });
  return { dir, projectDir, projectId, index };
}

function write(f: Fixture, rel: string, content: string): void {
  const abs = join(f.projectDir, rel);
  mkdirSync(join(abs, '..'), { recursive: true });
  writeFileSync(abs, content);
}

function cleanup(f: Fixture): void {
  f.index.close();
  rmSync(f.dir, { recursive: true, force: true });
}

test('word search returns ranked contract-shaped results (scenario: Word search without trigram)', () => {
  const f = makeFixture(false);
  try {
    write(f, 'plain.md', 'running water flows downhill');
    write(f, 'jobs.md', 'running running running jobs are done');
    f.index.sync(f.projectId);
    const results = f.index.search({ projectId: f.projectId, query: 'running' });
    assert.equal(results.length, 2);
    for (const r of results) {
      assert.equal(typeof r.path, 'string');
      assert.ok(['doc', 'spec', 'adr', 'task', 'code'].includes(r.kind));
      assert.equal(typeof r.snippet, 'string');
      assert.equal(typeof r.score, 'number');
    }
    // The file with three mentions outranks the one-mention file.
    assert.equal(results[0]?.path, 'jobs.md');
    assert.ok((results[0]?.score ?? 0) > (results[1]?.score ?? 0));
    // Porter stemming: "run" matches "running".
    assert.ok(f.index.search({ projectId: f.projectId, query: 'runs' }).length >= 1);
  } finally {
    cleanup(f);
  }
});

test('trigram finds a mid-identifier fragment (scenario: Trigram finds a substring fragment)', () => {
  const f = makeFixture(true);
  try {
    write(f, 'src/builder.ts', 'export function quokkaResultBuilder() { return 1; }');
    f.index.sync(f.projectId);
    const hits = f.index.search({ projectId: f.projectId, query: 'esultBuild' });
    assert.deepEqual(hits.map((r) => r.path), ['src/builder.ts']);
  } finally {
    cleanup(f);
  }
});

test('limit bounds the result count in score order (scenario: Limit bounds the result count)', () => {
  const f = makeFixture(false);
  try {
    for (let i = 0; i < 5; i += 1) {
      write(f, `doc${i}.md`, `commonterm ${'word '.repeat(i + 1)}`);
    }
    f.index.sync(f.projectId);
    const limited = f.index.search({ projectId: f.projectId, query: 'commonterm', limit: 2 });
    assert.equal(limited.length, 2);
    assert.ok((limited[0]?.score ?? 0) >= (limited[1]?.score ?? 0));
  } finally {
    cleanup(f);
  }
});

test('no match and blank queries return an empty list (scenario: No match returns an empty list)', () => {
  const f = makeFixture(false);
  try {
    write(f, 'a.md', 'some body text');
    f.index.sync(f.projectId);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'absentterm' }), []);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: '   ' }), []);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: '!!!' }), []);
  } finally {
    cleanup(f);
  }
});

test('search before first sync returns empty (scenario: Search before first sync)', () => {
  const f = makeFixture(false);
  try {
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'anything' }), []);
  } finally {
    cleanup(f);
  }
});

test('injection-style query text is parameterised, never executed as SQL', () => {
  const f = makeFixture(false);
  try {
    write(f, 'a.md', 'ordinary body words');
    f.index.sync(f.projectId);
    for (const q of ['" OR 1=1 --', "'; DROP TABLE files; --", 'ordinary" MATCH words']) {
      const results = f.index.search({ projectId: f.projectId, query: q });
      assert.ok(Array.isArray(results));
    }
    // The files table survived: sync still works.
    write(f, 'b.md', 'second body');
    const counts = f.index.sync(f.projectId);
    assert.equal(counts.added, 1);
  } finally {
    cleanup(f);
  }
});
