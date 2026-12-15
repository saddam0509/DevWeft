// Selection-bound export manifest (project-research-artifacts task 4.2,
// learning-paths delta "Export manifest lists only selected artefacts";
// ADR-026, ADR-035; DX-05, design D6): an export manifest lists only the
// artefacts the learner selected, each entry naming its exact version,
// hash, licence and provenance; unselected artefacts appear neither in
// the manifest nor in any exported bytes; an empty selection exports
// nothing. Selection addresses artefacts by exact content hash only
// (4.1 isolation guard applies: another project's hash wins nothing and
// leaks nothing). Tests run through the KnowledgeIndex port against a
// real per-project index file and hash store; no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createKnowledgeIndex } from './index.ts';
import type { KnowledgeIndex } from './index.ts';
import { projectSegment } from './indexfile.ts';

const NOW = '2026-12-15T10:00:00.000Z';
const PROJECT_A = 'proj-export-a';
const PROJECT_B = 'proj-export-b';

function labelsFor(tag: string): Record<string, string> {
  return {
    source: `export source ${tag}`,
    date: '2026-11-0' + tag,
    confidence: 'high',
    assumptions: `export assumptions ${tag}`,
    licence: `LICENCE-${tag}`,
  };
}

interface Fixture {
  dir: string;
  dataRoot: string;
  rootA: string;
  rootB: string;
  index: KnowledgeIndex;
  importTo(which: 'A' | 'B', rel: string, body: string, tag: string): string;
  artefactFiles(which: 'A' | 'B'): string[];
  artefactPath(which: 'A' | 'B', hash: string): string;
}

function makeFixture(): Fixture {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-research-export-'));
  const dataRoot = join(dir, 'data');
  const rootA = join(dir, 'a');
  const rootB = join(dir, 'b');
  mkdirSync(rootA, { recursive: true });
  mkdirSync(rootB, { recursive: true });
  const index = createKnowledgeIndex({
    dataRoot,
    projectRoot: (id) => (id === PROJECT_A ? rootA : id === PROJECT_B ? rootB : undefined),
    now: () => NOW,
  });
  const idOf = (which: 'A' | 'B'): string => (which === 'A' ? PROJECT_A : PROJECT_B);
  const rootOf = (which: 'A' | 'B'): string => (which === 'A' ? rootA : rootB);
  const artefactDirOf = (which: 'A' | 'B'): string =>
    join(dataRoot, 'projects', projectSegment(idOf(which)), 'research');
  return {
    dir,
    dataRoot,
    rootA,
    rootB,
    index,
    importTo(which, rel, body, tag) {
      const abs = join(rootOf(which), rel);
      mkdirSync(join(abs, '..'), { recursive: true });
      writeFileSync(abs, body);
      const res = index.importResearch({
        projectId: idOf(which),
        path: rel,
        labels: labelsFor(tag),
      });
      if (!res.ok) throw new Error(`import failed for ${rel}: ${res.reason}`);
      return res.hash;
    },
    artefactFiles(which) {
      const d = artefactDirOf(which);
      return existsSync(d) ? readdirSync(d).sort() : [];
    },
    artefactPath(which, hash) {
      return join(artefactDirOf(which), hash);
    },
  };
}

function cleanup(f: Fixture): void {
  f.index.close();
  rmSync(f.dir, { recursive: true, force: true });
}

// ─── Scenario: Manifest matches the selection exactly ───────────────────────

test('manifest lists exactly the selected artefacts with version, hash, licence and provenance (scenario: Manifest matches the selection exactly)', () => {
  const f = makeFixture();
  try {
    const hashes: string[] = [];
    for (let i = 1; i <= 5; i += 1) {
      hashes.push(f.importTo('A', `notes/n${i}.md`, `exportselect60${i} body ${i}`, String(i)));
    }
    const selected = [hashes[1] as string, hashes[3] as string];
    const manifest = f.index.exportArtefacts({ projectId: PROJECT_A, hashes: selected });

    assert.equal(manifest.projectId, PROJECT_A);
    assert.deepEqual(
      manifest.entries.map((e) => e.hash).sort(),
      [...selected].sort(),
    );
    // Each entry carries its exact version (= hash), licence and full
    // provenance labels of the cited version.
    for (const entry of manifest.entries) {
      const i = selected.indexOf(entry.hash) === 0 ? 2 : 4;
      assert.equal(entry.version, entry.hash);
      assert.equal(entry.path, `notes/n${i}.md`);
      assert.equal(entry.licence, `LICENCE-${i}`);
      assert.equal(entry.verification, 'unverified');
      assert.deepEqual(entry.labels, {
        ...labelsFor(String(i)),
        verification: 'unverified',
        importedAt: NOW,
      });
    }
    // The three unselected artefacts appear nowhere in the manifest.
    const serialised = JSON.stringify(manifest);
    for (const h of [hashes[0], hashes[2], hashes[4]]) {
      assert.equal(serialised.includes(h as string), false);
    }
    for (const p of ['notes/n1.md', 'notes/n3.md', 'notes/n5.md']) {
      assert.equal(serialised.includes(p), false);
    }
    for (const tag of ['1', '3', '5']) {
      assert.equal(serialised.includes(`LICENCE-${tag}`), false);
      assert.equal(serialised.includes(`exportselect60${tag}`), false);
    }
    // The selected bytes are untouched and still addressable by hash.
    assert.equal(
      f.index.readArtefact({ projectId: PROJECT_A, hash: hashes[1] as string })?.toString('utf8'),
      'exportselect602 body 2',
    );
  } finally {
    cleanup(f);
  }
});

// ─── Scenario: Empty selection exports nothing ──────────────────────────────

test('empty selection exports nothing: no manifest entries and no artefact file written (scenario: Empty selection exports nothing)', () => {
  const f = makeFixture();
  try {
    const h1 = f.importTo('A', 'notes/one.md', 'exportempty601 body one', '1');
    const h2 = f.importTo('A', 'notes/two.md', 'exportempty602 body two', '2');
    const filesBefore = f.artefactFiles('A');
    assert.deepEqual(filesBefore, [h1, h2].sort());

    const manifest = f.index.exportArtefacts({ projectId: PROJECT_A, hashes: [] });
    assert.deepEqual(manifest, { projectId: PROJECT_A, entries: [] });
    // Nothing was written or removed by the export: the store still holds
    // exactly the two imported artefacts, and no export artefact appeared.
    assert.deepEqual(f.artefactFiles('A'), filesBefore);
    const serialised = JSON.stringify(manifest);
    assert.equal(serialised.includes(h1), false);
    assert.equal(serialised.includes(h2), false);
    assert.equal(serialised.includes('notes/one.md'), false);
  } finally {
    cleanup(f);
  }
});

// ─── Determinism and selection hygiene ──────────────────────────────────────

test('manifest is deterministic: selection order and duplicates do not change it (task 4.2)', () => {
  const f = makeFixture();
  try {
    const h1 = f.importTo('A', 'notes/one.md', 'exportdet601 body one', '1');
    const h2 = f.importTo('A', 'notes/two.md', 'exportdet602 body two', '2');
    const forward = f.index.exportArtefacts({ projectId: PROJECT_A, hashes: [h1, h2] });
    const reversed = f.index.exportArtefacts({ projectId: PROJECT_A, hashes: [h2, h1, h2, h1] });
    assert.deepEqual(reversed, forward);
    assert.equal(JSON.stringify(reversed), JSON.stringify(forward));
    // Entries are ordered by hash, independent of the caller's order.
    assert.deepEqual(
      forward.entries.map((e) => e.hash),
      [...forward.entries.map((e) => e.hash)].sort(),
    );
    assert.equal(forward.entries.length, 2);
  } finally {
    cleanup(f);
  }
});

test('only exact recorded hashes are exported: paths, malformed and unknown hashes win nothing (task 4.2)', () => {
  const f = makeFixture();
  try {
    const h1 = f.importTo('A', 'notes/one.md', 'exportexact601 body one', '1');
    const manifest = f.index.exportArtefacts({
      projectId: PROJECT_A,
      hashes: [
        'notes/one.md', // a path is not an address
        '',
        'XYZ',
        h1.slice(0, 63),
        h1.toUpperCase(),
        `${h1} `,
        'a'.repeat(64), // well-formed but never imported here
        h1,
      ],
    });
    assert.deepEqual(
      manifest.entries.map((e) => e.hash),
      [h1],
    );
    // A selection of only refuses yields an empty manifest, never a throw.
    assert.deepEqual(
      f.index.exportArtefacts({ projectId: PROJECT_A, hashes: ['notes/one.md', 'b'.repeat(64)] }),
      { projectId: PROJECT_A, entries: [] },
    );
  } finally {
    cleanup(f);
  }
});

// ─── Exact-version proof: tampered bytes are never exported ─────────────────

test('a selected artefact whose stored bytes were tampered is not exported (task 4.2, exact version)', () => {
  const f = makeFixture();
  try {
    const good = f.importTo('A', 'notes/good.md', 'exporttamper601 good body', '1');
    const bad = f.importTo('A', 'notes/bad.md', 'exporttamper602 bad body', '2');
    writeFileSync(f.artefactPath('A', bad), 'tampered export bytes');

    const manifest = f.index.exportArtefacts({ projectId: PROJECT_A, hashes: [good, bad] });
    assert.deepEqual(
      manifest.entries.map((e) => e.hash),
      [good],
    );
    assert.equal(JSON.stringify(manifest).includes(bad), false);
    assert.equal(JSON.stringify(manifest).includes('notes/bad.md'), false);
  } finally {
    cleanup(f);
  }
});

// ─── Per-project isolation (4.1 guard) ──────────────────────────────────────

test("another project's selected hash exports nothing and leaks nothing (task 4.2 isolation)", () => {
  const f = makeFixture();
  try {
    const bHash = f.importTo('B', 'notes/private-b.md', 'exportprivate701 secret body', 'B');
    const aHash = f.importTo('A', 'notes/public-a.md', 'exportpublic702 body', 'A');

    const manifest = f.index.exportArtefacts({
      projectId: PROJECT_A,
      hashes: [aHash, bHash],
    });
    assert.deepEqual(
      manifest.entries.map((e) => e.hash),
      [aHash],
    );
    const serialised = JSON.stringify(manifest);
    for (const detail of [bHash, 'notes/private-b.md', 'LICENCE-B', 'exportprivate701', 'export source B']) {
      assert.equal(serialised.includes(detail), false, `manifest must not leak ${detail}`);
    }
    // B's own export of the same hash works — the artefact exists, it is
    // simply not A's to export.
    const bManifest = f.index.exportArtefacts({ projectId: PROJECT_B, hashes: [bHash] });
    assert.deepEqual(
      bManifest.entries.map((e) => e.hash),
      [bHash],
    );
    assert.equal(bManifest.entries[0]?.licence, 'LICENCE-B');
  } finally {
    cleanup(f);
  }
});

test('unknown-project selection exports an empty manifest and touches no store (task 4.2 isolation)', () => {
  const f = makeFixture();
  try {
    const bHash = f.importTo('B', 'notes/private-b.md', 'exportprivate801 secret body', 'B');
    const unknownDir = join(f.dataRoot, 'projects', projectSegment('no-such-project'));

    const manifest = f.index.exportArtefacts({
      projectId: 'no-such-project',
      hashes: [bHash],
    });
    assert.deepEqual(manifest.entries, []);
    const serialised = JSON.stringify(manifest);
    for (const detail of [bHash, 'notes/private-b.md', 'LICENCE-B', 'exportprivate801']) {
      assert.equal(serialised.includes(detail), false, `manifest must not leak ${detail}`);
    }
    assert.equal(existsSync(unknownDir), false);
  } finally {
    cleanup(f);
  }
});

// ─── Provenance follows current verification; identical content dedupes ─────

test('manifest provenance shows the current verification state (task 4.2)', () => {
  const f = makeFixture();
  try {
    const hash = f.importTo('A', 'notes/note.md', 'exportver901 body', '9');
    assert.equal(
      f.index.exportArtefacts({ projectId: PROJECT_A, hashes: [hash] }).entries[0]?.verification,
      'unverified',
    );
    assert.equal(
      f.index.setVerification({
        projectId: PROJECT_A,
        path: 'notes/note.md',
        verification: 'learner-verified',
      }),
      true,
    );
    const entry = f.index.exportArtefacts({ projectId: PROJECT_A, hashes: [hash] }).entries[0];
    assert.equal(entry?.verification, 'learner-verified');
    assert.equal(entry?.labels.verification, 'learner-verified');
    assert.equal(entry?.licence, 'LICENCE-9');
  } finally {
    cleanup(f);
  }
});

test('identical content selected once exports one entry under its earliest provenance (task 4.2)', () => {
  const f = makeFixture();
  try {
    const body = 'exportdup001 identical body';
    const first = f.importTo('A', 'notes/first.md', body, '1');
    const second = f.importTo('A', 'notes/second.md', body, '2');
    assert.equal(first, second);

    const manifest = f.index.exportArtefacts({ projectId: PROJECT_A, hashes: [first] });
    assert.equal(manifest.entries.length, 1);
    assert.equal(manifest.entries[0]?.hash, first);
    assert.equal(manifest.entries[0]?.path, 'notes/first.md');
    assert.equal(manifest.entries[0]?.licence, 'LICENCE-1');
    assert.equal(manifest.entries[0]?.labels.source, 'export source 1');
  } finally {
    cleanup(f);
  }
});

// ─── Restart resume ─────────────────────────────────────────────────────────

test('manifest is identical after a restart (close and reopen) (task 4.2)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-research-export-restart-'));
  const dataRoot = join(dir, 'data');
  const projectDir = join(dir, 'project');
  mkdirSync(projectDir, { recursive: true });
  const projectId = 'proj-export-restart';
  writeFileSync(join(projectDir, 'note.md'), 'exportrestart001 body');
  const open = () =>
    createKnowledgeIndex({
      dataRoot,
      projectRoot: (id) => (id === projectId ? projectDir : undefined),
      now: () => NOW,
    });
  const first = open();
  let hash = '';
  let before: string = '';
  try {
    const res = first.importResearch({
      projectId,
      path: 'note.md',
      labels: labelsFor('R'),
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    hash = res.hash;
    before = JSON.stringify(first.exportArtefacts({ projectId, hashes: [hash] }));
  } finally {
    first.close();
  }
  const second = open();
  try {
    assert.equal(JSON.stringify(second.exportArtefacts({ projectId, hashes: [hash] })), before);
    assert.equal(second.readArtefact({ projectId, hash })?.toString('utf8'), 'exportrestart001 body');
  } finally {
    second.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
