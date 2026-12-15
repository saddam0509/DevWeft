// R-Q08a5 task 3.2 (learning-scales-and-comprehension; DW-026/DW-025;
// EDU-13; ADR-013/017/026; design D4): scratch-workspace
// professional-skills exercises — terminal/Git/editor-debugger with
// validated commands and per-platform variants or labelled unavailable
// steps. Scenarios proven here:
// - Git conflict lab in a scratch repository: a planted conflict is
//   created in the isolated workspace and resolved there (real git),
//   while a real repository stays byte-identical (hash-asserted).
// - Terminal challenge validates commands, not keystrokes: each
//   command's effect is validated by host-reviewed checks in the
//   scratch workspace, and a failing command shows what was checked
//   and why it failed.
// - Platform alternatives are offered: a Windows variant runs instead
//   of the POSIX command, and a POSIX-only step is labelled
//   unavailable with its reason — never silently skipped or faked.
// - Unvalidated commands (push/remote/coupling/shell tricks) are
//   refused before any execution, with zero runner calls.
// - Reset discards only the scratch workspace.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { treeFingerprint } from './exercise-workspace.ts';
import {
  createMemoryProfessionalSkillsStore,
  createProfessionalSkillsExercises,
  gitConflictLabSteps,
  validateScratchCommand,
  type ScratchCommandRunner,
} from './professional-skills.ts';
import type { CommandRunResult } from './checks.ts';

function scaffold(): { root: string; scratchRoot: string; realRepo: string } {
  const root = mkdtempSync(join(tmpdir(), 'devweft-proskills-'));
  const realRepo = join(root, 'real-repo');
  mkdirSync(join(realRepo, 'src'), { recursive: true });
  writeFileSync(join(realRepo, 'src', 'app.ts'), 'export const real = true;\n');
  writeFileSync(join(realRepo, 'README.md'), '# real repository — never touched\n');
  return { root, scratchRoot: join(root, 'scratch'), realRepo };
}

function cleanup(root: string): void {
  rmSync(root, { recursive: true, force: true });
}

/** A recording runner that succeeds at everything and logs argv + cwd. */
function recordingRunner(): { runner: ScratchCommandRunner; calls: { file: string; args: string[]; cwd: string }[] } {
  const calls: { file: string; args: string[]; cwd: string }[] = [];
  const runner: ScratchCommandRunner = (file, args, options) => {
    calls.push({ file, args: [...args], cwd: options.cwd });
    return { status: 0, stdout: '', stderr: '' } satisfies CommandRunResult;
  };
  return { runner, calls };
}

test('Git conflict lab: planted conflict resolved in scratch, real repository untouched', () => {
  const { root, scratchRoot, realRepo } = scaffold();
  try {
    const skills = createProfessionalSkillsExercises({
      scratchRoot,
      store: createMemoryProfessionalSkillsStore(),
      platform: 'linux',
      now: () => 1000,
    });
    const before = treeFingerprint(realRepo);

    const created = skills.createExercise({ exerciseId: 'git-conflict-1', kind: 'git-conflict' });
    assert.equal(created.status, 'ok', created.status === 'refused' ? created.detail : '');
    if (created.status !== 'ok') return;
    const scratchDir = created.value.scratchDir;

    // The lab really planted a conflict in the scratch copy.
    const planted = readFileSync(join(scratchDir, 'file.txt'), 'utf8');
    assert.match(planted, /<<<<<<</);
    assert.match(planted, />>>>>>>/);
    assert.equal(treeFingerprint(realRepo), before);

    // The learner resolves the conflict in the scratch file only.
    const edited = skills.writeScratchFile('git-conflict-1', 'file.txt', 'resolved line\n');
    assert.equal(edited.status, 'ok');

    const added = skills.runStep('git-conflict-1', 'stage-resolution');
    assert.equal(added.status, 'ok');
    if (added.status !== 'ok') return;
    assert.equal(added.value.passed, true, added.value.detail);

    const committed = skills.runStep('git-conflict-1', 'commit-resolution');
    assert.equal(committed.status, 'ok');
    if (committed.status !== 'ok') return;
    assert.equal(committed.value.passed, true, committed.value.detail);
    assert.ok(committed.value.checks.every((c) => c.passed), 'host checks pass after the commit');

    const assessment = skills.assess('git-conflict-1');
    assert.equal(assessment.status, 'ok');
    if (assessment.status !== 'ok') return;
    assert.equal(assessment.value.complete, true);
    assert.deepEqual(assessment.value.missingSteps, []);

    assert.equal(readFileSync(join(scratchDir, 'file.txt'), 'utf8'), 'resolved line\n');
    assert.equal(treeFingerprint(realRepo), before, 'real repository byte-identical after the whole lab');
  } finally {
    cleanup(root);
  }
});

test('unresolved conflict fails its host checks and names what was checked and why', () => {
  const { root, scratchRoot, realRepo } = scaffold();
  try {
    const skills = createProfessionalSkillsExercises({
      scratchRoot,
      store: createMemoryProfessionalSkillsStore(),
      platform: 'linux',
    });
    assert.equal(skills.createExercise({ exerciseId: 'git-conflict-2', kind: 'git-conflict' }).status, 'ok');

    // Stage without resolving: the marker check must fail honestly.
    const attempted = skills.runStep('git-conflict-2', 'stage-resolution');
    assert.equal(attempted.status, 'ok');
    if (attempted.status !== 'ok') return;
    assert.equal(attempted.value.passed, false);
    const markerCheck = attempted.value.checks.find((c) => c.id === 'no-conflict-markers');
    assert.ok(markerCheck, 'the attempt names the check that ran');
    assert.equal(markerCheck.passed, false);
    assert.match(markerCheck.detail, /file\.txt/);
    assert.match(attempted.value.detail, /no-conflict-markers/);

    const assessment = skills.assess('git-conflict-2');
    assert.equal(assessment.status, 'ok');
    if (assessment.status !== 'ok') return;
    assert.equal(assessment.value.complete, false);
    assert.deepEqual(assessment.value.missingSteps, ['stage-resolution', 'commit-resolution']);
  } finally {
    cleanup(root);
    void realRepo;
  }
});

test('terminal challenge validates command effects, not keystrokes, and a failure explains itself', () => {
  const { root, scratchRoot, realRepo } = scaffold();
  try {
    const before = treeFingerprint(realRepo);
    const skills = createProfessionalSkillsExercises({
      scratchRoot,
      store: createMemoryProfessionalSkillsStore(),
      platform: 'linux',
    });
    const created = skills.createExercise({
      exerciseId: 'terminal-1',
      kind: 'terminal',
      seedFiles: { 'notes.txt': 'hello scratch\n' },
      steps: [
        {
          id: 'show-notes',
          title: 'Show the notes file',
          platforms: {
            linux: {
              argv: ['cat', 'notes.txt'],
              checks: [
                { id: 'file-exists', path: 'notes.txt' },
                { id: 'file-contains', path: 'notes.txt', text: 'hello scratch' },
              ],
            },
          },
        },
        {
          id: 'show-missing',
          title: 'Show a file that is not there',
          platforms: {
            linux: {
              argv: ['cat', 'missing.txt'],
              checks: [{ id: 'file-exists', path: 'missing.txt' }],
            },
          },
        },
      ],
    });
    assert.equal(created.status, 'ok', created.status === 'refused' ? created.detail : '');

    const shown = skills.runStep('terminal-1', 'show-notes');
    assert.equal(shown.status, 'ok');
    if (shown.status !== 'ok') return;
    assert.equal(shown.value.passed, true, shown.value.detail);

    const missing = skills.runStep('terminal-1', 'show-missing');
    assert.equal(missing.status, 'ok');
    if (missing.status !== 'ok') return;
    assert.equal(missing.value.passed, false);
    assert.match(missing.value.detail, /file-exists/);
    assert.match(missing.value.detail, /missing\.txt/);

    const assessment = skills.assess('terminal-1');
    assert.equal(assessment.status, 'ok');
    if (assessment.status !== 'ok') return;
    assert.deepEqual(assessment.value.satisfiedSteps, ['show-notes']);
    assert.deepEqual(assessment.value.missingSteps, ['show-missing']);
    assert.equal(treeFingerprint(realRepo), before, 'terminal lab never touched the real repository');
  } finally {
    cleanup(root);
  }
});

test('platform alternatives: the Windows variant runs, and the POSIX-only step is labelled unavailable', () => {
  const { root, scratchRoot } = scaffold();
  try {
    const { runner, calls } = recordingRunner();
    const skills = createProfessionalSkillsExercises({
      scratchRoot,
      store: createMemoryProfessionalSkillsStore(),
      platform: 'win32',
      runCommand: runner,
    });
    const created = skills.createExercise({
      exerciseId: 'terminal-win',
      kind: 'terminal',
      seedFiles: { 'notes.txt': 'hi\n' },
      steps: [
        {
          id: 'list-files',
          title: 'List the scratch files',
          platforms: {
            linux: { argv: ['ls'], checks: [{ id: 'file-exists', path: 'notes.txt' }] },
            darwin: { argv: ['ls'], checks: [{ id: 'file-exists', path: 'notes.txt' }] },
            win32: {
              argv: ['dir'],
              note: 'Windows equivalent of ls',
              checks: [{ id: 'file-exists', path: 'notes.txt' }],
            },
          },
        },
        {
          id: 'posix-pipe',
          title: 'Pipe through grep (POSIX idiom)',
          platforms: {
            linux: { argv: ['grep', '-n', 'hi', 'notes.txt'], checks: [{ id: 'file-exists', path: 'notes.txt' }] },
            win32: { unavailable: 'POSIX shell pipeline has no Windows equivalent in this exercise' },
          },
        },
      ],
    });
    assert.equal(created.status, 'ok', created.status === 'refused' ? created.detail : '');
    if (created.status !== 'ok') return;
    const scratchDir = created.value.scratchDir;

    const plan = skills.resolveStep('terminal-win', 'list-files');
    assert.equal(plan.status, 'ok');
    if (plan.status !== 'ok') return;
    assert.equal(plan.value.status, 'available');
    if (plan.value.status !== 'available') return;
    assert.deepEqual(plan.value.argv, ['dir'], 'the Windows variant is selected, not the POSIX command');
    assert.match(plan.value.note ?? '', /Windows/);

    const ran = skills.runStep('terminal-win', 'list-files');
    assert.equal(ran.status, 'ok');
    if (ran.status !== 'ok') return;
    assert.equal(ran.value.passed, true, ran.value.detail);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.file, 'dir');
    assert.equal(calls[0]?.cwd, scratchDir, 'commands run inside the scratch directory only');

    const unavailable = skills.runStep('terminal-win', 'posix-pipe');
    assert.equal(unavailable.status, 'unavailable');
    if (unavailable.status !== 'unavailable') return;
    assert.match(unavailable.reason, /POSIX/);
    assert.equal(calls.length, 1, 'an unavailable step executes nothing');

    const assessment = skills.assess('terminal-win');
    assert.equal(assessment.status, 'ok');
    if (assessment.status !== 'ok') return;
    assert.equal(assessment.value.complete, false, 'an unavailable step never completes the exercise');
    assert.deepEqual(assessment.value.missingSteps, ['posix-pipe']);
    assert.equal(assessment.value.unavailableSteps.length, 1);
    assert.equal(assessment.value.unavailableSteps[0]?.stepId, 'posix-pipe');
    assert.match(assessment.value.unavailableSteps[0]?.reason ?? '', /POSIX/);
  } finally {
    cleanup(root);
  }
});

test('unvalidated commands are refused before execution with zero runner calls', () => {
  const { root, scratchRoot } = scaffold();
  try {
    const refusedArgv: string[][] = [
      ['git', 'push', 'origin', 'main'],
      ['git', 'remote', 'add', 'origin', 'https://example.invalid/repo.git'],
      ['git', '-c', 'core.sshCommand=evil', 'status'],
      ['rm', '-rf', '.'],
      ['curl', 'https://example.invalid/x'],
      ['sh', '-c', 'ls'],
      ['ls', ';', 'rm'],
      ['cat', '/etc/passwd'],
      ['cat', '../outside.txt'],
      ['git', 'config', 'credential.helper', 'store'],
      ['ls', '$(whoami)'],
    ];
    for (const argv of refusedArgv) {
      const verdict = validateScratchCommand(argv);
      assert.equal(verdict.status, 'refused', `should refuse: ${argv.join(' ')}`);
    }

    const accepted: string[][] = [
      ['git', 'status', '--short'],
      ['git', 'add', 'file.txt'],
      ['git', 'commit', '-m', 'resolve conflict'],
      ['git', 'merge', 'feature'],
      ['git', 'log', '--oneline'],
      ['ls'],
      ['cat', 'notes.txt'],
      ['node', '--check', 'app.js'],
    ];
    for (const argv of accepted) {
      assert.equal(validateScratchCommand(argv).status, 'ok', `should accept: ${argv.join(' ')}`);
    }

    // Creation refuses an exercise carrying an unvalidated command, and
    // nothing runs at all (the counting runner stays at zero).
    const { runner, calls } = recordingRunner();
    const skills = createProfessionalSkillsExercises({
      scratchRoot,
      store: createMemoryProfessionalSkillsStore(),
      platform: 'linux',
      runCommand: runner,
    });
    const created = skills.createExercise({
      exerciseId: 'sneaky-1',
      kind: 'terminal',
      steps: [
        {
          id: 'push-it',
          title: 'Push somewhere',
          platforms: {
            linux: { argv: ['git', 'push', 'origin', 'main'], checks: [{ id: 'file-exists', path: 'x.txt' }] },
          },
        },
      ],
    });
    assert.equal(created.status, 'refused');
    if (created.status === 'refused') assert.equal(created.reason, 'command-not-allowlisted');
    assert.equal(calls.length, 0, 'no command executed for a refused exercise');
    assert.equal(existsSync(join(scratchRoot, 'sneaky-1')), false, 'a refused exercise creates no scratch');
  } finally {
    cleanup(root);
  }
});

test('exercise creation refuses malformed steps and reason-less unavailable variants', () => {
  const { root, scratchRoot } = scaffold();
  try {
    const skills = createProfessionalSkillsExercises({
      scratchRoot,
      store: createMemoryProfessionalSkillsStore(),
      platform: 'linux',
      runCommand: recordingRunner().runner,
    });

    const noPlatforms = skills.createExercise({
      exerciseId: 'bad-1',
      kind: 'terminal',
      steps: [{ id: 'x', title: 'X', platforms: {} }],
    });
    assert.equal(noPlatforms.status, 'refused');

    const noReason = skills.createExercise({
      exerciseId: 'bad-2',
      kind: 'terminal',
      steps: [{ id: 'x', title: 'X', platforms: { linux: { unavailable: '   ' } } }],
    });
    assert.equal(noReason.status, 'refused');

    const dupSteps = skills.createExercise({
      exerciseId: 'bad-3',
      kind: 'terminal',
      steps: [
        { id: 'x', title: 'X', platforms: { linux: { argv: ['ls'], checks: [{ id: 'file-exists', path: 'a' }] } } },
        { id: 'x', title: 'Y', platforms: { linux: { argv: ['ls'], checks: [{ id: 'file-exists', path: 'a' }] } } },
      ],
    });
    assert.equal(dupSteps.status, 'refused');

    const noChecks = skills.createExercise({
      exerciseId: 'bad-4',
      kind: 'terminal',
      steps: [{ id: 'x', title: 'X', platforms: { linux: { argv: ['ls'], checks: [] } } }],
    });
    assert.equal(noChecks.status, 'refused', 'a command with no host-reviewed check cannot be validated');
  } finally {
    cleanup(root);
  }
});

test('reset discards only the scratch workspace', () => {
  const { root, scratchRoot, realRepo } = scaffold();
  try {
    const before = treeFingerprint(realRepo);
    const skills = createProfessionalSkillsExercises({
      scratchRoot,
      store: createMemoryProfessionalSkillsStore(),
      platform: 'linux',
      runCommand: recordingRunner().runner,
    });
    const mk = (id: string) =>
      skills.createExercise({
        exerciseId: id,
        kind: 'terminal',
        seedFiles: { 'a.txt': `${id}\n` },
        steps: [
          { id: 'list', title: 'List', platforms: { linux: { argv: ['ls'], checks: [{ id: 'file-exists', path: 'a.txt' }] } } },
        ],
      });
    assert.equal(mk('reset-a').status, 'ok');
    assert.equal(mk('reset-b').status, 'ok');

    const reset = skills.resetExercise('reset-a');
    assert.equal(reset.status, 'ok');
    assert.equal(existsSync(join(scratchRoot, 'reset-a')), false);
    assert.equal(existsSync(join(scratchRoot, 'reset-b', 'a.txt')), true, 'sibling scratch survives');
    assert.equal(skills.getExercise('reset-a').status, 'ok');
    const gone = skills.getExercise('reset-a');
    if (gone.status === 'ok') assert.equal(gone.value, null);
    assert.equal(treeFingerprint(realRepo), before);
  } finally {
    cleanup(root);
  }
});

test('the Git conflict preset is itself fully validated', () => {
  for (const step of gitConflictLabSteps()) {
    for (const variant of Object.values(step.platforms)) {
      if ('argv' in variant) {
        assert.equal(validateScratchCommand(variant.argv).status, 'ok', `${step.id}: ${variant.argv.join(' ')}`);
        assert.ok(variant.checks.length >= 1, `${step.id} carries host-reviewed checks`);
      }
    }
  }
});
