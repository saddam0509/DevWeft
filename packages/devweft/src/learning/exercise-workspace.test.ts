// R-Q08a3 task 2.3 (learning-scales-and-comprehension; DW-026/DW-025;
// EDU-06; AC-22; ADR-013/017/026; design D4): exercise workspace copies —
// chosen project code copied into a disposable workspace, explicit learner
// apply for variations, reset discards the workspace only.
// Scenarios proven here against a real project tree:
// - Exercise never touches the project: modify inside the workspace leaves
//   the project byte-identical (hash-asserted over the whole tree).
// - Context comes from real project code: the copy presents the chosen
//   source bytes, and its evidence links back to the copied source hash.
// - Exercise workspace is disposable: reset removes only the workspace;
//   the project and other workspaces are untouched.
// - Apply writes back only the variation diff, and refuses fail-closed
//   when the source changed since the copy (never clobbers newer edits).
// - No writes outside the workspace without apply: traversal paths are
//   refused, and nothing lands outside the disposable root.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createExerciseWorkspaces,
  createMemoryWorkspaceStore,
  treeFingerprint,
} from './exercise-workspace.ts';
import type {
  ExerciseWorkspaceOutcome,
  WorkspaceEvidenceLink,
} from './exercise-workspace.ts';

function okValue<T>(outcome: ExerciseWorkspaceOutcome<T>): T {
  if (outcome.status !== 'ok') {
    assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  }
  return (outcome as { value: T }).value;
}

function scaffold(): { root: string; projectDir: string; workspaceRoot: string } {
  const root = mkdtempSync(join(tmpdir(), 'devweft-exws-'));
  const projectDir = join(root, 'project');
  mkdirSync(join(projectDir, 'src'), { recursive: true });
  writeFileSync(join(projectDir, 'src', 'filter.ts'), 'export const keepLarge = (xs: number[]) => xs.filter((x) => x > 3);\n');
  writeFileSync(join(projectDir, 'src', 'other.ts'), 'export const label = "untouched";\n');
  writeFileSync(join(projectDir, 'README.md'), '# learner project\n');
  return { root, projectDir, workspaceRoot: join(root, 'instances', 'ws-root') };
}

function cleanup(root: string): void {
  rmSync(root, { recursive: true, force: true });
}

test('modify inside the workspace leaves the project byte-identical and links evidence to the source', () => {
  const { root, projectDir, workspaceRoot } = scaffold();
  try {
    const evidence: WorkspaceEvidenceLink[] = [];
    const workspaces = createExerciseWorkspaces({
      workspaceRoot,
      store: createMemoryWorkspaceStore(),
      onEvidence: (link) => evidence.push(link),
    });
    const before = treeFingerprint(projectDir);

    const created = okValue(
      workspaces.createWorkspace({
        workspaceId: 'ex-1',
        sourceDir: projectDir,
        paths: ['src/filter.ts', 'src/other.ts'],
      }),
    );
    assert.equal(created.files.length, 2);
    const link = created.files.find((f) => f.sourceRelPath === 'src/filter.ts');
    assert.ok(link, 'copy record links back to its copied source');
    assert.match(link.sourceSha256, /^[0-9a-f]{64}$/);
    assert.equal(link.sourceSha256, link.copiedSha256);

    // The exercise presents the learner's real code, not a textbook sample.
    const presented = okValue(workspaces.readWorkspaceFile('ex-1', 'src/filter.ts'));
    assert.equal(presented.content, 'export const keepLarge = (xs: number[]) => xs.filter((x) => x > 3);\n');

    // Modify step: only the disposable copy changes.
    okValue(
      workspaces.writeWorkspaceFile(
        'ex-1',
        'src/filter.ts',
        'export const keepLarge = (xs: number[]) => xs.filter((x) => x >= 3);\n',
      ),
    );
    assert.equal(treeFingerprint(projectDir), before, 'project byte-identical after workspace modify');

    const diff = okValue(workspaces.variationDiff('ex-1'));
    assert.deepEqual(diff.modified.map((f) => f.sourceRelPath), ['src/filter.ts']);
    assert.deepEqual(diff.added, []);
    assert.deepEqual(diff.deleted, []);
    const modified = diff.modified[0];
    assert.ok(modified);
    assert.equal(modified.sourceSha256, link.sourceSha256);
    assert.notEqual(modified.copiedSha256, link.sourceSha256);

    // Source-linked evidence was emitted for the copy.
    assert.ok(evidence.some((e) => e.sourceRelPath === 'src/filter.ts' && e.sourceSha256 === link.sourceSha256));
  } finally {
    cleanup(root);
  }
});

test('explicit apply writes back only the variation diff', () => {
  const { root, projectDir, workspaceRoot } = scaffold();
  try {
    const evidence: WorkspaceEvidenceLink[] = [];
    const workspaces = createExerciseWorkspaces({
      workspaceRoot,
      store: createMemoryWorkspaceStore(),
      onEvidence: (link) => evidence.push(link),
    });
    okValue(
      workspaces.createWorkspace({
        workspaceId: 'ex-2',
        sourceDir: projectDir,
        paths: ['src/filter.ts', 'src/other.ts'],
      }),
    );
    okValue(workspaces.writeWorkspaceFile('ex-2', 'src/filter.ts', 'export const keepLarge = (xs: number[]) => xs.filter((x) => x >= 3);\n'));
    okValue(workspaces.writeWorkspaceFile('ex-2', 'src/variation.ts', 'export const variation = true;\n'));

    const applied = okValue(workspaces.applyVariation('ex-2'));
    assert.deepEqual(applied.written.map((f) => f.sourceRelPath).sort(), ['src/filter.ts', 'src/variation.ts']);
    assert.equal(readFileSync(join(projectDir, 'src', 'filter.ts'), 'utf8'), 'export const keepLarge = (xs: number[]) => xs.filter((x) => x >= 3);\n');
    assert.equal(readFileSync(join(projectDir, 'src', 'variation.ts'), 'utf8'), 'export const variation = true;\n');
    // Untouched project files keep their exact bytes.
    assert.equal(readFileSync(join(projectDir, 'src', 'other.ts'), 'utf8'), 'export const label = "untouched";\n');
    assert.equal(readFileSync(join(projectDir, 'README.md'), 'utf8'), '# learner project\n');
    // Apply is recorded as source-linked evidence naming the written hashes.
    assert.ok(applied.evidence.some((e) => e.sourceRelPath === 'src/filter.ts'));
    assert.ok(evidence.some((e) => e.kind === 'apply' && e.sourceRelPath === 'src/variation.ts'));
  } finally {
    cleanup(root);
  }
});

test('reset discards only the workspace; project and other workspaces untouched', () => {
  const { root, projectDir, workspaceRoot } = scaffold();
  try {
    const workspaces = createExerciseWorkspaces({ workspaceRoot, store: createMemoryWorkspaceStore() });
    const before = treeFingerprint(projectDir);
    okValue(workspaces.createWorkspace({ workspaceId: 'ex-3a', sourceDir: projectDir, paths: ['src/filter.ts'] }));
    okValue(workspaces.createWorkspace({ workspaceId: 'ex-3b', sourceDir: projectDir, paths: ['src/other.ts'] }));
    okValue(workspaces.writeWorkspaceFile('ex-3a', 'src/filter.ts', 'discarded variation\n'));

    okValue(workspaces.resetWorkspace('ex-3a'));
    assert.equal(existsSync(join(workspaceRoot, 'ex-3a')), false, 'workspace dir removed');
    assert.equal(okValue(workspaces.getWorkspace('ex-3a')), null);
    assert.ok(okValue(workspaces.getWorkspace('ex-3b')), 'sibling workspace survives reset');
    assert.equal(treeFingerprint(projectDir), before, 'project byte-identical across reset');

    const again = workspaces.resetWorkspace('ex-3a');
    assert.equal(again.status, 'refused', 'resetting a gone workspace refuses honestly');
  } finally {
    cleanup(root);
  }
});

test('apply refuses fail-closed when the source changed since the copy', () => {
  const { root, projectDir, workspaceRoot } = scaffold();
  try {
    const workspaces = createExerciseWorkspaces({ workspaceRoot, store: createMemoryWorkspaceStore() });
    okValue(workspaces.createWorkspace({ workspaceId: 'ex-4', sourceDir: projectDir, paths: ['src/filter.ts', 'src/other.ts'] }));
    okValue(workspaces.writeWorkspaceFile('ex-4', 'src/filter.ts', 'learner variation\n'));
    // The learner edits the real project after copying: apply must not clobber.
    writeFileSync(join(projectDir, 'src', 'filter.ts'), 'learner newer real edit\n');

    const outcome = workspaces.applyVariation('ex-4');
    assert.equal(outcome.status, 'refused');
    assert.equal((outcome as { reason: string }).reason, 'source-changed');
    assert.equal(readFileSync(join(projectDir, 'src', 'filter.ts'), 'utf8'), 'learner newer real edit\n');
  } finally {
    cleanup(root);
  }
});

test('no writes escape the workspace: traversal and bad ids are refused', () => {
  const { root, projectDir, workspaceRoot } = scaffold();
  try {
    const workspaces = createExerciseWorkspaces({ workspaceRoot, store: createMemoryWorkspaceStore() });
    const badId = workspaces.createWorkspace({ workspaceId: '../escape', sourceDir: projectDir, paths: ['src/filter.ts'] });
    assert.equal(badId.status, 'refused');
    assert.equal(existsSync(join(root, 'escape')), false);

    okValue(workspaces.createWorkspace({ workspaceId: 'ex-5', sourceDir: projectDir, paths: ['src/filter.ts'] }));
    for (const rel of ['../evil.ts', '/abs/evil.ts', 'src/../../evil.ts', '']) {
      const outcome = workspaces.writeWorkspaceFile('ex-5', rel, 'evil\n');
      assert.equal(outcome.status, 'refused', `write to "${rel}" refused`);
    }
    assert.equal(existsSync(join(workspaceRoot, 'evil.ts')), false);
    assert.equal(existsSync(join(projectDir, 'evil.ts')), false);
  } finally {
    cleanup(root);
  }
});

test('missing source, symlink and over-limit copies refuse without writing', () => {
  const { root, projectDir, workspaceRoot } = scaffold();
  try {
    const workspaces = createExerciseWorkspaces({
      workspaceRoot,
      store: createMemoryWorkspaceStore(),
      limits: { maxFiles: 1, maxTotalBytes: 1024 * 1024 },
    });
    assert.equal(workspaces.createWorkspace({ workspaceId: 'ex-6', sourceDir: join(root, 'nope'), paths: ['a.ts'] }).status, 'refused');
    const tooMany = workspaces.createWorkspace({
      workspaceId: 'ex-6',
      sourceDir: projectDir,
      paths: ['src/filter.ts', 'src/other.ts'],
    });
    assert.equal(tooMany.status, 'refused', 'copy beyond the file limit refuses');

    symlinkSync(join(projectDir, 'src', 'filter.ts'), join(projectDir, 'src', 'link.ts'));
    const symlinked = createExerciseWorkspaces({ workspaceRoot, store: createMemoryWorkspaceStore() });
    const outcome = symlinked.createWorkspace({ workspaceId: 'ex-7', sourceDir: projectDir, paths: ['src/link.ts'] });
    assert.equal(outcome.status, 'refused', 'symlinked source refuses (never followed)');
    assert.equal(existsSync(join(workspaceRoot, 'ex-7')), false, 'refused copy writes nothing');
  } finally {
    cleanup(root);
  }
});
