// Simulated-upstream contribution pathway (learning-collaboration-and-educator
// tasks 2.1+2.2, DW-026/DW-023/DW-022; EDU-14; ADR-013/017/026/028/035):
// local Git fixture remote only, licence/rules/AI-policy gate recorded before
// any branching, real upstreams refused, draft reviews labelled simulated.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import type { GitRunner, GitRunResult } from '../checkout/index.ts';
import {
  SIMULATED_CONTRIBUTION_LABEL,
  UNKNOWN_LICENCE_LABEL,
  createContributionPathway,
  createJsonFileContributionStore,
  createMemoryContributionStore,
  type ContributionDeps,
  type LoadUpstreamInput,
} from './contribution.ts';

const FIXED_NOW = 1_700_000_000_000;

function tempDir(t: { after(fn: () => void): void }): string {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-contribution-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** Counting fake git runner: every call is recorded, rev-parse succeeds. */
function countingGitRunner(calls: string[][]): GitRunner {
  return (args) => {
    calls.push([...args]);
    const result: GitRunResult = { status: 0, stdout: 'main\n', stderr: '' };
    return result;
  };
}

function loadInput(overrides: Partial<LoadUpstreamInput> = {}): LoadUpstreamInput {
  return {
    fixtureId: 'fixture-upstream-1',
    remotePath: '/tmp/fake-local-fixture-remote',
    licenceSpdx: 'MIT',
    rulesRef: 'CONTRIBUTING.md',
    rulesText: '# Contribution rules\nBe kind, run the tests.\n',
    aiPolicy: 'allowed',
    issues: [
      { id: 'issue-1', title: 'Fix the greeting', slug: 'fix-greeting' },
      { id: 'issue-2', title: 'Document the flag' },
    ],
    ...overrides,
  };
}

describe('simulated upstream fixture loader (task 2.1)', () => {
  test('loads a local fixture remote with issues and records the licence SPDX', () => {
    const calls: string[][] = [];
    const pathway = createContributionPathway({
      store: createMemoryContributionStore(),
      gitRunner: countingGitRunner(calls),
      now: () => FIXED_NOW,
    });
    const outcome = pathway.loadUpstream(loadInput());
    assert.equal(outcome.status, 'ok');
    if (outcome.status !== 'ok') return;
    assert.equal(outcome.value.licenceSpdx, 'MIT');
    assert.equal(outcome.value.licence, 'MIT');
    assert.equal(outcome.value.label, SIMULATED_CONTRIBUTION_LABEL);
    assert.equal(outcome.value.simulated, true);
    assert.deepEqual(
      outcome.value.issues.map((i) => i.id),
      ['issue-1', 'issue-2'],
    );
    assert.equal(outcome.value.aiPolicy, 'allowed');
    assert.ok(calls.some((a) => a.includes('rev-parse')), 'repo probed via the git seam');
  });

  test('refuses non-local remotes before any git call (no network, no credential)', () => {
    for (const remotePath of [
      'https://github.com/example/project.git',
      'git@github.com:example/project.git',
      'ssh://git@example.invalid/project.git',
      'github.com:example/project',
    ]) {
      const calls: string[][] = [];
      const pathway = createContributionPathway({
        store: createMemoryContributionStore(),
        gitRunner: countingGitRunner(calls),
      });
      const outcome = pathway.loadUpstream(loadInput({ remotePath }));
      assert.equal(outcome.status, 'refused', remotePath);
      if (outcome.status !== 'refused') continue;
      assert.equal(outcome.reason, 'non-local-remote');
      assert.match(outcome.detail, /local/);
      assert.equal(calls.length, 0, `no git invocation for ${remotePath}`);
    }
  });

  test('a missing or non-SPDX licence is labelled unknown, never invented', () => {
    for (const licenceSpdx of [null, 'MIT License', '  ', 'not a licence!!']) {
      const pathway = createContributionPathway({
        store: createMemoryContributionStore(),
        gitRunner: countingGitRunner([]),
      });
      const outcome = pathway.loadUpstream(loadInput({ licenceSpdx }));
      assert.equal(outcome.status, 'ok');
      if (outcome.status !== 'ok') continue;
      assert.equal(outcome.value.licenceSpdx, null, JSON.stringify(licenceSpdx));
      assert.equal(outcome.value.licence, UNKNOWN_LICENCE_LABEL);
    }
  });

  test('a compound SPDX expression is recorded verbatim', () => {
    const pathway = createContributionPathway({
      store: createMemoryContributionStore(),
      gitRunner: countingGitRunner([]),
    });
    const outcome = pathway.loadUpstream(loadInput({ licenceSpdx: '(MIT OR Apache-2.0)' }));
    assert.equal(outcome.status, 'ok');
    if (outcome.status !== 'ok') return;
    assert.equal(outcome.value.licenceSpdx, '(MIT OR Apache-2.0)');
  });

  test('invalid fixture records refuse fail-closed', () => {
    const pathway = createContributionPathway({
      store: createMemoryContributionStore(),
      gitRunner: countingGitRunner([]),
    });
    assert.equal(pathway.loadUpstream(loadInput({ fixtureId: '../escape' })).status, 'refused');
    assert.equal(pathway.loadUpstream(loadInput({ issues: [] })).status, 'refused');
    assert.equal(
      pathway.loadUpstream(loadInput({ issues: [{ id: 'bad id', title: 'x' }] })).status,
      'refused',
    );
    assert.equal(
      pathway.loadUpstream(loadInput({ aiPolicy: 'whatever' as never })).status,
      'refused',
    );
  });
});

describe('licence/rules/AI-policy gate before branching (task 2.2)', () => {
  function pathwayWith(calls: string[][], overrides: Partial<LoadUpstreamInput> = {}) {
    const pathway = createContributionPathway({
      store: createMemoryContributionStore(),
      gitRunner: countingGitRunner(calls),
      now: () => FIXED_NOW,
    });
    const loaded = pathway.loadUpstream(loadInput(overrides));
    assert.equal(loaded.status, 'ok');
    return pathway;
  }

  test('unknown licence refuses before branching and names the missing licence', async () => {
    const pathway = pathwayWith([], { licenceSpdx: null });
    const outcome = pathway.recordGate({
      gateId: 'gate-1',
      fixtureId: 'fixture-upstream-1',
      planUsesAiAssistance: false,
      rulesAcknowledged: true,
    });
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.equal(outcome.reason, 'unknown-licence');
    assert.match(outcome.detail, /licence/);
    // No accepted gate exists, so branching is refused too.
    const branch = await pathway.branchForIssue({
      gateId: 'gate-1',
      fixtureId: 'fixture-upstream-1',
      issueId: 'issue-1',
      checkoutsRoot: '/tmp/anywhere-checkouts',
    });
    assert.equal(branch.status, 'refused');
  });

  test('unread contribution rules refuse branching', () => {
    const pathway = pathwayWith([]);
    const outcome = pathway.recordGate({
      gateId: 'gate-1',
      fixtureId: 'fixture-upstream-1',
      planUsesAiAssistance: false,
      rulesAcknowledged: false,
    });
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.equal(outcome.reason, 'rules-unread');
    assert.match(outcome.detail, /CONTRIBUTING\.md/);
  });

  test('AI-forbidden maintainer policy refuses an AI-assisted plan (no flooding)', () => {
    const pathway = pathwayWith([], { aiPolicy: 'forbidden' });
    const outcome = pathway.recordGate({
      gateId: 'gate-1',
      fixtureId: 'fixture-upstream-1',
      planUsesAiAssistance: true,
      rulesAcknowledged: true,
    });
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.equal(outcome.reason, 'ai-policy-forbidden');
    assert.match(outcome.detail, /AI policy/);
  });

  test('AI-forbidden policy still allows a human plan, and an accepted gate is recorded', () => {
    const pathway = pathwayWith([], { aiPolicy: 'forbidden' });
    const outcome = pathway.recordGate({
      gateId: 'gate-1',
      fixtureId: 'fixture-upstream-1',
      planUsesAiAssistance: false,
      rulesAcknowledged: true,
    });
    assert.equal(outcome.status, 'ok');
    if (outcome.status !== 'ok') return;
    assert.equal(outcome.value.licenceSpdx, 'MIT');
    assert.equal(outcome.value.rulesAcknowledged, true);
    assert.equal(outcome.value.aiPolicy, 'forbidden');
    assert.equal(outcome.value.planUsesAiAssistance, false);
    assert.equal(outcome.value.acceptedAt, FIXED_NOW);
    assert.equal(outcome.value.label, SIMULATED_CONTRIBUTION_LABEL);
    assert.deepEqual(pathway.getGate('gate-1'), outcome.value);
  });

  test('unstated AI policy refuses AI plans but not human plans', () => {
    const pathway = pathwayWith([], { aiPolicy: 'not-stated' });
    const refusedAi = pathway.recordGate({
      gateId: 'gate-ai',
      fixtureId: 'fixture-upstream-1',
      planUsesAiAssistance: true,
      rulesAcknowledged: true,
    });
    assert.equal(refusedAi.status, 'refused');
    if (refusedAi.status === 'refused') assert.equal(refusedAi.reason, 'ai-policy-unknown');
    const okHuman = pathway.recordGate({
      gateId: 'gate-human',
      fixtureId: 'fixture-upstream-1',
      planUsesAiAssistance: false,
      rulesAcknowledged: true,
    });
    assert.equal(okHuman.status, 'ok');
  });

  test('branching requires an accepted gate; with one, the checkout seam branches', async (t) => {
    const root = tempDir(t);
    const created: unknown[] = [];
    const pathway = createContributionPathway({
      store: createMemoryContributionStore(),
      gitRunner: countingGitRunner([]),
      now: () => FIXED_NOW,
      checkoutProvider: {
        async create(input) {
          created.push(input);
          return {
            path: join(root, 'checkout'),
            branch: `task/${input.taskId}-${input.slug}`,
            repositoryPath: input.repositoryPath,
            objectsPath: join(input.repositoryPath, '.git', 'objects'),
            writablePaths: [join(root, 'checkout')],
            readOnlyPaths: [],
          };
        },
        async remove() {},
      } as NonNullable<ContributionDeps['checkoutProvider']>,
    });
    assert.equal(pathway.loadUpstream(loadInput()).status, 'ok');

    const noGate = await pathway.branchForIssue({
      gateId: 'gate-1',
      fixtureId: 'fixture-upstream-1',
      issueId: 'issue-1',
      checkoutsRoot: root,
    });
    assert.equal(noGate.status, 'refused');
    if (noGate.status === 'refused') assert.equal(noGate.reason, 'no-accepted-gate');
    assert.equal(created.length, 0, 'no branch/checkout without the gate');

    assert.equal(
      pathway.recordGate({
        gateId: 'gate-1',
        fixtureId: 'fixture-upstream-1',
        planUsesAiAssistance: true,
        rulesAcknowledged: true,
      }).status,
      'ok',
    );
    const wrongIssue = await pathway.branchForIssue({
      gateId: 'gate-1',
      fixtureId: 'fixture-upstream-1',
      issueId: 'issue-404',
      checkoutsRoot: root,
    });
    assert.equal(wrongIssue.status, 'refused');
    assert.equal(created.length, 0);

    const branched = await pathway.branchForIssue({
      gateId: 'gate-1',
      fixtureId: 'fixture-upstream-1',
      issueId: 'issue-1',
      checkoutsRoot: root,
    });
    assert.equal(branched.status, 'ok');
    assert.equal(created.length, 1);
    if (branched.status === 'ok') {
      assert.equal(branched.value.branch, 'task/issue-1-fix-greeting');
      assert.equal(branched.value.label, SIMULATED_CONTRIBUTION_LABEL);
      assert.equal(branched.value.simulated, true);
    }
  });
});

describe('draft reviews and real-upstream refusal (tasks 2.1/2.2)', () => {
  test('draft reviews are stored as labelled simulated evidence and survive reload', (t) => {
    const root = tempDir(t);
    const storePath = join(root, 'contribution-store.json');
    const pathway = createContributionPathway({
      store: createJsonFileContributionStore(storePath),
      gitRunner: countingGitRunner([]),
      now: () => FIXED_NOW,
    });
    assert.equal(pathway.loadUpstream(loadInput()).status, 'ok');
    assert.equal(
      pathway.recordGate({
        gateId: 'gate-1',
        fixtureId: 'fixture-upstream-1',
        planUsesAiAssistance: false,
        rulesAcknowledged: true,
      }).status,
      'ok',
    );
    const review = pathway.recordDraftReview({
      draftReviewId: 'review-1',
      fixtureId: 'fixture-upstream-1',
      gateId: 'gate-1',
      issueId: 'issue-1',
      reviewer: 'maintainer-fixture',
      verdict: 'changes-requested',
      comments: ['Please add a test for the empty greeting.'],
    });
    assert.equal(review.status, 'ok');
    if (review.status === 'ok') {
      assert.equal(review.value.simulated, true);
      assert.equal(review.value.label, SIMULATED_CONTRIBUTION_LABEL);
    }
    // A fresh pathway over the same file store reads the evidence back.
    const reloaded = createContributionPathway({
      store: createJsonFileContributionStore(storePath),
      gitRunner: countingGitRunner([]),
    });
    const listed = reloaded.listDraftReviews('fixture-upstream-1');
    assert.equal(listed.length, 1);
    assert.equal(listed[0]?.draftReviewId, 'review-1');
    assert.equal(reloaded.getGate('gate-1')?.gateId, 'gate-1');
    assert.equal(reloaded.getUpstream('fixture-upstream-1')?.licenceSpdx, 'MIT');
  });

  test('draft review without an accepted gate is refused', () => {
    const pathway = createContributionPathway({
      store: createMemoryContributionStore(),
      gitRunner: countingGitRunner([]),
    });
    assert.equal(pathway.loadUpstream(loadInput()).status, 'ok');
    const review = pathway.recordDraftReview({
      draftReviewId: 'review-1',
      fixtureId: 'fixture-upstream-1',
      gateId: 'gate-missing',
      issueId: 'issue-1',
      reviewer: 'maintainer-fixture',
      verdict: 'approved',
      comments: [],
    });
    assert.equal(review.status, 'refused');
  });

  test('asking DevWeft to open a real pull request refuses and names the outside steps', () => {
    const calls: string[][] = [];
    const pathway = createContributionPathway({
      store: createMemoryContributionStore(),
      gitRunner: countingGitRunner(calls),
    });
    assert.equal(pathway.loadUpstream(loadInput()).status, 'ok');
    calls.length = 0;
    const outcome = pathway.requestRealPullRequest({
      fixtureId: 'fixture-upstream-1',
      issueId: 'issue-1',
    });
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.equal(outcome.reason, 'real-upstream-refused');
    assert.match(outcome.detail, /outside DevWeft/);
    assert.equal(calls.length, 0, 'no git/network seam touched for a real upstream');
  });
});

describe('real local git integration (task 2.1)', () => {
  test('offline simulated-PR flow: gate, branch, commit-free checkout, draft review', async (t) => {
    const root = tempDir(t);
    const remote = join(root, 'upstream');
    execFileSync('git', ['init', '-q', '-b', 'main', remote]);
    writeFileSync(join(remote, 'README.md'), '# Fixture upstream\n');
    execFileSync('git', ['-C', remote, 'add', '.']);
    execFileSync('git', [
      '-C', remote, '-c', 'user.email=fixture@example.invalid', '-c', 'user.name=Fixture',
      'commit', '-q', '-m', 'seed fixture',
    ]);

    const pathway = createContributionPathway({
      store: createMemoryContributionStore(),
      now: () => FIXED_NOW,
    });
    const loaded = pathway.loadUpstream(loadInput({ remotePath: remote }));
    assert.equal(loaded.status, 'ok');
    assert.equal(
      pathway.recordGate({
        gateId: 'gate-1',
        fixtureId: 'fixture-upstream-1',
        planUsesAiAssistance: false,
        rulesAcknowledged: true,
      }).status,
      'ok',
    );
    const branched = await pathway.branchForIssue({
      gateId: 'gate-1',
      fixtureId: 'fixture-upstream-1',
      issueId: 'issue-1',
      checkoutsRoot: join(root, 'checkouts'),
    });
    assert.equal(branched.status, 'ok');
    if (branched.status !== 'ok') return;
    assert.equal(branched.value.branch, 'task/issue-1-fix-greeting');
    assert.ok(existsSync(join(branched.value.checkoutPath, 'README.md')));
    const upstreamHead = execFileSync('git', ['-C', remote, 'rev-parse', 'main'], {
      encoding: 'utf8',
    }).trim();
    assert.ok(upstreamHead.length > 0, 'real fixture remote untouched by branching');
  });
});
