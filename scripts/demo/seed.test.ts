// R-U06 (UF-11): the demo seeder fills a throwaway DEVWEFT_HOME through the
// real public paths. This test seeds a temp home and checks the counts per
// status, project registration, knowledge indexing, evidence rows, real
// integration SHAs, provider account states and the refusal rules.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Platform } from '../../packages/devweft/src/platform/index.ts';
import { openStore } from '../../packages/devweft/src/store/index.ts';
import { seedDemoHome } from './seed.ts';

const EXPECTED_BY_STATUS: Record<string, number> = {
  draft: 4,
  ready: 4,
  leased: 1,
  running: 3,
  checkpointed: 2,
  blocked: 4,
  retryable: 3,
  'awaiting-review': 5,
  reviewed: 3,
  rejected: 2,
  integrated: 5,
  'approved-merge': 2,
  failed: 2,
  cancelled: 2,
};

function git(repo: string, ...args: string[]): string {
  const res = spawnSync('git', ['-C', repo, ...args], { encoding: 'utf8' });
  assert.equal(res.status, 0, `git ${args.join(' ')} failed: ${res.stderr}`);
  return (res.stdout ?? '').trim();
}

function countByStatus(store: ReturnType<typeof openStore>, projectIds: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const pid of projectIds) {
    for (const row of store.listTasks(pid)) {
      counts[row.status] = (counts[row.status] ?? 0) + 1;
    }
  }
  return counts;
}

test('seedDemoHome fills a temp home with the designed counts and artefacts', () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-demo-seed-'));
  try {
    const started = Date.now();
    const summary = seedDemoHome({ home, seed: 1 });
    const elapsedMs = Date.now() - started;
    assert.ok(elapsedMs < 30_000, `seed took ${elapsedMs} ms (limit 30 s)`);

    const roots = Platform.paths({ home });
    const store = openStore(join(roots.data, 'devweft.db'));
    try {
      // Projects: three registered real git repos.
      const projects = store.listProjects();
      assert.deepEqual(projects.map((p) => p.id).sort(), ['demo-alpha', 'demo-beta', 'demo-gamma']);
      for (const project of projects) {
        assert.equal(project.targetBranch, 'main');
        assert.ok(existsSync(join(project.repositoryPath, '.git')), `${project.id} is a git repo`);
        git(project.repositoryPath, 'rev-parse', '--verify', 'HEAD');
      }

      // Tasks: exact per-status counts, 42 total.
      const counts = countByStatus(store, projects.map((p) => p.id));
      assert.deepEqual(counts, EXPECTED_BY_STATUS);
      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      assert.equal(total, 42);
      assert.deepEqual(summary.byStatus, EXPECTED_BY_STATUS);

      // WFN seed fix: a task awaiting review has the controller's branch
      // name and a real checkout whose diff against main is not empty.
      const alpha05 = store.getTask('alpha-05');
      assert.equal(alpha05?.branch, 'task/alpha-05-alpha-05');
      const co = join(roots.data, 'checkouts', 'demo-alpha', 'alpha-05');
      assert.equal(git(co, 'rev-parse', '--abbrev-ref', 'HEAD'), 'task/alpha-05-alpha-05');
      assert.match(git(co, 'diff', 'origin/main...HEAD'), /alpha-05/);

      // Events span roughly 12 hours (design D2).
      const events = store.listEvents({ limit: 10000 });
      assert.ok(events.length > 100, `expected a rich event history, got ${events.length}`);
      const spanMs = events[events.length - 1]!.createdAt - events[0]!.createdAt;
      assert.ok(spanMs >= 10 * 3_600_000, `event span ${spanMs} ms should cover most of 12 h`);
      assert.ok(spanMs <= 14 * 3_600_000, `event span ${spanMs} ms exceeds the 12 h window`);

      // Evidence: recorded through the real evidence port for completing tasks.
      const evidenceEvents = events.filter((e) => e.kind === 'evidence-recorded');
      assert.ok(evidenceEvents.length >= 12, `expected evidence events, got ${evidenceEvents.length}`);
      for (const e of evidenceEvents.slice(0, 3)) {
        const taskId = e.taskId as string;
        const attempt = (e.payload as { attempt?: number }).attempt ?? 1;
        const rows = store.listEvidenceForAttempt(taskId, attempt);
        assert.ok(rows.length >= 1, `evidence row for ${taskId} attempt ${attempt}`);
        assert.ok(existsSync(join(roots.data, 'evidence', rows[0]!.sha256)), 'evidence blob on disk');
      }

      // Integration: every recorded merge SHA resolves in its demo repo.
      const integrationEvents = events.filter((e) => e.kind === 'integration-recorded');
      assert.equal(integrationEvents.length, 7, '5 integrated + 2 approved-merge');
      for (const e of integrationEvents) {
        const projectId = e.projectId as string;
        const project = projects.find((p) => p.id === projectId)!;
        const sha = (e.payload as { mergeSha?: string }).mergeSha;
        assert.ok(sha && /^[0-9a-f]{40}$/.test(sha), `merge SHA shape for ${e.taskId}`);
        assert.equal(git(project.repositoryPath, 'rev-parse', '--verify', `${sha}^{commit}`), sha);
      }

      // Reviews: verdicts stamped on the queued rows.
      const reviews = store.listReviews();
      const verdicts = reviews.filter((r) => r.verdict !== null);
      assert.ok(verdicts.some((r) => r.verdict === 'pass'));
      assert.ok(verdicts.some((r) => r.verdict === 'fail'));

      // Provider accounts: active, quota-limited, standby, disabled — no keys.
      const accounts = store.listAccounts();
      const byId = new Map(accounts.map((a) => [a.id, a]));
      assert.equal(byId.get('demo-free')?.signedIn, true);
      assert.equal(byId.get('demo-quota')?.signedIn, true);
      assert.ok((store.getLimitPause('demo-quota')?.pausedUntil ?? 0) > 0, 'quota pause set');
      assert.equal(byId.get('demo-standby')?.signedIn, true);
      assert.equal(byId.get('demo-disabled')?.signedIn, false);

      // Live-bearing attempts are pid-less (design D4): serve reconciliation
      // must classify them ambiguous, never gone.
      const opens = store.listOpenAttempts();
      assert.ok(opens.length >= 4, `expected open attempts for leased/running, got ${opens.length}`);
      for (const attempt of opens) {
        assert.equal(attempt.pid, null, `attempt for ${attempt.taskId} must be pid-less`);
      }
    } finally {
      store.close();
    }

    // Knowledge: synced per project, documents indexed, no cross-project leak.
    const { createKnowledgeIndex } = storeKnowledge();
    const knowledge = createKnowledgeIndex({
      dataRoot: roots.data,
      projectRoot: (pid: string) => {
        const s = openStore(join(roots.data, 'devweft.db'), { readOnly: true } as never);
        try {
          const p = s.getProject(pid);
          return p?.repositoryPath;
        } finally {
          s.close();
        }
      },
    });
    try {
      for (const pid of ['demo-alpha', 'demo-beta', 'demo-gamma']) {
        assert.ok(knowledge.documentCount(pid) >= 3, `${pid} knowledge documents`);
      }
      const alphaHits = knowledge.search({ projectId: 'demo-alpha', query: 'AlphaWidget' });
      assert.ok(alphaHits.length >= 1, 'alpha marker searchable in alpha');
      const betaHits = knowledge.search({ projectId: 'demo-beta', query: 'AlphaWidget' });
      assert.equal(betaHits.length, 0, 'alpha marker must not leak into beta');
    } finally {
      knowledge.close();
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('seedDemoHome is deterministic for the same seed', () => {
  const homeA = mkdtempSync(join(tmpdir(), 'devweft-demo-a-'));
  const homeB = mkdtempSync(join(tmpdir(), 'devweft-demo-b-'));
  try {
    const a = seedDemoHome({ home: homeA, seed: 7 });
    const b = seedDemoHome({ home: homeB, seed: 7 });
    assert.deepEqual(b.byStatus, a.byStatus);
    assert.deepEqual(b.taskIdsByStatus, a.taskIdsByStatus);
    assert.equal(b.firstEventAt, a.firstEventAt);
    assert.equal(b.lastEventAt, a.lastEventAt);
  } finally {
    rmSync(homeA, { recursive: true, force: true });
    rmSync(homeB, { recursive: true, force: true });
  }
});

test('seedDemoHome --epoch shifts the whole demo window; default stays fixed', () => {
  const homeA = mkdtempSync(join(tmpdir(), 'devweft-demo-ep-a-'));
  const homeB = mkdtempSync(join(tmpdir(), 'devweft-demo-ep-b-'));
  try {
    const a = seedDemoHome({ home: homeA, seed: 3 });
    const epoch = Date.parse('2030-01-01T00:00:00Z');
    const b = seedDemoHome({ home: homeB, seed: 3, epoch });
    assert.deepEqual(b.byStatus, a.byStatus);
    assert.ok(a.firstEventAt < epoch, 'default epoch is the fixed 2026 window');
    assert.ok(b.firstEventAt >= epoch && b.lastEventAt <= epoch + 24 * 3_600_000, 'window starts at --epoch');
  } finally {
    rmSync(homeA, { recursive: true, force: true });
    rmSync(homeB, { recursive: true, force: true });
  }
});

test('seedDemoHome refuses a non-empty home without --force and writes nothing', () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-demo-refuse-'));
  try {
    writeFileSync(join(home, 'sentinel.txt'), 'do not touch\n');
    assert.throws(() => seedDemoHome({ home }), /non-empty/);
    assert.equal(readFileSync(join(home, 'sentinel.txt'), 'utf8'), 'do not touch\n');
    assert.deepEqual(readdirSync(home), ['sentinel.txt']);
    // With --force it reseeds (sentinel under a platform root would be cleared;
    // a stray file at the home root is outside the cleared roots and stays).
    const summary = seedDemoHome({ home, force: true });
    assert.equal(Object.values(summary.byStatus).reduce((x, y) => x + y, 0), 42);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('seedDemoHome refuses relative paths and the live platform home', () => {
  assert.throws(() => seedDemoHome({ home: 'relative/path' }), /absolute/);
  const live = Platform.paths({}).data;
  // The live data root's parent is the live home; refusing it must hold even
  // with --force, and nothing may be written there.
  assert.throws(() => seedDemoHome({ home: live, force: true }), /live/);
});

// Helper indirection so the test file imports the knowledge port lazily
// (keeps the top-of-file import list to what the assertions need first).
function storeKnowledge(): { createKnowledgeIndex: typeof import('../../packages/devweft/src/knowledge/index.ts').createKnowledgeIndex } {
  // eslint-disable-next-line no-restricted-syntax
  return { createKnowledgeIndex: knowledgeCreate };
}

import { createKnowledgeIndex as knowledgeCreate } from '../../packages/devweft/src/knowledge/index.ts';
