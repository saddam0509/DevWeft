// Exact-hash artefact links (project-research-artifacts task 3.3,
// learning-paths delta "Artefacts link by version to tasks, requirements
// and chapters" + test-evidence delta "Artefact versions are retained and
// addressed exactly"; ADR-025, ADR-026): artefacts link by exact
// version/hash to tasks, requirements and mission chapters; a chapter
// lists exactly its linked artefacts (exact version, hash, licence and
// verification state) and never an unlinked one; a link never follows a
// newer import of the same name. Tests run through the KnowledgeIndex
// port against a real per-project index file and the real hash-keyed
// byte store; no network, no mock store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createKnowledgeIndex } from './index.ts';
import type { KnowledgeIndex } from './index.ts';

interface Fixture {
  dir: string;
  dataRoot: string;
  projectDir: string;
  otherProjectDir: string;
  projectId: string;
  otherProjectId: string;
  index: KnowledgeIndex;
  write(rel: string, content: string | Buffer): void;
  importNote(rel: string, body: string): string;
}

const LABELS = {
  source: 'chapter research interview',
  date: '2026-11-02',
  confidence: 'high',
  assumptions: 'subjects are representative',
  licence: 'CC-BY-4.0',
} as const;

function makeFixture(extra: { now?: () => string } = {}): Fixture {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-research-links-'));
  const dataRoot = join(dir, 'data');
  const projectDir = join(dir, 'project');
  const otherProjectDir = join(dir, 'other-project');
  mkdirSync(projectDir, { recursive: true });
  mkdirSync(otherProjectDir, { recursive: true });
  const projectId = 'proj-links';
  const otherProjectId = 'proj-links-other';
  const index = createKnowledgeIndex({
    dataRoot,
    projectRoot: (id) =>
      id === projectId ? projectDir : id === otherProjectId ? otherProjectDir : undefined,
    ...(extra.now ? { now: extra.now } : {}),
  });
  const write = (rel: string, content: string | Buffer): void => {
    const abs = join(projectDir, rel);
    mkdirSync(join(abs, '..'), { recursive: true });
    writeFileSync(abs, content);
  };
  return {
    dir,
    dataRoot,
    projectDir,
    otherProjectDir,
    projectId,
    otherProjectId,
    index,
    write,
    importNote(rel, body) {
      write(rel, body);
      const res = index.importResearch({ projectId, path: rel, labels: LABELS });
      if (!res.ok) throw new Error(`import failed for ${rel}: ${res.reason}`);
      return res.hash;
    },
  };
}

function cleanup(f: Fixture): void {
  f.index.close();
  rmSync(f.dir, { recursive: true, force: true });
}

// ─── Chapter listing: exactly the linked artefacts ──────────────────────────

test('chapter lists exactly its linked artefacts with version, hash, licence and verification state (scenario: Chapter lists its relied-on artefacts)', () => {
  const f = makeFixture({ now: () => '2026-12-15T10:00:00.000Z' });
  try {
    const citedHash = f.importNote('notes/cited.md', 'linkcite901 cited body');
    assert.equal(
      f.index.linkArtefact({
        projectId: f.projectId,
        hash: citedHash,
        target: { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'discovery' },
      }).ok,
      true,
    );
    const listed = f.index.artefactsFor({
      projectId: f.projectId,
      target: { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'discovery' },
    });
    assert.equal(listed.length, 1);
    assert.deepEqual(listed[0], {
      hash: citedHash,
      path: 'notes/cited.md',
      version: citedHash,
      licence: 'CC-BY-4.0',
      verification: 'unverified',
      labels: {
        source: LABELS.source,
        date: LABELS.date,
        confidence: LABELS.confidence,
        assumptions: LABELS.assumptions,
        licence: 'CC-BY-4.0',
        verification: 'unverified',
        importedAt: '2026-12-15T10:00:00.000Z',
      },
    });
  } finally {
    cleanup(f);
  }
});

test('unlinked artefact is not claimed by the chapter (scenario: Unlinked artefact is not claimed)', () => {
  const f = makeFixture();
  try {
    const citedHash = f.importNote('notes/cited.md', 'linkcite902 cited body');
    const unlinkedHash = f.importNote('notes/unlinked.md', 'linkcite902 unlinked body');
    assert.equal(
      f.index.linkArtefact({
        projectId: f.projectId,
        hash: citedHash,
        target: { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'discovery' },
      }).ok,
      true,
    );
    const listed = f.index.artefactsFor({
      projectId: f.projectId,
      target: { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'discovery' },
    });
    assert.deepEqual(listed.map((a) => a.hash), [citedHash]);
    assert.equal(listed.some((a) => a.hash === unlinkedHash), false);
    // The unlinked artefact still exists in the project — it is simply not
    // claimed as evidence for this chapter.
    assert.ok(f.index.readArtefact({ projectId: f.projectId, hash: unlinkedHash }) !== null);
  } finally {
    cleanup(f);
  }
});

test('a chapter with no links lists nothing, and links never leak across chapters (scenario: Unlinked artefact is not claimed)', () => {
  const f = makeFixture();
  try {
    const hash = f.importNote('notes/note.md', 'linkcite903 body');
    assert.deepEqual(
      f.index.artefactsFor({
        projectId: f.projectId,
        target: { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'discovery' },
      }),
      [],
    );
    assert.equal(
      f.index.linkArtefact({
        projectId: f.projectId,
        hash,
        target: { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'design' },
      }).ok,
      true,
    );
    assert.deepEqual(
      f.index.artefactsFor({
        projectId: f.projectId,
        target: { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'discovery' },
      }),
      [],
    );
    assert.deepEqual(
      f.index
        .artefactsFor({
          projectId: f.projectId,
          target: { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'design' },
        })
        .map((a) => a.hash),
      [hash],
    );
    // A different mission's chapter with the same id is a different target.
    assert.deepEqual(
      f.index.artefactsFor({
        projectId: f.projectId,
        target: { kind: 'chapter', missionId: 'other-mission', chapterId: 'design' },
      }),
      [],
    );
  } finally {
    cleanup(f);
  }
});

// ─── Task and requirement links ─────────────────────────────────────────────

test('artefacts link by exact hash to tasks and requirements (task 3.3)', () => {
  const f = makeFixture();
  try {
    const hash = f.importNote('notes/evidence.md', 'linkcite904 body');
    assert.equal(
      f.index.linkArtefact({
        projectId: f.projectId,
        hash,
        target: { kind: 'task', taskId: 'task-42' },
      }).ok,
      true,
    );
    assert.equal(
      f.index.linkArtefact({
        projectId: f.projectId,
        hash,
        target: { kind: 'requirement', requirementId: 'DW-026' },
      }).ok,
      true,
    );
    assert.deepEqual(
      f.index.artefactsFor({ projectId: f.projectId, target: { kind: 'task', taskId: 'task-42' } }).map((a) => a.hash),
      [hash],
    );
    assert.deepEqual(
      f.index
        .artefactsFor({ projectId: f.projectId, target: { kind: 'requirement', requirementId: 'DW-026' } })
        .map((a) => a.hash),
      [hash],
    );
    // Unrelated targets list nothing.
    assert.deepEqual(
      f.index.artefactsFor({ projectId: f.projectId, target: { kind: 'task', taskId: 'task-99' } }),
      [],
    );
    assert.deepEqual(
      f.index.artefactsFor({
        projectId: f.projectId,
        target: { kind: 'requirement', requirementId: 'DW-999' },
      }),
      [],
    );
  } finally {
    cleanup(f);
  }
});

// ─── Pinned links: a newer import never moves a link ────────────────────────

test('links stay pinned to the cited version (scenario: Links stay pinned to the cited version)', () => {
  const f = makeFixture();
  try {
    const v1 = 'linkpin905 first version body';
    const v2 = 'linkpin905 second version body, revised';
    const firstHash = f.importNote('notes/note.md', v1);
    assert.equal(
      f.index.linkArtefact({
        projectId: f.projectId,
        hash: firstHash,
        target: { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'discovery' },
      }).ok,
      true,
    );
    // A changed version of the same filename is imported afterwards.
    const secondHash = f.importNote('notes/note.md', v2);
    assert.notEqual(secondHash, firstHash);
    // The link still resolves to the FIRST version by its exact hash, and
    // the chapter lists only that version — never the newer import.
    const listed = f.index.artefactsFor({
      projectId: f.projectId,
      target: { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'discovery' },
    });
    assert.deepEqual(listed.map((a) => a.hash), [firstHash]);
    assert.equal(
      f.index.readArtefact({ projectId: f.projectId, hash: listed[0]?.hash ?? '' })?.toString('utf8'),
      v1,
    );
    // The new version is stored separately and still addressable.
    assert.equal(f.index.readArtefact({ projectId: f.projectId, hash: secondHash })?.toString('utf8'), v2);
  } finally {
    cleanup(f);
  }
});

test('linking an artefact twice to the same target is idempotent (task 3.3)', () => {
  const f = makeFixture();
  try {
    const hash = f.importNote('notes/note.md', 'linkidem906 body');
    const target = { kind: 'task', taskId: 'task-42' } as const;
    assert.equal(f.index.linkArtefact({ projectId: f.projectId, hash, target }).ok, true);
    assert.equal(f.index.linkArtefact({ projectId: f.projectId, hash, target }).ok, true);
    assert.equal(
      f.index.artefactsFor({ projectId: f.projectId, target }).length,
      1,
    );
  } finally {
    cleanup(f);
  }
});

// ─── Exact-hash addressing only ─────────────────────────────────────────────

test('only an exact stored hash can be linked — paths and unknown hashes are refused (task 3.3)', () => {
  const f = makeFixture();
  try {
    const hash = f.importNote('notes/note.md', 'linkexact907 body');
    const target = { kind: 'task', taskId: 'task-42' } as const;
    // A path is not an address: fuzzy/path links are refused.
    const byPath = f.index.linkArtefact({ projectId: f.projectId, hash: 'notes/note.md', target });
    assert.equal(byPath.ok, false);
    if (byPath.ok) return;
    assert.match(byPath.reason, /hash|exact/i);
    // An unknown (never imported) hash is refused.
    const unknown = f.index.linkArtefact({ projectId: f.projectId, hash: 'a'.repeat(64), target });
    assert.equal(unknown.ok, false);
    if (unknown.ok) return;
    assert.match(unknown.reason, /missing|unknown|not found|no such/i);
    // Malformed hashes are refused too.
    for (const bad of ['', 'XYZ', hash.slice(0, 63), hash.toUpperCase(), `${hash} `]) {
      const res = f.index.linkArtefact({ projectId: f.projectId, hash: bad, target });
      assert.equal(res.ok, false, JSON.stringify(bad));
    }
    // None of the refusals created a link.
    assert.deepEqual(f.index.artefactsFor({ projectId: f.projectId, target }), []);
    // The exact hash still links cleanly.
    assert.equal(f.index.linkArtefact({ projectId: f.projectId, hash, target }).ok, true);
    assert.deepEqual(
      f.index.artefactsFor({ projectId: f.projectId, target }).map((a) => a.hash),
      [hash],
    );
  } finally {
    cleanup(f);
  }
});

test('link targets are validated: blank ids and unknown kinds are refused (task 3.3)', () => {
  const f = makeFixture();
  try {
    const hash = f.importNote('notes/note.md', 'linktgt908 body');
    const refused = [
      f.index.linkArtefact({ projectId: f.projectId, hash, target: { kind: 'task', taskId: '   ' } }),
      f.index.linkArtefact({ projectId: f.projectId, hash, target: { kind: 'requirement', requirementId: '' } }),
      f.index.linkArtefact({
        projectId: f.projectId,
        hash,
        target: { kind: 'chapter', missionId: '', chapterId: 'discovery' },
      }),
      f.index.linkArtefact({
        projectId: f.projectId,
        hash,
        target: { kind: 'chapter', missionId: 'test-mission-001', chapterId: ' ' },
      }),
      f.index.linkArtefact({
        projectId: f.projectId,
        hash,
        target: { kind: 'chapter', missionId: 'test-mission-001' } as never,
      }),
      f.index.linkArtefact({ projectId: f.projectId, hash, target: { kind: 'epic', epicId: 'x' } as never }),
      f.index.linkArtefact({ projectId: f.projectId, hash, target: undefined as never }),
    ];
    for (const res of refused) {
      assert.equal(res.ok, false);
    }
    // Nothing was linked by any refusal.
    assert.deepEqual(
      f.index.artefactsFor({ projectId: f.projectId, target: { kind: 'task', taskId: 'task-42' } }),
      [],
    );
    // Listing with an invalid target returns nothing rather than an error.
    assert.deepEqual(
      f.index.artefactsFor({ projectId: f.projectId, target: { kind: 'task', taskId: ' ' } }),
      [],
    );
    assert.deepEqual(
      f.index.artefactsFor({ projectId: f.projectId, target: { kind: 'epic', epicId: 'x' } as never }),
      [],
    );
  } finally {
    cleanup(f);
  }
});

// ─── Per-project isolation ──────────────────────────────────────────────────

test('links stay inside their project (task 3.3 isolation)', () => {
  const f = makeFixture();
  try {
    const hash = f.importNote('notes/note.md', 'linkiso909 body');
    const target = { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'discovery' } as const;
    assert.equal(f.index.linkArtefact({ projectId: f.projectId, hash, target }).ok, true);
    // The same hash is unknown in the other project: linking it there is
    // refused, and listing there shows nothing — no cross-project leak.
    const cross = f.index.linkArtefact({ projectId: f.otherProjectId, hash, target });
    assert.equal(cross.ok, false);
    if (cross.ok) return;
    assert.match(cross.reason, /missing|unknown|not found|no such/i);
    assert.deepEqual(f.index.artefactsFor({ projectId: f.otherProjectId, target }), []);
    // Unknown projects list nothing and refuse links without naming content.
    assert.deepEqual(f.index.artefactsFor({ projectId: 'no-such-project', target }), []);
    const unknownProject = f.index.linkArtefact({ projectId: 'no-such-project', hash, target });
    assert.equal(unknownProject.ok, false);
    // The own-project link is untouched by the cross-project attempts.
    assert.deepEqual(
      f.index.artefactsFor({ projectId: f.projectId, target }).map((a) => a.hash),
      [hash],
    );
  } finally {
    cleanup(f);
  }
});

// ─── Listing metadata follows verification ──────────────────────────────────

test('a chapter listing shows the current verification state of each linked artefact (task 3.3)', () => {
  const f = makeFixture();
  try {
    const hash = f.importNote('notes/note.md', 'linkver910 body');
    assert.equal(
      f.index.linkArtefact({
        projectId: f.projectId,
        hash,
        target: { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'discovery' },
      }).ok,
      true,
    );
    assert.equal(
      f.index.setVerification({
        projectId: f.projectId,
        path: 'notes/note.md',
        verification: 'learner-verified',
      }),
      true,
    );
    const listed = f.index.artefactsFor({
      projectId: f.projectId,
      target: { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'discovery' },
    });
    assert.equal(listed.length, 1);
    assert.equal(listed[0]?.verification, 'learner-verified');
    assert.equal(listed[0]?.labels.verification, 'learner-verified');
  } finally {
    cleanup(f);
  }
});

// ─── Restart resume ─────────────────────────────────────────────────────────

test('links survive a restart (close and reopen) (task 3.3)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-research-links-restart-'));
  const dataRoot = join(dir, 'data');
  const projectDir = join(dir, 'project');
  mkdirSync(projectDir, { recursive: true });
  const projectId = 'proj-links';
  writeFileSync(join(projectDir, 'note.md'), 'linkrestart911 body');
  const open = () =>
    createKnowledgeIndex({
      dataRoot,
      projectRoot: (id) => (id === projectId ? projectDir : undefined),
    });
  const target = { kind: 'chapter', missionId: 'test-mission-001', chapterId: 'discovery' } as const;
  const first = open();
  let hash = '';
  try {
    const res = first.importResearch({ projectId, path: 'note.md', labels: LABELS });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    hash = res.hash;
    assert.equal(first.linkArtefact({ projectId, hash, target }).ok, true);
  } finally {
    first.close();
  }
  const second = open();
  try {
    assert.deepEqual(
      second.artefactsFor({ projectId, target }).map((a) => a.hash),
      [hash],
    );
    assert.equal(second.readArtefact({ projectId, hash })?.toString('utf8'), 'linkrestart911 body');
  } finally {
    second.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
