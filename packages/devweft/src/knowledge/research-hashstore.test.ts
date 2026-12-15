// Research artefact hash store (project-research-artifacts tasks 3.1+3.2,
// test-evidence delta + knowledge-index delta D4/D5; ADR-025, ADR-026):
// artefacts are stored by SHA-256 content hash with licence and provenance,
// identical content is stored once with every provenance record naming it,
// every version stays addressable by its exact hash (links pinned), a
// tampered artefact fails verification, and a refused import (oversized,
// executable, secret-pattern or path-escaping) leaves no artefact bytes,
// version, hash record or index row behind. Tests run through the
// KnowledgeIndex port against a real per-project index file and a real
// hash-keyed byte store; no network, no mock store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createKnowledgeIndex } from './index.ts';
import type { KnowledgeIndex } from './index.ts';
import { projectSegment } from './indexfile.ts';

interface Fixture {
  dir: string;
  dataRoot: string;
  projectDir: string;
  projectId: string;
  index: KnowledgeIndex;
  write(rel: string, content: string | Buffer): void;
  artefactDir(): string;
  storedArtefacts(): string[];
}

function makeFixture(extra: { now?: () => string } = {}): Fixture {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-research-hash-'));
  const dataRoot = join(dir, 'data');
  const projectDir = join(dir, 'project');
  mkdirSync(projectDir, { recursive: true });
  const projectId = 'proj-hashstore';
  const index = createKnowledgeIndex({
    dataRoot,
    projectRoot: (id) => (id === projectId ? projectDir : undefined),
    ...(extra.now ? { now: extra.now } : {}),
  });
  const artefactDir = (): string =>
    join(dataRoot, 'projects', projectSegment(projectId), 'research');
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
    artefactDir,
    storedArtefacts() {
      const dirPath = artefactDir();
      return existsSync(dirPath) ? readdirSync(dirPath).sort() : [];
    },
  };
}

function cleanup(f: Fixture): void {
  f.index.close();
  rmSync(f.dir, { recursive: true, force: true });
}

function sha256Hex(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

const LABELS_A = {
  source: 'field interview A',
  date: '2026-11-02',
  confidence: 'high',
  assumptions: 'speakers are representative',
  licence: 'CC-BY-4.0',
} as const;

const LABELS_B = {
  source: 'field interview B (same content)',
  date: '2026-11-03',
  confidence: 'medium',
  assumptions: 'independent corroboration',
  licence: 'MIT',
} as const;

// ─── 3.1: hash + licence/provenance ─────────────────────────────────────────

test('import returns its SHA-256 hash, licence, provenance and verification state (scenario: Import returns its hash, licence and provenance)', () => {
  const f = makeFixture({ now: () => '2026-12-15T10:00:00.000Z' });
  try {
    const body = 'hashlicence900 body text';
    f.write('notes/interview.md', body);
    const res = f.index.importResearch({ projectId: f.projectId, path: 'notes/interview.md', labels: LABELS_A });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.hash, sha256Hex(Buffer.from(body, 'utf8')));
    assert.match(res.hash, /^[0-9a-f]{64}$/);
    assert.equal(res.labels.licence, 'CC-BY-4.0');
    assert.equal(res.labels.source, LABELS_A.source);
    assert.equal(res.labels.date, LABELS_A.date);
    assert.equal(res.labels.verification, 'unverified');
    // Licence and provenance travel with search hits too.
    const hits = f.index.search({ projectId: f.projectId, query: 'hashlicence900' });
    assert.equal(hits.length, 1);
    assert.equal(hits[0]?.research?.licence, 'CC-BY-4.0');
    assert.equal(hits[0]?.research?.source, LABELS_A.source);
    assert.equal(hits[0]?.research?.verification, 'unverified');
    // The bytes are stored under the exact content hash.
    const stored = readFileSync(join(f.artefactDir(), res.hash));
    assert.equal(stored.toString('utf8'), body);
  } finally {
    cleanup(f);
  }
});

test('import without a licence is refused and stores nothing (scenario: Import returns its hash, licence and provenance)', () => {
  const f = makeFixture();
  try {
    f.write('notes/note.md', 'licenceless900 body');
    const { licence: _dropped, ...withoutLicence } = LABELS_A;
    const res = f.index.importResearch({
      projectId: f.projectId,
      path: 'notes/note.md',
      labels: withoutLicence as never,
    });
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.match(res.reason, /licence/);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'licenceless900' }), []);
    assert.deepEqual(f.storedArtefacts(), []);
  } finally {
    cleanup(f);
  }
});

// ─── 3.1: dedup — one artefact, both provenance records ─────────────────────

test('identical content imported twice is one stored artefact with both provenance records (scenario: Identical content is stored once)', () => {
  const f = makeFixture();
  try {
    const body = 'dedupmarker901 shared body';
    f.write('notes/first.md', body);
    f.write('notes/second.md', body);
    const first = f.index.importResearch({ projectId: f.projectId, path: 'notes/first.md', labels: LABELS_A });
    const second = f.index.importResearch({ projectId: f.projectId, path: 'notes/second.md', labels: LABELS_B });
    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    if (!first.ok || !second.ok) return;
    assert.equal(second.hash, first.hash);
    assert.equal(first.labels.source, LABELS_A.source);
    assert.equal(second.labels.source, LABELS_B.source);
    // Exactly one stored artefact file holds the content.
    assert.deepEqual(f.storedArtefacts(), [first.hash]);
    // Both provenance records name the same hash / artefact.
    assert.deepEqual(f.index.readArtefact({ projectId: f.projectId, hash: first.hash })?.toString('utf8'), body);
    const hits = f.index.search({ projectId: f.projectId, query: 'dedupmarker901' });
    assert.equal(hits.length, 2);
    assert.equal(byPath(hits, 'notes/first.md').research?.source, LABELS_A.source);
    assert.equal(byPath(hits, 'notes/first.md').research?.licence, 'CC-BY-4.0');
    assert.equal(byPath(hits, 'notes/second.md').research?.source, LABELS_B.source);
    assert.equal(byPath(hits, 'notes/second.md').research?.licence, 'MIT');
  } finally {
    cleanup(f);
  }
});

function byPath(
  hits: Array<{ path: string; research?: { source: string; licence?: string } }>,
  path: string,
): { path: string; research?: { source: string; licence?: string } } {
  const hit = hits.find((h) => h.path === path);
  assert.ok(hit !== undefined, `expected a hit for ${path}`);
  return hit;
}

// ─── 3.1: retained versions, pinned links ───────────────────────────────────

test('changed version of the same filename is stored separately and the first version stays addressable (scenario: Links stay pinned to the cited version)', () => {
  const f = makeFixture();
  try {
    const v1 = 'pinnedmarker902 first version body';
    const v2 = 'pinnedmarker902 second version body, revised';
    f.write('notes/note.md', v1);
    const first = f.index.importResearch({ projectId: f.projectId, path: 'notes/note.md', labels: LABELS_A });
    assert.equal(first.ok, true);
    if (!first.ok) return;
    // A caller pins the link to this exact hash (the version it cites).
    const pinnedHash = first.hash;

    f.write('notes/note.md', v2);
    const second = f.index.importResearch({
      projectId: f.projectId,
      path: 'notes/note.md',
      labels: { ...LABELS_B, source: 'revised note, same filename' },
    });
    assert.equal(second.ok, true);
    if (!second.ok) return;
    assert.notEqual(second.hash, pinnedHash);
    assert.equal(second.hash, sha256Hex(Buffer.from(v2, 'utf8')));

    // The pinned link still resolves to the FIRST version by its exact hash.
    assert.equal(
      f.index.readArtefact({ projectId: f.projectId, hash: pinnedHash })?.toString('utf8'),
      v1,
    );
    // And the new version is stored separately, both retained.
    assert.equal(
      f.index.readArtefact({ projectId: f.projectId, hash: second.hash })?.toString('utf8'),
      v2,
    );
    assert.deepEqual(f.storedArtefacts(), [pinnedHash, second.hash].sort());
    // Re-importing the old bytes again re-addresses the first hash exactly.
    f.write('notes/note.md', v1);
    const again = f.index.importResearch({ projectId: f.projectId, path: 'notes/note.md', labels: LABELS_A });
    assert.equal(again.ok, true);
    if (!again.ok) return;
    assert.equal(again.hash, pinnedHash);
    assert.equal(
      f.index.readArtefact({ projectId: f.projectId, hash: pinnedHash })?.toString('utf8'),
      v1,
    );
  } finally {
    cleanup(f);
  }
});

// ─── 3.1: tamper mismatch ───────────────────────────────────────────────────

test('tampered artefact fails verification and is not accepted as the recorded artefact (scenario: Tampered artefact fails verification)', () => {
  const f = makeFixture();
  try {
    const body = 'tampermarker903 body';
    f.write('notes/note.md', body);
    const res = f.index.importResearch({ projectId: f.projectId, path: 'notes/note.md', labels: LABELS_A });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    // Untampered: verification passes and bytes read back.
    assert.deepEqual(f.index.verifyArtefact({ projectId: f.projectId, hash: res.hash }), {
      status: 'ok',
      hash: res.hash,
    });
    assert.equal(f.index.readArtefact({ projectId: f.projectId, hash: res.hash })?.toString('utf8'), body);

    // Alter the stored bytes behind the hash address.
    writeFileSync(join(f.artefactDir(), res.hash), 'tampered body replacing the original');
    const verdict = f.index.verifyArtefact({ projectId: f.projectId, hash: res.hash });
    assert.equal(verdict.status, 'tampered');
    assert.equal(verdict.hash, res.hash);
    if (verdict.status !== 'tampered') return;
    assert.equal(verdict.actualHash, sha256Hex(Buffer.from('tampered body replacing the original', 'utf8')));
    assert.notEqual(verdict.actualHash, res.hash);
    // The tampered file is NOT accepted as the recorded artefact.
    assert.equal(f.index.readArtefact({ projectId: f.projectId, hash: res.hash }), null);
  } finally {
    cleanup(f);
  }
});

test('verifying an unknown hash reports missing without leaking another project (scenario: Tampered artefact fails verification)', () => {
  const f = makeFixture();
  try {
    const verdict = f.index.verifyArtefact({ projectId: f.projectId, hash: 'a'.repeat(64) });
    assert.deepEqual(verdict, { status: 'missing', hash: 'a'.repeat(64) });
    const otherProject = f.index.verifyArtefact({ projectId: 'no-such-project', hash: 'a'.repeat(64) });
    assert.deepEqual(otherProject, { status: 'missing', hash: 'a'.repeat(64) });
  } finally {
    cleanup(f);
  }
});

// ─── 3.2: reject-before-store leaves nothing behind ─────────────────────────

function assertNothingStored(
  f: Fixture,
  storedHashOfRefusedContent: string,
  marker: string,
): void {
  // No artefact bytes under the would-be hash…
  assert.equal(existsSync(join(f.artefactDir(), storedHashOfRefusedContent)), false);
  // …no version or byte file at all in the artefact store…
  assert.deepEqual(f.storedArtefacts(), []);
  // …no hash record: the hash reads nothing and verifies missing…
  assert.equal(f.index.readArtefact({ projectId: f.projectId, hash: storedHashOfRefusedContent }), null);
  assert.deepEqual(f.index.verifyArtefact({ projectId: f.projectId, hash: storedHashOfRefusedContent }), {
    status: 'missing',
    hash: storedHashOfRefusedContent,
  });
  // …and no index row: the marker returns no search result.
  assert.deepEqual(f.index.search({ projectId: f.projectId, query: marker }), []);
}

test('oversized import is refused whole and stores nothing (scenario: Oversized import is refused whole; task 3.2)', () => {
  const f = makeFixture();
  try {
    const over = Buffer.concat([Buffer.from('oversizehashmarker\n'), Buffer.alloc(512 * 1024, 'x')]);
    f.write('notes/big.md', over);
    const refusedHash = sha256Hex(over);
    const res = f.index.importResearch({ projectId: f.projectId, path: 'notes/big.md', labels: LABELS_A });
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.match(res.reason, /oversiz|size|512/i);
    assertNothingStored(f, refusedHash, 'oversizehashmarker');
  } finally {
    cleanup(f);
  }
});

test('executable import is refused before store and stores nothing (scenario: Unsafe import leaves nothing behind; task 3.2)', () => {
  const f = makeFixture();
  try {
    const script = '#!/bin/sh\necho exechashmarker\n';
    f.write('scripts/run.sh', script);
    const binary = 'MZbinaryhashmarker';
    f.write('bin/tool.exe', binary);
    for (const path of ['scripts/run.sh', 'bin/tool.exe'] as const) {
      const res = f.index.importResearch({ projectId: f.projectId, path, labels: LABELS_A });
      assert.equal(res.ok, false, path);
      if (res.ok) continue;
      assert.match(res.reason, /executable/i, path);
    }
    assertNothingStored(f, sha256Hex(Buffer.from(script, 'utf8')), 'exechashmarker');
    assert.equal(
      existsSync(join(f.artefactDir(), sha256Hex(Buffer.from(binary, 'utf8')))),
      false,
    );
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'binaryhashmarker' }), []);
  } finally {
    cleanup(f);
  }
});

test('secret-pattern import is refused before store and stores nothing (scenario: Unsafe import leaves nothing behind; task 3.2)', () => {
  const f = makeFixture();
  try {
    const secretBody = 'token sk-abcdefghij123456 shown secretscanmarker';
    f.write('notes/keys.md', secretBody);
    const res = f.index.importResearch({ projectId: f.projectId, path: 'notes/keys.md', labels: LABELS_A });
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.match(res.reason, /secret/i);
    assertNothingStored(f, sha256Hex(Buffer.from(secretBody, 'utf8')), 'secretscanmarker');

    f.write('certs/server.pem', 'pemhashmarker');
    f.write('.env.local', 'envhashmarker=1');
    const pemRefused = f.index.importResearch({ projectId: f.projectId, path: 'certs/server.pem', labels: LABELS_A });
    assert.equal(pemRefused.ok, false);
    const envRefused = f.index.importResearch({ projectId: f.projectId, path: '.env.local', labels: LABELS_A });
    assert.equal(envRefused.ok, false);
    assert.deepEqual(f.storedArtefacts(), []);
  } finally {
    cleanup(f);
  }
});

test('path-escaping import is refused before store and stores nothing (task 3.2)', () => {
  const f = makeFixture();
  try {
    f.write('notes/keep.md', 'escaperefusedmarker body');
    // A real file outside the project that the escape would target.
    const outsideBody = 'outsidehashmarker secret body';
    writeFileSync(join(f.dir, 'outside.md'), outsideBody);
    const refusedHash = sha256Hex(Buffer.from(outsideBody, 'utf8'));
    for (const badPath of [
      '../outside.md',
      'notes/../../outside.md',
      'notes/%2e%2e/%2e%2e/outside.md',
      '/etc/passwd',
      'notes/..\\outside.md',
    ]) {
      const res = f.index.importResearch({ projectId: f.projectId, path: badPath, labels: LABELS_A });
      assert.equal(res.ok, false, badPath);
      if (res.ok) continue;
      assert.match(res.reason, /escap|absolute|outside|project|valid/i, badPath);
    }
    // Nothing stored: no `<hash>` file, no index row for the outside marker.
    assert.deepEqual(f.storedArtefacts(), []);
    assert.equal(existsSync(join(f.artefactDir(), refusedHash)), false);
    assert.equal(f.index.readArtefact({ projectId: f.projectId, hash: refusedHash }), null);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'outsidehashmarker' }), []);
  } finally {
    cleanup(f);
  }
});

test('symlink escaping the project is refused and stores nothing (task 3.2)', () => {
  const f = makeFixture();
  try {
    const outsideBody = 'symlinkescapehashmarker body';
    writeFileSync(join(f.dir, 'outside-secret.md'), outsideBody);
    // Project-internal symlink whose real target is outside the root.
    symlinkSync(join(f.dir, 'outside-secret.md'), join(f.projectDir, 'notes-link.md'));
    const res = f.index.importResearch({ projectId: f.projectId, path: 'notes-link.md', labels: LABELS_A });
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.match(res.reason, /escap|outside|project/i);
    assertNothingStored(f, sha256Hex(Buffer.from(outsideBody, 'utf8')), 'symlinkescapehashmarker');
  } finally {
    cleanup(f);
  }
});

test('a refused import after a successful one leaves the stored artefact untouched (task 3.2)', () => {
  const f = makeFixture();
  try {
    const good = 'goodkeepmarker904 body';
    f.write('notes/good.md', good);
    const kept = f.index.importResearch({ projectId: f.projectId, path: 'notes/good.md', labels: LABELS_A });
    assert.equal(kept.ok, true);
    if (!kept.ok) return;

    const badBody = 'token sk-abcdefghij123456 badkeepmarker';
    f.write('notes/bad.md', badBody);
    const refused = f.index.importResearch({ projectId: f.projectId, path: 'notes/bad.md', labels: LABELS_A });
    assert.equal(refused.ok, false);
    // Only the good artefact exists; the refused content left no file.
    assert.deepEqual(f.storedArtefacts(), [kept.hash]);
    assert.equal(
      existsSync(join(f.artefactDir(), sha256Hex(Buffer.from(badBody, 'utf8')))),
      false,
    );
    assert.equal(f.index.readArtefact({ projectId: f.projectId, hash: kept.hash })?.toString('utf8'), good);
    assert.deepEqual(f.index.search({ projectId: f.projectId, query: 'badkeepmarker' }), []);
    assert.equal(f.index.search({ projectId: f.projectId, query: 'goodkeepmarker904' }).length, 1);
  } finally {
    cleanup(f);
  }
});

test('legacy research table without version retention migrates keeping recorded versions (task 3.1)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-research-legacy-'));
  const dataRoot = join(dir, 'data');
  const projectDir = join(dir, 'project');
  mkdirSync(projectDir, { recursive: true });
  const projectId = 'proj-hashstore';
  const segment = projectSegment(projectId);
  const dbDir = join(dataRoot, 'projects', segment);
  mkdirSync(dbDir, { recursive: true });
  const dbPath = join(dbDir, 'knowledge.db');
  const oldBody = 'legacyversion001 body';
  const oldHash = sha256Hex(Buffer.from(oldBody, 'utf8'));
  // A pre-3.1 index file: research keyed by path alone (one version only),
  // labels without a licence field.
  const legacy = new DatabaseSync(dbPath);
  legacy.exec(`
    CREATE TABLE files (path TEXT PRIMARY KEY, kind TEXT NOT NULL, hash TEXT NOT NULL) STRICT;
    CREATE VIRTUAL TABLE words USING fts5(path UNINDEXED, body, tokenize='porter unicode61');
    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
    CREATE TABLE research (path TEXT PRIMARY KEY, hash TEXT NOT NULL, kind TEXT NOT NULL, labels TEXT NOT NULL) STRICT;
  `);
  legacy.prepare('INSERT INTO research(path, hash, kind, labels) VALUES(?, ?, ?, ?)').run(
    'notes/note.md',
    oldHash,
    'doc',
    JSON.stringify({
      source: 'legacy import',
      date: '2026-10-01',
      confidence: 'low',
      assumptions: 'pre-licence record',
      verification: 'unverified',
      importedAt: '2026-10-01T00:00:00.000Z',
    }),
  );
  legacy.close();
  // Stored bytes for the legacy version, as the old store wrote them.
  const artefactDir = join(dbDir, 'research');
  mkdirSync(artefactDir, { recursive: true });
  writeFileSync(join(artefactDir, oldHash), oldBody);

  const index = createKnowledgeIndex({
    dataRoot,
    projectRoot: (id) => (id === projectId ? projectDir : undefined),
  });
  try {
    // The migrated record is still addressable by its exact hash.
    assert.equal(index.readArtefact({ projectId, hash: oldHash })?.toString('utf8'), oldBody);
    // A changed re-import keeps the legacy version retained beside the new one.
    mkdirSync(join(projectDir, 'notes'), { recursive: true });
    writeFileSync(join(projectDir, 'notes', 'note.md'), 'legacyversion002 revised body');
    const res = index.importResearch({ projectId, path: 'notes/note.md', labels: LABELS_A });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.notEqual(res.hash, oldHash);
    assert.equal(index.readArtefact({ projectId, hash: oldHash })?.toString('utf8'), oldBody);
    assert.equal(
      index.readArtefact({ projectId, hash: res.hash })?.toString('utf8'),
      'legacyversion002 revised body',
    );
  } finally {
    index.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
