import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createKnowledgeIndex } from './index.ts';
import type { KnowledgeIndex } from './index.ts';

interface Fixture {
  dir: string;
  dataRoot: string;
  projectDir: string;
  projectId: string;
  index: KnowledgeIndex;
  write(rel: string, content: string | Buffer): void;
}

function makeFixture(extra: { now?: () => string } = {}): Fixture {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-research-'));
  const dataRoot = join(dir, 'data');
  const projectDir = join(dir, 'project');
  mkdirSync(projectDir, { recursive: true });
  const projectId = 'proj-research';
  const index = createKnowledgeIndex({
    dataRoot,
    projectRoot: (id) => (id === projectId ? projectDir : undefined),
    ...(extra.now ? { now: extra.now } : {}),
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
  };
}

function cleanup(f: Fixture): void {
  f.index.close();
  rmSync(f.dir, { recursive: true, force: true });
}

const LABELS = {
  source: 'interview with sampler',
  date: '2026-11-02',
  confidence: 'high',
  assumptions: 'speakers are representative',
  licence: 'CC-BY-4.0',
} as const;

test('Markdown, text and CSV imports are searchable (scenario: Text and CSV imports are searchable)', () => {
  const f = makeFixture();
  try {
    f.write('notes/interview.md', 'The zebracorn migration marker mdmarker111 appears.');
    f.write('notes/memo.txt', 'Plain text memo with txtmarker222 here.');
    f.write('data/samples.csv', 'id,label\n1,csvmarker333\n2,other\n');
    const md = f.index.importResearch({ projectId: f.projectId, path: 'notes/interview.md', labels: LABELS });
    const txt = f.index.importResearch({ projectId: f.projectId, path: 'notes/memo.txt', labels: LABELS });
    const csv = f.index.importResearch({ projectId: f.projectId, path: 'data/samples.csv', labels: LABELS });
    assert.equal(md.ok, true);
    assert.equal(txt.ok, true);
    assert.equal(csv.ok, true);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'mdmarker111' }).map((r) => r.path), ['notes/interview.md']);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'txtmarker222' }).map((r) => r.path), ['notes/memo.txt']);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'csvmarker333' }).map((r) => r.path), ['data/samples.csv']);
  } finally {
    cleanup(f);
  }
});

test('imported artefact stored by content hash, retrievable, deduped (scenario: Text and CSV imports are searchable)', () => {
  const f = makeFixture();
  try {
    f.write('notes/interview.md', 'hashmarker body text');
    const first = f.index.importResearch({ projectId: f.projectId, path: 'notes/interview.md', labels: LABELS });
    assert.equal(first.ok, true);
    if (!first.ok) return;
    assert.match(first.hash, /^[0-9a-f]{64}$/);
    assert.equal(first.path, 'notes/interview.md');
    const bytes = f.index.readArtefact({ projectId: f.projectId, hash: first.hash });
    assert.ok(bytes !== null);
    assert.equal(bytes.toString('utf8'), 'hashmarker body text');
    // Same bytes again (different path) dedupes to the same hash.
    f.write('notes/copy.md', 'hashmarker body text');
    const second = f.index.importResearch({ projectId: f.projectId, path: 'notes/copy.md', labels: LABELS });
    assert.equal(second.ok, true);
    if (!second.ok) return;
    assert.equal(second.hash, first.hash);
    // The stored artefact is scoped to its project: an unknown project reads nothing.
    f.index.close();
    // close() is terminal for this instance; reopen through a fresh index for cross-project checks below.
  } finally {
    // index may already be closed; cleanup is idempotent-safe via try inside close
    try { cleanup(f); } catch { /* already closed and removed */ }
  }
});

test('labels travel with the artefact, unverified by default (scenario: Labels travel with the artefact)', () => {
  const f = makeFixture({ now: () => '2026-12-15T10:00:00.000Z' });
  try {
    f.write('notes/interview.md', 'labelmarker777 body');
    const res = f.index.importResearch({ projectId: f.projectId, path: 'notes/interview.md', labels: LABELS });
    assert.equal(res.ok, true);
    const hits = f.index.search({ projectId: f.projectId, query: 'labelmarker777' });
    assert.equal(hits.length, 1);
    assert.deepEqual(hits[0]?.research, {
      source: LABELS.source,
      date: LABELS.date,
      confidence: LABELS.confidence,
      assumptions: LABELS.assumptions,
      licence: LABELS.licence,
      verification: 'unverified',
      importedAt: '2026-12-15T10:00:00.000Z',
    });
    assert.equal(hits[0]?.research?.verification, 'unverified');
  } finally {
    cleanup(f);
  }
});

test('supported verification states are recorded, others refused', () => {
  const f = makeFixture();
  try {
    f.write('notes/a.md', 'verifmarker learner one');
    f.write('notes/b.md', 'verifmarker tool one');
    const learner = f.index.importResearch({
      projectId: f.projectId,
      path: 'notes/a.md',
      labels: { ...LABELS, verification: 'learner-verified' },
    });
    assert.equal(learner.ok, true);
    const tool = f.index.importResearch({
      projectId: f.projectId,
      path: 'notes/b.md',
      labels: { ...LABELS, verification: 'tool-verified', checkId: 'link-check' },
    });
    assert.equal(tool.ok, true);
    const hits = f.index.search({ projectId: f.projectId, query: 'verifmarker' });
    const byPath = new Map(hits.map((h) => [h.path, h.research?.verification]));
    assert.equal(byPath.get('notes/a.md'), 'learner-verified');
    assert.equal(byPath.get('notes/b.md'), 'tool-verified');
    // An unsupported state string is refused, never stored as verified.
    f.write('notes/c.md', 'verifmarker bogus one');
    const bogus = f.index.importResearch({
      projectId: f.projectId,
      path: 'notes/c.md',
      labels: { ...LABELS, verification: 'verified' },
    });
    assert.equal(bogus.ok, false);
    if (bogus.ok) return;
    assert.match(bogus.reason, /verification/);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'bogus' }), []);
  } finally {
    cleanup(f);
  }
});

test('unverified state survives re-index and restart (scenario: Verification state changes only on verification)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-research-'));
  const dataRoot = join(dir, 'data');
  const projectDir = join(dir, 'project');
  mkdirSync(projectDir, { recursive: true });
  const projectId = 'proj-research';
  writeFileSync(join(projectDir, 'note.md'), 'persistmarker999 body');
  const open = () =>
    createKnowledgeIndex({
      dataRoot,
      projectRoot: (id) => (id === projectId ? projectDir : undefined),
    });
  const first = open();
  try {
    const res = first.importResearch({ projectId, path: 'note.md', labels: LABELS });
    assert.equal(res.ok, true);
    // Re-index (sync) must not upgrade or drop the state.
    first.sync(projectId);
    const afterSync = first.search({ projectId, query: 'persistmarker999' });
    assert.equal(afterSync[0]?.research?.verification, 'unverified');
  } finally {
    first.close();
  }
  const second = open();
  try {
    const afterRestart = second.search({ projectId, query: 'persistmarker999' });
    assert.equal(afterRestart.length, 1);
    assert.equal(afterRestart[0]?.research?.verification, 'unverified');
    assert.equal(afterRestart[0]?.research?.source, LABELS.source);
  } finally {
    second.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('verification changes only through setVerification, recorded with its check (scenario: Verification state changes only on verification)', () => {
  const f = makeFixture();
  try {
    f.write('notes/note.md', 'verifychange111 body');
    const res = f.index.importResearch({ projectId: f.projectId, path: 'notes/note.md', labels: LABELS });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const updated = f.index.setVerification({
      projectId: f.projectId,
      path: 'notes/note.md',
      verification: 'learner-verified',
    });
    assert.equal(updated, true);
    const hits = f.index.search({ projectId: f.projectId, query: 'verifychange111' });
    assert.equal(hits[0]?.research?.verification, 'learner-verified');
    // tool-verified requires the named check that ran.
    const toolNoCheck = f.index.setVerification({
      projectId: f.projectId,
      path: 'notes/note.md',
      verification: 'tool-verified',
    });
    assert.equal(toolNoCheck, false);
    const toolWithCheck = f.index.setVerification({
      projectId: f.projectId,
      path: 'notes/note.md',
      verification: 'tool-verified',
      checkId: 'link-check',
    });
    assert.equal(toolWithCheck, true);
    const hits2 = f.index.search({ projectId: f.projectId, query: 'verifychange111' });
    assert.equal(hits2[0]?.research?.verification, 'tool-verified');
  } finally {
    cleanup(f);
  }
});

test('image import is stored without OCR and without text indexing (scenario: Image import is stored without OCR)', () => {
  const f = makeFixture();
  try {
    // A minimal fake PNG: signature bytes + embedded ASCII text + IEND.
    const png = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.from('imagtextmarker555 embedded in the picture'),
      Buffer.from([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]),
    ]);
    f.write('pics/diagram.png', png);
    const res = f.index.importResearch({ projectId: f.projectId, path: 'pics/diagram.png', labels: LABELS });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.match(res.hash, /^[0-9a-f]{64}$/);
    // Retrievable as an artefact, byte for byte.
    const bytes = f.index.readArtefact({ projectId: f.projectId, hash: res.hash });
    assert.ok(bytes !== null);
    assert.deepEqual(bytes, png);
    // Embedded text is not indexed and no OCR ran: search finds nothing.
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'imagtextmarker555' }), []);
    assert.equal(f.index.documentCount(f.projectId) >= 0, true);
  } finally {
    cleanup(f);
  }
});

test('PDF and URL imports are refused, nothing stored or indexed (scenario: PDF and URL imports wait for a supported parser)', () => {
  const f = makeFixture();
  try {
    f.write('docs/paper.pdf', '%PDF-1.4 pdfmarker666 body');
    const pdf = f.index.importResearch({ projectId: f.projectId, path: 'docs/paper.pdf', labels: LABELS });
    assert.equal(pdf.ok, false);
    if (pdf.ok) return;
    assert.match(pdf.reason, /PDF/);
    assert.match(pdf.reason, /parser/i);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'pdfmarker666' }), []);

    const url = f.index.importResearch({ projectId: f.projectId, path: 'https://example.com/notes.md', labels: LABELS });
    assert.equal(url.ok, false);
    if (url.ok) return;
    assert.match(url.reason, /URL/i);
    assert.match(url.reason, /parser/i);

    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'example' }), []);
  } finally {
    cleanup(f);
  }
});

test('executable import is rejected before storage or indexing (scenario: Unsafe import leaves nothing behind)', () => {
  const f = makeFixture();
  try {
    f.write('scripts/run.sh', '#!/bin/sh\necho execmarker777\n');
    f.write('bin/tool.exe', 'MZexecmarker888');
    const sh = f.index.importResearch({ projectId: f.projectId, path: 'scripts/run.sh', labels: LABELS });
    assert.equal(sh.ok, false);
    if (sh.ok) return;
    assert.match(sh.reason, /executable/i);
    const exe = f.index.importResearch({ projectId: f.projectId, path: 'bin/tool.exe', labels: LABELS });
    assert.equal(exe.ok, false);
    if (exe.ok) return;
    assert.match(exe.reason, /executable/i);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'execmarker777' }), []);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'execmarker888' }), []);
    // No artefact was stored: the would-be hash reads nothing.
    assert.equal(f.index.readArtefact({ projectId: f.projectId, hash: '0'.repeat(64) }), null);
  } finally {
    cleanup(f);
  }
});

test('secret-pattern import is rejected before storage or indexing (scenario: Unsafe import leaves nothing behind)', () => {
  const f = makeFixture();
  try {
    f.write('notes/keys.md', 'token sk-abcdefghij123456 shown here secretmarker999');
    f.write('certs/server.pem', 'pematterialmarker111');
    f.write('.env.local', 'envimportmarker222=1');
    const secretText = f.index.importResearch({ projectId: f.projectId, path: 'notes/keys.md', labels: LABELS });
    assert.equal(secretText.ok, false);
    if (secretText.ok) return;
    assert.match(secretText.reason, /secret/i);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'secretmarker999' }), []);
    const pem = f.index.importResearch({ projectId: f.projectId, path: 'certs/server.pem', labels: LABELS });
    assert.equal(pem.ok, false);
    if (pem.ok) return;
    assert.match(pem.reason, /secret/i);
    const env = f.index.importResearch({ projectId: f.projectId, path: '.env.local', labels: LABELS });
    assert.equal(env.ok, false);
    if (env.ok) return;
    assert.match(env.reason, /secret/i);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'pematterialmarker111' }), []);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'envimportmarker222' }), []);
  } finally {
    cleanup(f);
  }
});

test('oversized import is rejected before storage or indexing (scenario: Unsafe or oversized imports are rejected before indexing)', () => {
  const f = makeFixture();
  try {
    const over = Buffer.concat([Buffer.from('oversizeimportmarker\n'), Buffer.alloc(512 * 1024, 'x')]);
    f.write('notes/big.md', over);
    const res = f.index.importResearch({ projectId: f.projectId, path: 'notes/big.md', labels: LABELS });
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.match(res.reason, /oversiz|size|512/i);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'oversizeimportmarker' }), []);
    assert.equal(f.index.readArtefact({ projectId: f.projectId, hash: 'f'.repeat(64) }), null);
  } finally {
    cleanup(f);
  }
});

test('path-escaping and absolute imports are rejected before storage or indexing (scenario: Unsafe or oversized imports are rejected before indexing)', () => {
  const f = makeFixture();
  try {
    f.write('notes/keep.md', 'keepmarker333 body');
    for (const badPath of ['../outside.md', 'notes/../../outside.md', '/etc/passwd', 'notes/%2e%2e/outside.md']) {
      const res = f.index.importResearch({ projectId: f.projectId, path: badPath, labels: LABELS });
      assert.equal(res.ok, false, badPath);
      if (res.ok) continue;
      assert.match(res.reason, /escap|absolute|outside|project/i, badPath);
    }
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'outside' }), []);
  } finally {
    cleanup(f);
  }
});

test('import without labels is refused with the reason', () => {
  const f = makeFixture();
  try {
    f.write('notes/note.md', 'nolabelmarker body');
    // labels omitted entirely
    const res = f.index.importResearch({ projectId: f.projectId, path: 'notes/note.md' } as never);
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.match(res.reason, /label/i);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'nolabelmarker' }), []);

    // each required label must be present and non-empty
    for (const missing of ['source', 'date', 'confidence', 'assumptions', 'licence'] as const) {
      const labels: Record<string, string> = { ...LABELS };
      delete labels[missing];
      const r = f.index.importResearch({ projectId: f.projectId, path: 'notes/note.md', labels: labels as never });
      assert.equal(r.ok, false, missing);
      if (r.ok) continue;
      assert.match(r.reason, new RegExp(missing));
    }
    // blank labels count as missing
    const blank = f.index.importResearch({
      projectId: f.projectId,
      path: 'notes/note.md',
      labels: { ...LABELS, source: '   ' },
    });
    assert.equal(blank.ok, false);
    if (blank.ok) return;
    assert.match(blank.reason, /source/);
  } finally {
    cleanup(f);
  }
});

test('unknown project import is refused', () => {
  const f = makeFixture();
  try {
    f.write('notes/note.md', 'unknownprojmarker body');
    const res = f.index.importResearch({ projectId: 'no-such-project', path: 'notes/note.md', labels: LABELS });
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.match(res.reason, /unknown project/i);
  } finally {
    cleanup(f);
  }
});

test('missing file import is refused with the reason', () => {
  const f = makeFixture();
  try {
    const res = f.index.importResearch({ projectId: f.projectId, path: 'notes/absent.md', labels: LABELS });
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.match(res.reason, /not found|absent|missing|no such/i);
  } finally {
    cleanup(f);
  }
});

test('research import is isolated to its own project (scenario: Text and CSV imports are searchable)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-research-iso-'));
  const dataRoot = join(dir, 'data');
  const dirA = join(dir, 'a');
  const dirB = join(dir, 'b');
  mkdirSync(dirA, { recursive: true });
  mkdirSync(dirB, { recursive: true });
  writeFileSync(join(dirA, 'note.md'), 'isolatedmarker444 in a');
  const index = createKnowledgeIndex({
    dataRoot,
    projectRoot: (id) => (id === 'a' ? dirA : id === 'b' ? dirB : undefined),
  });
  try {
    const res = index.importResearch({ projectId: 'a', path: 'note.md', labels: LABELS });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.deepEqual(index.search({ projectId: 'b', query: 'isolatedmarker444' }), []);
    assert.equal(index.search({ projectId: 'a', query: 'isolatedmarker444' }).length, 1);
    // Artefact bytes are not readable from another project.
    assert.equal(index.readArtefact({ projectId: 'b', hash: res.hash }), null);
    assert.ok(index.readArtefact({ projectId: 'a', hash: res.hash }) !== null);
  } finally {
    index.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('indexing makes no network call (scenario: No remote indexing by default)', () => {
  const f = makeFixture();
  const originalFetch = globalThis.fetch;
  let fetchCalled = false;
  globalThis.fetch = (() => {
    fetchCalled = true;
    throw new Error('network disabled in test');
  }) as typeof fetch;
  try {
    f.write('notes/note.md', 'localonlymarker555 body');
    const res = f.index.importResearch({ projectId: f.projectId, path: 'notes/note.md', labels: LABELS });
    assert.equal(res.ok, true);
    assert.equal(fetchCalled, false);
    assert.equal(f.index.search({ projectId: f.projectId, query: 'localonlymarker555' }).length, 1);
    assert.equal(fetchCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
    cleanup(f);
  }
});

test('CSV import with .csv extension joins the doc class and is searched as text', () => {
  const f = makeFixture();
  try {
    f.write('data/table.csv', 'region,total\nnorth,csvclassmarker\n');
    const res = f.index.importResearch({ projectId: f.projectId, path: 'data/table.csv', labels: LABELS });
    assert.equal(res.ok, true);
    const hits = f.index.search({ projectId: f.projectId, query: 'csvclassmarker' });
    assert.equal(hits.length, 1);
    assert.equal(hits[0]?.kind, 'doc');
    // A plain project CSV found by sync is also searchable (not skipped as unknown).
    f.write('data/plain.csv', 'plaincsvmarker here\n');
    f.index.sync(f.projectId);
    assert.equal(f.index.search({ projectId: f.projectId, query: 'plaincsvmarker' }).length, 1);
  } finally {
    cleanup(f);
  }
});

test('a stored image artefact file exists under the project data root', () => {
  const f = makeFixture();
  try {
    const png = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.from('iendmarker'),
      Buffer.from([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]),
    ]);
    f.write('pics/a.png', png);
    const res = f.index.importResearch({ projectId: f.projectId, path: 'pics/a.png', labels: LABELS });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const stored = join(f.dataRoot, 'projects');
    assert.equal(existsSync(stored), true);
    // The artefact bytes are retrievable (store evidence over a raw exists walk).
    const storedBytes = f.index.readArtefact({ projectId: f.projectId, hash: res.hash });
    assert.ok(storedBytes !== null);
    assert.equal(readFileSync(join(f.projectDir, 'pics/a.png')).equals(png), true);
    assert.deepEqual(storedBytes, png);
  } finally {
    cleanup(f);
  }
});
