// Per-project research admission (project-research-artifacts task 4.1,
// learning-paths delta "Research artefacts stay inside their project";
// ADR-025, QA-24, design D7): a request authorised for project A that asks
// for a research artefact of project B is denied, and the denial leaks
// nothing — no artefact bytes, path, labels, hash verdict detail or owner
// of project B, in a shape indistinguishable from the artefact simply not
// existing in project A. Cross-project search is empty and names no
// artefact of project B. Tests run through the KnowledgeIndex port (the
// existing project-authorisation surface) against real per-project index
// files and hash stores; no network, no mock store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createKnowledgeIndex } from './index.ts';
import type { KnowledgeIndex } from './index.ts';
import { projectSegment } from './indexfile.ts';

interface Fixture {
  dir: string;
  dataRoot: string;
  projectA: string;
  projectB: string;
  index: KnowledgeIndex;
  writeTo(which: 'A' | 'B', rel: string, content: string | Buffer): void;
  importTo(which: 'A' | 'B', rel: string, body: string | Buffer): { ok: true; hash: string } | { ok: false; reason: string };
  artefactFiles(which: 'A' | 'B'): string[];
  artefactPath(which: 'A' | 'B', hash: string): string;
}

const LABELS_A = {
  source: 'project-a source interview',
  date: '2026-11-01',
  confidence: 'high',
  assumptions: 'project-a assumptions',
  licence: 'LICENCE-A-ONLY',
} as const;

const LABELS_B = {
  source: 'project-b source interview',
  date: '2026-11-02',
  confidence: 'low',
  assumptions: 'project-b assumptions',
  licence: 'LICENCE-B-ONLY',
} as const;

const B_PATH = 'notes/private-b.md';
const B_BODY = 'admissionprivate501 secret research body for project b only';
const A_MARKER = 'admissionpublic502';
// Everything that identifies project B's artefact and must never surface
// in a denial issued to project A (or to an unknown project).
const FORBIDDEN_B = [B_PATH, 'project-b source interview', 'LICENCE-B-ONLY', 'admissionprivate501', B_BODY];

function makeFixture(): Fixture {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-research-admission-'));
  const dataRoot = join(dir, 'data');
  const projectA = 'proj-adm-a';
  const projectB = 'proj-adm-b';
  const rootA = join(dir, 'a');
  const rootB = join(dir, 'b');
  mkdirSync(rootA, { recursive: true });
  mkdirSync(rootB, { recursive: true });
  const index = createKnowledgeIndex({
    dataRoot,
    projectRoot: (id) => (id === projectA ? rootA : id === projectB ? rootB : undefined),
    now: () => '2026-12-15T10:00:00.000Z',
  });
  const rootOf = (which: 'A' | 'B'): string => (which === 'A' ? rootA : rootB);
  const idOf = (which: 'A' | 'B'): string => (which === 'A' ? projectA : projectB);
  const artefactDirOf = (which: 'A' | 'B'): string =>
    join(dataRoot, 'projects', projectSegment(idOf(which)), 'research');
  return {
    dir,
    dataRoot,
    projectA,
    projectB,
    index,
    writeTo(which, rel, content) {
      const abs = join(rootOf(which), rel);
      mkdirSync(join(abs, '..'), { recursive: true });
      writeFileSync(abs, content);
    },
    importTo(which, rel, body) {
      this.writeTo(which, rel, body);
      return index.importResearch({
        projectId: idOf(which),
        path: rel,
        labels: which === 'A' ? LABELS_A : LABELS_B,
      });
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

/** Every string reachable in a response value (Buffer bytes decoded). */
function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') {
    out.push(value);
  } else if (Buffer.isBuffer(value)) {
    out.push(value.toString('utf8'));
  } else if (Array.isArray(value)) {
    for (const v of value) collectStrings(v, out);
  } else if (value !== null && typeof value === 'object') {
    for (const v of Object.values(value as Record<string, unknown>)) collectStrings(v, out);
  }
  return out;
}

/** Assert no string of `value` contains any project-B identifying detail. */
function assertNoLeak(label: string, value: unknown, forbidden: string[] = FORBIDDEN_B): void {
  const texts = collectStrings(value);
  for (const detail of forbidden) {
    assert.ok(
      !texts.some((t) => t.includes(detail)),
      `${label} must not leak ${JSON.stringify(detail)}`,
    );
  }
}

// ─── Scenario: Other project's artefact is not readable ─────────────────────

test('cross-project artefact read is denied and leaks nothing (scenario: Other project\'s artefact is not readable)', () => {
  const f = makeFixture();
  try {
    const imported = f.importTo('B', B_PATH, B_BODY);
    assert.equal(imported.ok, true);
    if (!imported.ok) return;
    const bHash = imported.hash;

    // Control: project B reads its own artefact back, byte for byte.
    assert.equal(f.index.readArtefact({ projectId: f.projectB, hash: bHash })?.toString('utf8'), B_BODY);

    // Project A presenting B's exact hash gets nothing — and the denial
    // value carries no trace of B's path, labels or body.
    const denied = f.index.readArtefact({ projectId: f.projectA, hash: bHash });
    assert.equal(denied, null);
    assertNoLeak('cross-project read', denied);
    // Identical to a hash that exists nowhere.
    assert.equal(f.index.readArtefact({ projectId: f.projectA, hash: 'c'.repeat(64) }), null);
    // An unknown project reads nothing either.
    assert.equal(f.index.readArtefact({ projectId: 'no-such-project', hash: bHash }), null);
  } finally {
    cleanup(f);
  }
});

test('cross-project verify is indistinguishable from a missing artefact (scenario: Other project\'s artefact is not readable)', () => {
  const f = makeFixture();
  try {
    const imported = f.importTo('B', B_PATH, B_BODY);
    assert.equal(imported.ok, true);
    if (!imported.ok) return;
    const bHash = imported.hash;

    // Control: B verifies its own artefact ok.
    assert.deepEqual(f.index.verifyArtefact({ projectId: f.projectB, hash: bHash }), {
      status: 'ok',
      hash: bHash,
    });
    // A gets exactly the verdict an artefact that never existed gets: the
    // requested hash echoed back, status missing, no actualHash detail.
    const cross = f.index.verifyArtefact({ projectId: f.projectA, hash: bHash });
    assert.deepEqual(cross, { status: 'missing', hash: bHash });
    const neverExisted = f.index.verifyArtefact({ projectId: f.projectA, hash: 'd'.repeat(64) });
    assert.deepEqual(neverExisted, { status: 'missing', hash: 'd'.repeat(64) });
    assert.deepEqual(Object.keys(cross).sort(), Object.keys(neverExisted).sort());
    assertNoLeak('cross-project verify', cross);
    // Unknown project: same missing shape, same requested hash echo.
    assert.deepEqual(f.index.verifyArtefact({ projectId: 'no-such-project', hash: bHash }), {
      status: 'missing',
      hash: bHash,
    });

    // Even when B's stored bytes are tampered, A's verdict stays the plain
    // missing shape — no `tampered`/`actualHash` oracle for project B.
    writeFileSync(f.artefactPath('B', bHash), 'tampered admission bytes');
    assert.deepEqual(f.index.verifyArtefact({ projectId: f.projectA, hash: bHash }), {
      status: 'missing',
      hash: bHash,
    });
    // Control: B itself now sees the tamper.
    assert.equal(f.index.verifyArtefact({ projectId: f.projectB, hash: bHash }).status, 'tampered');
  } finally {
    cleanup(f);
  }
});

// ─── Scenario: Cross-project search leaks nothing ───────────────────────────

test('cross-project search is empty and names no artefact of the other project (scenario: Cross-project search leaks nothing)', () => {
  const f = makeFixture();
  try {
    const imported = f.importTo('B', B_PATH, B_BODY);
    assert.equal(imported.ok, true);
    if (!imported.ok) return;

    // Control: B finds its own research, with B's labels.
    const ownHits = f.index.search({ projectId: f.projectB, query: 'admissionprivate501' });
    assert.equal(ownHits.length, 1);
    assert.equal(ownHits[0]?.path, B_PATH);
    assert.equal(ownHits[0]?.research?.licence, LABELS_B.licence);

    // A searches B's unique term: empty, and nothing in the (empty) result
    // names B's artefact, path or labels.
    const crossHits = f.index.search({ projectId: f.projectA, query: 'admissionprivate501' });
    assert.deepEqual(crossHits, []);
    assertNoLeak('cross-project search', crossHits);
    // A's own research still searches normally afterwards.
    const aImport = f.importTo('A', 'notes/public-a.md', `${A_MARKER} project a body`);
    assert.equal(aImport.ok, true);
    assert.deepEqual(
      f.index.search({ projectId: f.projectA, query: A_MARKER }).map((r) => r.path),
      ['notes/public-a.md'],
    );
    assert.deepEqual(f.index.search({ projectId: f.projectB, query: A_MARKER }), []);
  } finally {
    cleanup(f);
  }
});

// ─── Denial surface: link / verify-update / import ──────────────────────────

test('cross-project link refusal leaks nothing and creates no link (task 4.1)', () => {
  const f = makeFixture();
  try {
    const imported = f.importTo('B', B_PATH, B_BODY);
    assert.equal(imported.ok, true);
    if (!imported.ok) return;
    const bHash = imported.hash;
    const chapterTarget = { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'discovery' } as const;

    // A tried to link B's artefact into A's chapter: refused, and the
    // refusal names nothing of B — not even the hash that was presented.
    const refused = f.index.linkArtefact({ projectId: f.projectA, hash: bHash, target: chapterTarget });
    assert.equal(refused.ok, false);
    if (refused.ok) return;
    assertNoLeak('cross-project link refusal', refused, [...FORBIDDEN_B, bHash]);
    assert.match(refused.reason, /missing|unknown|not found|no such/i);
    // No link was created on either side.
    assert.deepEqual(f.index.artefactsFor({ projectId: f.projectA, target: chapterTarget }), []);
    assert.deepEqual(f.index.artefactsFor({ projectId: f.projectB, target: chapterTarget }), []);
    // Control: B can link its own artefact.
    assert.equal(f.index.linkArtefact({ projectId: f.projectB, hash: bHash, target: chapterTarget }).ok, true);
    assert.deepEqual(
      f.index.artefactsFor({ projectId: f.projectB, target: chapterTarget }).map((a) => a.hash),
      [bHash],
    );
    assert.deepEqual(f.index.artefactsFor({ projectId: f.projectA, target: chapterTarget }), []);
  } finally {
    cleanup(f);
  }
});

test('cross-project verification update changes nothing in the owning project (task 4.1)', () => {
  const f = makeFixture();
  try {
    const imported = f.importTo('B', B_PATH, B_BODY);
    assert.equal(imported.ok, true);
    if (!imported.ok) return;

    // A tries to mark B's artefact verified (even with a forged check id):
    // refused, and B's record is untouched.
    assert.equal(
      f.index.setVerification({ projectId: f.projectA, path: B_PATH, verification: 'learner-verified' }),
      false,
    );
    assert.equal(
      f.index.setVerification({
        projectId: f.projectA,
        path: B_PATH,
        verification: 'tool-verified',
        checkId: 'forged-check',
      }),
      false,
    );
    const bHits = f.index.search({ projectId: f.projectB, query: 'admissionprivate501' });
    assert.equal(bHits.length, 1);
    assert.equal(bHits[0]?.research?.verification, 'unverified');
    assert.equal(bHits[0]?.research?.source, LABELS_B.source);
    // Control: B's own verification update works.
    assert.equal(
      f.index.setVerification({ projectId: f.projectB, path: B_PATH, verification: 'learner-verified' }),
      true,
    );
    assert.equal(
      f.index.search({ projectId: f.projectB, query: 'admissionprivate501' })[0]?.research?.verification,
      'learner-verified',
    );
  } finally {
    cleanup(f);
  }
});

test('cross-project import refusal creates nothing in the caller\'s project (task 4.1)', () => {
  const f = makeFixture();
  try {
    const imported = f.importTo('B', B_PATH, B_BODY);
    assert.equal(imported.ok, true);
    if (!imported.ok) return;

    // A cannot import its way into B's tree: escaping/absolute paths to
    // B's files are refused before anything is stored or indexed in A.
    // The refusal echoes only the path the caller itself supplied, and is
    // value-identical whether or not the targeted file exists — no
    // existence oracle, and none of B's content, labels or licence.
    const bFileAbs = join(f.dir, 'b', B_PATH);
    const bDetails = [B_BODY, LABELS_B.source, LABELS_B.licence, 'admissionprivate501', imported.hash];
    const refusalOf = (badPath: string): string => {
      const res = f.index.importResearch({ projectId: f.projectA, path: badPath, labels: LABELS_A });
      assert.equal(res.ok, false, badPath);
      if (res.ok) return '';
      assertNoLeak(`cross-project import refusal (${badPath})`, res, bDetails);
      return res.reason.split(badPath).join('<path>');
    };
    const forExisting = refusalOf('../b/notes/private-b.md');
    const forMissing = refusalOf('../b/notes/does-not-exist.md');
    assert.equal(forExisting, forMissing);
    assert.equal(refusalOf(bFileAbs), refusalOf(join(f.dir, 'b', 'notes', 'does-not-exist.md')));
    // Nothing landed in A's store or index.
    assert.deepEqual(f.artefactFiles('A'), []);
    assert.deepEqual(f.index.search({ projectId: f.projectA, query: 'admissionprivate501' }), []);
    // B's artefact is still intact and searchable in B.
    assert.equal(f.index.search({ projectId: f.projectB, query: 'admissionprivate501' }).length, 1);
  } finally {
    cleanup(f);
  }
});

// ─── Unknown projects probe nothing ─────────────────────────────────────────

test('unknown-project reads create no index or store directory (task 4.1)', () => {
  const f = makeFixture();
  try {
    const imported = f.importTo('B', B_PATH, B_BODY);
    assert.equal(imported.ok, true);
    if (!imported.ok) return;
    const bHash = imported.hash;
    const unknownSegmentDir = join(f.dataRoot, 'projects', projectSegment('no-such-project'));

    // Every read surface against an unknown project denies leak-free…
    assert.equal(f.index.readArtefact({ projectId: 'no-such-project', hash: bHash }), null);
    assert.deepEqual(f.index.verifyArtefact({ projectId: 'no-such-project', hash: bHash }), {
      status: 'missing',
      hash: bHash,
    });
    assert.deepEqual(f.index.search({ projectId: 'no-such-project', query: 'admissionprivate501' }), []);
    assert.deepEqual(
      f.index.artefactsFor({
        projectId: 'no-such-project',
        target: { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'discovery' },
      }),
      [],
    );
    assert.equal(
      f.index.setVerification({
        projectId: 'no-such-project',
        path: B_PATH,
        verification: 'learner-verified',
      }),
      false,
    );
    const refused = f.index.linkArtefact({
      projectId: 'no-such-project',
      hash: bHash,
      target: { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'discovery' },
    });
    assert.equal(refused.ok, false);
    assertNoLeak('unknown-project link refusal', refused, [...FORBIDDEN_B, bHash]);
    // …and probing an unknown project touches no store on disk.
    assert.equal(existsSync(unknownSegmentDir), false);
  } finally {
    cleanup(f);
  }
});

// ─── Separate stores: identical content is not a shared artefact ────────────

test('identical content in two projects lives in two separate stores (task 4.1)', () => {
  const f = makeFixture();
  try {
    const sharedBody = 'admissionshared503 identical bytes in both projects';
    const aImport = f.importTo('A', 'notes/shared-a.md', sharedBody);
    const bImport = f.importTo('B', 'notes/shared-b.md', sharedBody);
    assert.equal(aImport.ok, true);
    assert.equal(bImport.ok, true);
    if (!aImport.ok || !bImport.ok) return;
    // Content addressing gives the same hash value — derivable from bytes
    // the caller already holds — but the stored bytes are per-project.
    assert.equal(aImport.hash, bImport.hash);
    assert.deepEqual(f.artefactFiles('A'), [aImport.hash]);
    assert.deepEqual(f.artefactFiles('B'), [bImport.hash]);
    assert.equal(f.index.readArtefact({ projectId: f.projectA, hash: aImport.hash })?.toString('utf8'), sharedBody);
    assert.equal(f.index.readArtefact({ projectId: f.projectB, hash: bImport.hash })?.toString('utf8'), sharedBody);
    // …and the shared hash is still unknown to a third (unknown) project.
    assert.equal(f.index.readArtefact({ projectId: 'no-such-project', hash: aImport.hash }), null);
  } finally {
    cleanup(f);
  }
});
