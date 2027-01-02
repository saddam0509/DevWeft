// Read-only release/deploy readiness (default-quality-stack-and-deploy-lifecycle;
// DW-009, DW-014, DW-022; ADR-028). Reports only facts read from the store and
// the project tree. It never runs build/test/deploy commands and never merges
// or deploys: protected-branch merge and production deploy stay human actions.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type ReadinessGateStatus = 'passed' | 'blocked' | 'not-run' | 'missing' | 'human-required';

export interface ReadinessGate {
  id: string;
  label: string;
  status: ReadinessGateStatus;
  detail: string;
}

export interface ReadinessReport {
  projectId: string;
  ready: boolean;
  summary: string;
  counts: {
    total: number;
    running: number;
    awaitingReview: number;
    ready: number;
    blocked: number;
    failed: number;
    integrated: number;
  };
  gates: ReadinessGate[];
  openspecChanges: Array<{ name: string; ticked: number; total: number; archived: boolean }>;
  facts: {
    hasGit: boolean;
    hasOpenSpec: boolean;
    hasGraphify: boolean;
    branch: string | null;
    buildCommand: string | null;
    testCommand: string | null;
  };
  /** Always false: DevWeft never auto-merges into the target branch or auto-deploys. */
  autoDeploy: false;
}

export interface BuildReadinessInput {
  projectId: string;
  repositoryPath: string;
  tasks: ReadonlyArray<{ id: string; status: string }>;
  openspecChanges: ReadonlyArray<{ name: string; ticked: number; total: number; archived: boolean }>;
}

function readBranch(root: string): string | null {
  try {
    const head = readFileSync(join(root, '.git', 'HEAD'), 'utf8').trim();
    const prefix = 'ref: refs/heads/';
    return head.startsWith(prefix) ? head.slice(prefix.length).trim() || null : null;
  } catch {
    return null;
  }
}

function readScripts(root: string): { build: string | null; test: string | null } {
  try {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts?: Record<string, unknown> };
    const b = pkg.scripts?.build;
    const t = pkg.scripts?.test;
    return {
      build: typeof b === 'string' && b.trim() !== '' ? b.trim() : null,
      test: typeof t === 'string' && t.trim() !== '' ? t.trim() : null,
    };
  } catch {
    return { build: null, test: null };
  }
}

/** Deterministic readiness from real store/tree facts (no command execution). */
export function buildReadiness(input: BuildReadinessInput): ReadinessReport {
  const root = input.repositoryPath;
  const counts = {
    total: input.tasks.length,
    running: input.tasks.filter((t) => t.status === 'running' || t.status === 'leased').length,
    awaitingReview: input.tasks.filter((t) => t.status === 'awaiting-review').length,
    ready: input.tasks.filter((t) => t.status === 'ready').length,
    blocked: input.tasks.filter((t) => t.status === 'blocked' || t.status === 'held' || t.status === 'paused').length,
    failed: input.tasks.filter((t) => t.status === 'failed').length,
    integrated: input.tasks.filter((t) => t.status === 'integrated' || t.status === 'approved-merge').length,
  };
  const hasGit = existsSync(join(root, '.git'));
  const hasOpenSpec = existsSync(join(root, 'openspec'));
  const hasGraphify = existsSync(join(root, 'graphify-out', 'graph.json'));
  const branch = hasGit ? readBranch(root) : null;
  const scripts = readScripts(root);
  const activeChanges = input.openspecChanges.filter((c) => !c.archived);

  const gates: ReadinessGate[] = [];
  const unticked = activeChanges.reduce((n, c) => n + Math.max(0, c.total - c.ticked), 0);
  gates.push(
    activeChanges.length === 0
      ? { id: 'spec', label: 'OpenSpec change validated', status: 'missing', detail: 'No active OpenSpec change found under openspec/changes.' }
      : {
          id: 'spec',
          label: 'OpenSpec change validated',
          status: unticked === 0 ? 'passed' : 'blocked',
          detail: unticked === 0
            ? `${activeChanges.length} active change(s), all tasks ticked.`
            : `${activeChanges.length} active change(s) with ${unticked} unticked task(s).`,
        },
  );
  const pendingBlocking = counts.running + counts.awaitingReview;
  gates.push(
    pendingBlocking === 0
      ? { id: 'review', label: 'Tasks reviewed and integrated', status: counts.total === 0 ? 'missing' : 'passed', detail: counts.total === 0 ? 'No tasks exist yet.' : `${counts.integrated} integrated; no task is running or awaiting review.` }
      : { id: 'review', label: 'Tasks reviewed and integrated', status: 'blocked', detail: `${counts.running} running, ${counts.awaitingReview} awaiting review. Merge stays human.` },
  );
  gates.push(
    scripts.test === null
      ? { id: 'test', label: 'Tests pass', status: 'missing', detail: 'No package.json test script found; run the project tests manually.' }
      : { id: 'test', label: 'Tests pass', status: 'not-run', detail: `Test command: ${scripts.test}. DevWeft reads facts only and never fakes a test result.` },
  );
  gates.push(
    scripts.build === null
      ? { id: 'build', label: 'Build succeeds', status: 'missing', detail: 'No package.json build script found; run the project build manually.' }
      : { id: 'build', label: 'Build succeeds', status: 'not-run', detail: `Build command: ${scripts.build}. DevWeft reads facts only and never fakes a build result.` },
  );
  gates.push({
    id: 'merge',
    label: 'Protected-branch merge',
    status: hasGit ? 'human-required' : 'missing',
    detail: hasGit ? `Human action with git${branch ? ` on branch ${branch}` : ''}. DevWeft never merges into it automatically.` : 'No Git repository at the project path.',
  });
  gates.push({
    id: 'deploy',
    label: 'Production deploy',
    status: 'human-required',
    detail: 'Human action only. DevWeft never deploys automatically and discloses this before release.',
  });

  const ready = hasGit && activeChanges.length > 0 && unticked === 0 && pendingBlocking === 0 && counts.total > 0;
  const summary = ready
    ? 'Checks pass in DevWeft. Merge and deploy remain human actions.'
    : `Not ready: ${[
        activeChanges.length === 0 ? 'no active OpenSpec change' : unticked > 0 ? `${unticked} unticked spec task(s)` : '',
        pendingBlocking > 0 ? `${counts.running} running / ${counts.awaitingReview} awaiting review` : '',
        counts.total === 0 ? 'no tasks yet' : '',
        !hasGit ? 'no Git repository' : '',
      ].filter((s) => s !== '').join(', ') || 'finish the blocked gates'}.`;

  return {
    projectId: input.projectId,
    ready,
    summary,
    counts,
    gates,
    openspecChanges: input.openspecChanges.map((c) => ({ ...c })),
    facts: {
      hasGit,
      hasOpenSpec,
      hasGraphify,
      branch,
      buildCommand: scripts.build,
      testCommand: scripts.test,
    },
    autoDeploy: false,
  };
}
