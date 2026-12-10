import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, chmodSync, readFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createKnowledgeIndex } from './index.ts';
import type { KnowledgeDocument, KnowledgeIndex } from './index.ts';

const CAP = 512 * 1024;

interface Fixture {
  dir: string;
  dataRoot: string;
  projectDir: string;
  projectId: string;
  index: KnowledgeIndex;
  write(rel: string, content: string | Buffer): void;
  remove(rel: string): void;
}

function makeFixture(extra: {
  trigram?: boolean;
  documents?: (projectId: string) => KnowledgeDocument[];
  readFileBytes?: (absolutePath: string) => Buffer;
} = {}): Fixture {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-sync-'));
  const dataRoot = join(dir, 'data');
  const projectDir = join(dir, 'project');
  mkdirSync(projectDir, { recursive: true });
  const projectId = 'proj-sync';
  const index = createKnowledgeIndex({
    dataRoot,
    projectRoot: (id) => (id === projectId ? projectDir : undefined),
    trigram: () => extra.trigram ?? false,
    ...(extra.documents ? { documents: extra.documents } : {}),
    ...(extra.readFileBytes ? { readFileBytes: extra.readFileBytes } : {}),
  });
  return {
    dir,
    dataRoot,
    projectDir,
    projectId,
    index,
    write(rel, content) {
      const abs = join(projectDir, rel);
      mkdirSync(join(abs, '..'), { recursive: true });
      writeFileSync(abs, content);
    },
    remove(rel) {
      rmSync(join(projectDir, rel), { force: true });
    },
  };
}

function cleanup(f: Fixture): void {
  f.index.close();
  rmSync(f.dir, { recursive: true, force: true });
}

test('indexed content classes are searchable by kind (scenario: Indexed classes are searchable)', () => {
  const f = makeFixture();
  try {
    f.write('docs/guide.md', 'The zebracorn migration guide explains ordering.');
    f.write('openspec/specs/thing/spec.md', 'The quokkaflow requirement says behave.');
    f.write('docs/decisions/ADR-099-ZEBRA.md', 'Decision: use the flamingoledger design.');
    f.write('src/widget.ts', 'export function snorkelWidget() { return 1; }');
    f.index.sync(f.projectId);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'zebracorn' }).map((r) => [r.path, r.kind]), [['docs/guide.md', 'doc']]);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'quokkaflow' }).map((r) => [r.path, r.kind]), [['openspec/specs/thing/spec.md', 'spec']]);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'flamingoledger' }).map((r) => [r.path, r.kind]), [['docs/decisions/ADR-099-ZEBRA.md', 'adr']]);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'snorkelWidget' }).map((r) => [r.path, r.kind]), [['src/widget.ts', 'code']]);
  } finally {
    cleanup(f);
  }
});

test('task and run documents supplied by the caller are searchable (scenario: Indexed classes are searchable)', () => {
  const docs: KnowledgeDocument[] = [
    { path: 'task:t-42', kind: 'task', content: 'Task summary mentions wombatbridge refactor.' },
    { path: 'run:r-7', kind: 'code', content: 'Run summary: platypuscache warmed.' },
  ];
  const f = makeFixture({ documents: () => docs });
  try {
    f.write('readme.md', 'plain project readme');
    f.index.sync(f.projectId);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'wombatbridge' }).map((r) => [r.path, r.kind]), [['task:t-42', 'task']]);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'platypuscache' }).map((r) => [r.path, r.kind]), [['run:r-7', 'code']]);
  } finally {
    cleanup(f);
  }
});

test('unknown content is not indexed (scenario: Unknown content is not indexed)', () => {
  const f = makeFixture();
  try {
    f.write('image.png', 'zebracorn bytes');
    f.write('notes.unknown', 'zebracorn too');
    const counts = f.index.sync(f.projectId);
    assert.equal(counts.added, 0);
    assert.equal(counts.skipped, 2);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'zebracorn' }), []);
  } finally {
    cleanup(f);
  }
});

test('unchanged files are skipped with zero counts (scenario: Unchanged files are skipped)', () => {
  const f = makeFixture();
  try {
    f.write('a.md', 'alpha document body');
    f.write('b.ts', 'export const beta = 1;');
    const first = f.index.sync(f.projectId);
    assert.deepEqual(first, { added: 2, updated: 0, removed: 0, skipped: 0 });
    const second = f.index.sync(f.projectId);
    assert.deepEqual(second, { added: 0, updated: 0, removed: 0, skipped: 0 });
    assert.equal(f.index.search({ projectId: f.projectId, query: 'alpha' }).length, 1);
  } finally {
    cleanup(f);
  }
});

test('one edit re-indexes one file (scenario: One edit re-indexes one file)', () => {
  const f = makeFixture();
  try {
    f.write('a.md', 'alpha body');
    f.write('b.md', 'beta body');
    f.index.sync(f.projectId);
    f.write('a.md', 'gamma body');
    const counts = f.index.sync(f.projectId);
    assert.equal(counts.updated, 1);
    assert.equal(counts.added, 0);
    assert.equal(counts.removed, 0);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'gamma' }).map((r) => r.path), ['a.md']);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'alpha' }), []);
  } finally {
    cleanup(f);
  }
});

test('new file is added (scenario: New file is added)', () => {
  const f = makeFixture();
  try {
    f.index.sync(f.projectId);
    f.write('fresh.md', 'brand new zebraterm content');
    const counts = f.index.sync(f.projectId);
    assert.equal(counts.added, 1);
    assert.equal(f.index.search({ projectId: f.projectId, query: 'zebraterm' }).length, 1);
  } finally {
    cleanup(f);
  }
});

test('deleted file leaves the index (scenario: Deleted file leaves the index)', () => {
  const f = makeFixture();
  try {
    f.write('gone.md', 'ephemeral zebraterm here');
    f.index.sync(f.projectId);
    f.remove('gone.md');
    const counts = f.index.sync(f.projectId);
    assert.equal(counts.removed, 1);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'zebraterm' }), []);
  } finally {
    cleanup(f);
  }
});

test('newly excluded file leaves the index counted as removed (scenario: Newly excluded file leaves the index)', () => {
  const f = makeFixture();
  try {
    f.write('notes.md', 'secretish zebraterm content');
    f.index.sync(f.projectId);
    assert.equal(f.index.search({ projectId: f.projectId, query: 'zebraterm' }).length, 1);
    // Rename to a secret-pattern name: the old path is no longer indexable.
    f.remove('notes.md');
    f.write('.env.local', 'zebraterm secret value');
    const counts = f.index.sync(f.projectId);
    assert.equal(counts.removed, 1);
    assert.equal(counts.skipped, 1);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'zebraterm' }), []);
  } finally {
    cleanup(f);
  }
});

test('secret-pattern files are excluded, never read (scenario: Secret-pattern files are excluded)', () => {
  const opens: string[] = [];
  const f = makeFixture({
    readFileBytes: (abs) => {
      opens.push(abs);
      return readFileSync(abs) as Buffer;
    },
  });
  try {
    f.write('.env', 'SECRET_TOKEN=envmarker111 value');
    f.write('server.pem', '-----BEGIN PRIVATE KEY----- pemmarker222');
    f.write('tls/app.key', 'keymarker333 material');
    f.write('ok.md', 'normal document body');
    const counts = f.index.sync(f.projectId);
    assert.equal(counts.added, 1);
    assert.equal(counts.skipped, 3);
    for (const marker of ['envmarker111', 'pemmarker222', 'keymarker333']) {
      assert.deepEqual(f.index.search({ projectId: f.projectId, query: marker }), [], marker);
    }
    // Secret files must never even be opened.
    assert.equal(opens.some((p) => p.endsWith('.env')), false);
    assert.equal(opens.some((p) => p.endsWith('.pem')), false);
    assert.equal(opens.some((p) => p.endsWith('.key')), false);
  } finally {
    cleanup(f);
  }
});

test('.git and dependency folders are excluded (scenario: .git and dependency folders are excluded)', () => {
  const f = makeFixture();
  try {
    f.write('.git/objects/pack.md', 'gitmarker body');
    f.write('node_modules/pkg/index.ts', 'export const nm = "depmarker";');
    f.write('src/ok.ts', 'export const ok = 1;');
    const counts = f.index.sync(f.projectId);
    assert.equal(counts.added, 1);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'gitmarker' }), []);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'depmarker' }), []);
  } finally {
    cleanup(f);
  }
});

test('gitignored files are excluded, nested gitignore honoured (scenario: Gitignored files are excluded)', () => {
  const f = makeFixture();
  try {
    f.write('.gitignore', '*.log\nscratch/\n');
    f.write('debug.log', 'logmarker here');
    f.write('scratch/draft.md', 'scratchmarker here');
    f.write('sub/.gitignore', 'localjunk.md\n');
    f.write('sub/localjunk.md', 'junkmarker here');
    f.write('sub/keep.md', 'keepmarker here');
    const counts = f.index.sync(f.projectId);
    // Only sub/keep.md is indexable; the two .gitignore files themselves are
    // unclassified (skipped), as are the three ignored files.
    assert.equal(counts.added, 1);
    assert.equal(counts.skipped, 5);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'logmarker' }), []);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'scratchmarker' }), []);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'junkmarker' }), []);
    assert.equal(f.index.search({ projectId: f.projectId, query: 'keepmarker' }).length, 1);
  } finally {
    cleanup(f);
  }
});

test('file over the cap is skipped; file at the cap is indexed (scenarios: File over the cap is skipped / File at the cap is indexed)', () => {
  const f = makeFixture();
  try {
    const over = Buffer.concat([Buffer.from('# oversize zebratermover\n'), Buffer.alloc(CAP, 'x')]);
    const prefix = Buffer.from('# atcap zebratermatcap\n');
    const atCap = Buffer.concat([prefix, Buffer.alloc(CAP - prefix.length, 'y')]);
    assert.equal(atCap.length, CAP);
    f.write('over.md', over);
    f.write('atcap.md', atCap);
    const counts = f.index.sync(f.projectId);
    assert.equal(counts.added, 1);
    assert.equal(counts.skipped, 1);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'zebratermover' }), []);
    assert.equal(f.index.search({ projectId: f.projectId, query: 'zebratermatcap' }).length, 1);
  } finally {
    cleanup(f);
  }
});

test('unreadable file is skipped and reported, sync completes (scenario: Unreadable file is skipped)', () => {
  const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;
  if (process.platform === 'win32' || isRoot) {
    // Mode bits do not stop root/Windows from reading; the injected seam is
    // covered by the dedicated seam test below.
    return;
  }
  const f = makeFixture();
  try {
    f.write('locked.md', 'lockedmarker content');
    f.write('open.md', 'openmarker content');
    chmodSync(join(f.projectDir, 'locked.md'), 0o000);
    try {
      const counts = f.index.sync(f.projectId);
      assert.equal(counts.skipped, 1);
      assert.equal(counts.added, 1);
      assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'lockedmarker' }), []);
      assert.equal(f.index.search({ projectId: f.projectId, query: 'openmarker' }).length, 1);
    } finally {
      chmodSync(join(f.projectDir, 'locked.md'), 0o644);
    }
  } finally {
    cleanup(f);
  }
});

test('unreadable file via injected read seam is skipped (scenario: Unreadable file is skipped)', () => {
  const f = makeFixture({
    readFileBytes: (abs) => {
      if (abs.endsWith('locked.md')) throw Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' });
      return readFileSync(abs) as Buffer;
    },
  });
  try {
    f.write('locked.md', 'lockedmarker content');
    f.write('open.md', 'openmarker content');
    const counts = f.index.sync(f.projectId);
    assert.equal(counts.skipped, 1);
    assert.equal(counts.added, 1);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'lockedmarker' }), []);
    assert.equal(f.index.search({ projectId: f.projectId, query: 'openmarker' }).length, 1);
  } finally {
    cleanup(f);
  }
});

test('manual sync reports exact counts (scenario: Manual sync returns counts)', () => {
  const f = makeFixture();
  try {
    f.write('edit.md', 'before editmarker');
    f.write('del.md', 'todelete marker');
    f.index.sync(f.projectId);
    f.write('edit.md', 'after editmarker');
    f.write('new.md', 'fresh newmarker');
    f.remove('del.md');
    f.write('big.md', Buffer.alloc(CAP + 1, 'z'));
    const counts = f.index.sync(f.projectId, { reason: 'manual' });
    assert.deepEqual(counts, { added: 1, updated: 1, removed: 1, skipped: 1 });
  } finally {
    cleanup(f);
  }
});

test('sync accepts reason task-completed and leaves results searchable (scenario: Task completion triggers sync, port half)', () => {
  const f = makeFixture();
  try {
    f.write('work.md', 'completion zebraterm done');
    const counts = f.index.sync(f.projectId, { reason: 'task-completed' });
    assert.equal(counts.added, 1);
    assert.equal(f.index.search({ projectId: f.projectId, query: 'zebraterm' }).length, 1);
  } finally {
    cleanup(f);
  }
});

test('rebuild matches incremental result (scenario: Rebuild matches incremental result)', () => {
  const f = makeFixture();
  try {
    f.write('a.md', 'alpha quokka description here');
    f.write('b.ts', 'export const quokka = 2; // quokka again');
    f.index.sync(f.projectId);
    const queries = ['quokka', 'alpha'];
    const before = queries.map((q) => f.index.search({ projectId: f.projectId, query: q }));
    const counts = f.index.rebuild(f.projectId);
    assert.equal(counts.added, 2);
    const after = queries.map((q) => f.index.search({ projectId: f.projectId, query: q }));
    assert.deepEqual(after, before);
  } finally {
    cleanup(f);
  }
});

test('token shapes in ordinary files are redacted before storage', () => {
  const f = makeFixture();
  try {
    f.write('notes.md', 'docs mention sk-abcdefghij123456 token and normal words');
    f.index.sync(f.projectId);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'abcdefghij123456' }), []);
    const hits = f.index.search({ projectId: f.projectId, query: 'normal' });
    assert.equal(hits.length, 1);
    assert.ok(!(hits[0]?.snippet ?? '').includes('sk-abcdefghij'));
  } finally {
    cleanup(f);
  }
});

test('symlinks: inside links index, outside links and links to secret files never do', { skip: process.platform === 'win32' }, () => {
  const opens: string[] = [];
  const f = makeFixture({ readFileBytes: (abs) => { opens.push(abs); return readFileSync(abs) as Buffer; } });
  try {
    f.write('real.md', 'insidemarker444 body');
    f.write('.env.local', 'SECRET=secretlinkmarker555');
    writeFileSync(join(f.dir, 'outside.md'), 'outsidemarker666 body');
    symlinkSync('real.md', join(f.projectDir, 'alias.md'));
    symlinkSync('.env.local', join(f.projectDir, 'notes.md'));
    symlinkSync(join(f.dir, 'outside.md'), join(f.projectDir, 'escape.md'));
    f.index.sync(f.projectId);
    assert.equal(f.index.search({ projectId: f.projectId, query: 'insidemarker444' }).length >= 1, true);
    for (const marker of ['secretlinkmarker555', 'outsidemarker666']) {
      assert.deepEqual(f.index.search({ projectId: f.projectId, query: marker }), [], marker);
    }
    assert.equal(opens.some((p) => p.endsWith('notes.md') || p.endsWith('escape.md') || p.includes('.env')), false);
  } finally {
    cleanup(f);
  }
});
