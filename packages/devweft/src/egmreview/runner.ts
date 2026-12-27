// EGM review runner (M10-02, ADR-042): assemble a fresh review folder
// from the task objective plus any OpenSpec change documents, pin the
// EGM clone, and run the proven headless argv through the sandbox
// backend. The review folder is writable; the pinned clone is
// read-only. Serve owns the store events; this module returns a
// discriminated result and records evidence through the injected seam.

import { join } from 'node:path';
import { egmCloneDir, ensureEgmClone } from '../agentplugins/index.ts';
import { previewRoles } from '../roles/index.ts';
import type { TaskRow } from '../store/index.ts';
import { parseConsolidatedReport } from './parse.ts';
import {
  EGM_REPORT_FILES,
  type EgmReviewDeps,
  type EgmReviewInput,
  type EgmReviewResult,
  type PreparedReviewFolder,
  type ReviewerResolution,
  type ReviewerResolutionInput,
} from './types.ts';

/** Overall review timeout (ms): 30 minutes (M10-02). */
export const EGM_REVIEW_TIMEOUT_MS = 30 * 60 * 1000;

/** Change documents copied into the review folder when present. */
const CHANGE_DOCS = ['proposal.md', 'design.md', 'tasks.md'] as const;

/** Default reviewer agent mapping: `anthropic/*` runs Claude Code. */
export function defaultReviewerAgentResolver(providerModel: string): string | null {
  const slash = providerModel.indexOf('/');
  if (slash <= 0) return null;
  const provider = providerModel.slice(0, slash).trim().toLowerCase();
  if (provider === 'anthropic') return 'claude-code';
  return provider === '' ? null : provider;
}

/**
 * Resolve the reviewer-role agent through `previewRoles` (M10-02).
 * Only `claude-code` can run EGM; no active reviewer or any other
 * agent yields `unavailable` with a plain-language reason — never a
 * fallback to another agent or a paid model.
 */
export function resolveReviewerAgent(input: ReviewerResolutionInput): ReviewerResolution {
  const preview = previewRoles(input.roles, input.candidates, input.quota);
  const row = preview.roles.find((r) => r.role === 'reviewer');
  if (!row || row.active === null) {
    return {
      kind: 'unavailable',
      activeModel: null,
      agent: null,
      reason: 'no eligible reviewer candidate is configured',
    };
  }
  const resolve = input.resolveAgent ?? defaultReviewerAgentResolver;
  const agent = resolve(row.active);
  if (agent !== 'claude-code') {
    return {
      kind: 'unavailable',
      activeModel: row.active,
      agent,
      reason: `reviewer agent ${row.active} is not Claude Code; EGM runs only under Claude Code`,
    };
  }
  return { kind: 'claude-code', activeModel: row.active, agent };
}

function sanitizeStamp(iso: string): string {
  return iso.replace(/[^0-9A-Za-z]+/g, '-').replace(/^-+|-+$/g, '') || 'run';
}

function planMarkdown(task: TaskRow): string {
  const parts: string[] = [];
  const title = (task.title ?? '').trim();
  parts.push(title ? `# ${title}` : `# Task ${task.id}`);
  const body = (task.objective ?? '').trim();
  if (body) parts.push(body);
  const acceptance = (task.acceptanceCriteria ?? '').trim();
  if (acceptance) parts.push('## Acceptance criteria\n\n' + acceptance);
  const scopeIn = (task.scopeIn ?? '').trim();
  if (scopeIn) parts.push('## Scope\n\n' + scopeIn);
  const scopeOut = (task.scopeOut ?? '').trim();
  if (scopeOut) parts.push('## Out of scope\n\n' + scopeOut);
  const source = (task.sourceRequirement ?? '').trim();
  if (source) parts.push('## Source requirement\n\n' + source);
  return parts.join('\n\n') + '\n';
}

/** The change name a task names, from its title / source requirement. */
export function changeNameForTask(task: TaskRow): string | null {
  const candidates = [task.title ?? '', task.sourceRequirement ?? ''];
  for (const text of candidates) {
    const m = /openspec\/changes\/([A-Za-z0-9][A-Za-z0-9._-]*)/.exec(text)
      ?? /\b(m\d{2}-[a-z0-9][a-z0-9-]*)\b/.exec(text);
    if (m) return m[1] as string;
  }
  return null;
}

function pickChangeFolder(deps: EgmReviewDeps, sourceRoot: string | null | undefined, task: TaskRow): string | null {
  if (!sourceRoot) return null;
  const changesDir = join(sourceRoot, 'openspec', 'changes');
  const named = changeNameForTask(task);
  if (named) {
    const p = join(changesDir, named);
    return deps.fileSystem.exists(p) ? p : null;
  }
  const entries = deps.fileSystem.listDir(changesDir)
    .filter((n) => n !== 'archive' && !n.startsWith('.'));
  if (entries.length === 1) return join(changesDir, entries[0] as string);
  return null;
}

/**
 * Assemble a fresh review folder: `plan.md` from the task objective
 * plus copies of the change's proposal/design/tasks when a checkout
 * or repository provides them, then `git init` (argv, injected runner).
 */
export async function prepareReviewFolder(
  deps: EgmReviewDeps,
  task: TaskRow,
  sourceRoot: string | null | undefined,
): Promise<PreparedReviewFolder> {
  const now = deps.now ?? Date.now;
  const stamp = sanitizeStamp(new Date(now()).toISOString());
  const reviewDir = join(deps.dataRoot, 'egm-reviews', sanitizeStamp(task.id), stamp);
  deps.fileSystem.mkdirp(reviewDir);

  const planPath = join(reviewDir, 'plan.md');
  deps.fileSystem.writeFile(planPath, planMarkdown(task));

  const copiedDocs: string[] = [];
  const changeDir = pickChangeFolder(deps, sourceRoot, task);
  if (changeDir) {
    for (const doc of CHANGE_DOCS) {
      const src = join(changeDir, doc);
      const text = deps.fileSystem.readFile(src);
      if (text !== null) {
        deps.fileSystem.writeFile(join(reviewDir, doc), text);
        copiedDocs.push(doc);
      }
    }
  }

  const commands: string[][] = [];
  commands.push(['git', 'init', reviewDir]);
  await deps.commandRunner.run('git', ['init', reviewDir], { timeoutMs: 120_000 });

  return { reviewDir, planPath, copiedDocs, commands };
}

/**
 * Locate the EGM plugin root: the folder holding
 * `.claude-plugin/plugin.json` under the clone (bounded search; the
 * clone root itself qualifies at v0.2.0). `null` when absent.
 */
export function locateEgmPluginRoot(cloneDir: string, fs: EgmReviewDeps['fileSystem'], maxDepth = 3): string | null {
  const walk = (dir: string, depth: number): string | null => {
    if (fs.exists(join(dir, '.claude-plugin', 'plugin.json'))) return dir;
    if (depth >= maxDepth) return null;
    for (const name of fs.listDir(dir)) {
      if (name.startsWith('.') || name === 'node_modules') continue;
      const found = walk(join(dir, name), depth + 1);
      if (found) return found;
    }
    return null;
  };
  return walk(cloneDir, 0);
}

function envForRun(deps: EgmReviewDeps): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(deps.env ?? {})) {
    if (typeof v === 'string' && v !== '') env[k] = v;
  }
  if (!env.PATH) env.PATH = '/usr/local/bin:/usr/bin:/bin';
  return env;
}

function unavailableResult(reviewer: ReviewerResolution, reason: string, extra: Partial<EgmReviewResult> = {}): EgmReviewResult {
  return {
    outcome: 'unavailable',
    reviewerAgent: reviewer.agent,
    blockers: null,
    majors: null,
    nits: null,
    reviewDir: null,
    reports: [],
    reason,
    ...extra,
  };
}

/**
 * Run one EGM review (M10-02). Serve appends the started/finished
 * events around this call; the runner records evidence for every
 * stage report found and returns tolerant counts. A non-Claude
 * reviewer (or a missing plugin root / `claude` binary) is
 * `unavailable` with a reason — no folder is prepared and no other
 * agent is invoked.
 */
export async function runEgmReview(input: EgmReviewInput, deps: EgmReviewDeps): Promise<EgmReviewResult> {
  const reviewer = input.reviewer;
  if (reviewer.kind !== 'claude-code' || reviewer.agent !== 'claude-code') {
    return unavailableResult(
      reviewer,
      reviewer.reason ?? 'the reviewer agent is not Claude Code; EGM runs only under Claude Code',
    );
  }

  const cloneDir = egmCloneDir(deps.dataRoot);
  const commands: string[][] = [];
  const ensured = await ensureEgmClone(
    {
      commandRunner: deps.commandRunner,
      fileSystem: {
        exists: (p) => deps.fileSystem.exists(p),
        isSymlink: () => false,
        symlink: () => { throw new Error('symlink not used by the EGM clone'); },
        readFile: () => { throw new Error('readFile not used by the EGM clone'); },
        writeFile: () => { throw new Error('writeFile not used by the EGM clone'); },
        mkdirp: (p) => deps.fileSystem.mkdirp(p),
      },
      dataRoot: deps.dataRoot,
      homeDir: '',
    },
    commands,
  );
  if (!ensured.ok) {
    return unavailableResult(reviewer, `pinned EGM clone unavailable: ${ensured.detail}`, { egmCloneDir: cloneDir });
  }

  const pluginRoot = locateEgmPluginRoot(cloneDir, deps.fileSystem);
  if (pluginRoot === null) {
    return unavailableResult(
      reviewer,
      'EGM plugin root not found under the pinned clone (.claude-plugin/plugin.json missing)',
      { egmCloneDir: cloneDir },
    );
  }

  const claudeExecutable = deps.claudeExecutable;
  if (claudeExecutable === null) {
    return unavailableResult(reviewer, 'claude executable not found on this machine', {
      egmCloneDir: cloneDir,
      pluginRoot,
    });
  }

  const prepared = await prepareReviewFolder(deps, input.task, input.sourceRoot);
  const reviewDir = prepared.reviewDir;

  const args = [
    '-p',
    '/egm:egm-review plan.md uninterrupted',
    '--plugin-dir',
    pluginRoot,
    '--allowedTools',
    'Read,Write,Glob,Grep,Agent',
    '--output-format',
    'json',
  ];

  const timeoutMs = deps.timeoutMs ?? EGM_REVIEW_TIMEOUT_MS;
  let handle;
  try {
    handle = await deps.sandbox.run(
      {
        command: claudeExecutable ?? 'claude',
        args,
        cwd: reviewDir,
        writablePaths: [reviewDir],
        readOnlyPaths: [cloneDir],
        network: true,
        env: envForRun(deps),
      },
      deps.level,
    );
  } catch (err) {
    return {
      outcome: 'failed',
      reviewerAgent: reviewer.agent,
      blockers: null,
      majors: null,
      nits: null,
      reviewDir,
      reports: [],
      reason: `sandbox run failed to start: ${err instanceof Error ? err.message : String(err)}`,
      egmCloneDir: cloneDir,
      pluginRoot,
    };
  }

  let timedOut = false;
  let stdout = '';
  const collecting = (async () => {
    try {
      const chunks: Buffer[] = [];
      for await (const chunk of handle.stdout as AsyncIterable<Buffer | string>) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      stdout = Buffer.concat(chunks).toString('utf8');
    } catch {
      // Stream errors never invent output; the exit detail carries it.
    }
  })();

  const exit = await Promise.race([
    handle.exit.then((e) => ({ timedOut: false, exit: e })),
    new Promise<{ timedOut: true }>((resolve) => {
      const timer = setTimeout(() => resolve({ timedOut: true }), timeoutMs);
      timer.unref?.();
    }),
  ]);

  if (exit.timedOut) {
    timedOut = true;
    await handle.stop().catch(() => undefined);
  }
  await Promise.race([collecting, new Promise((r) => setTimeout(r, 1_000))]);

  const reports: string[] = [];
  let consolidated: string | null = null;
  for (const name of EGM_REPORT_FILES) {
    const text = deps.fileSystem.readFile(join(reviewDir, name));
    if (text === null) continue;
    reports.push(name);
    if (name === 'consolidated_review_report.md') consolidated = text;
    try {
      deps.evidence.record({
        taskId: input.task.id,
        attempt: input.task.attempt ?? 0,
        kind: 'log',
        content: Buffer.from(text, 'utf8'),
        engine: 'egm',
      });
    } catch {
      // Evidence recording must never turn a finished review into a crash;
      // the report files remain in the review folder for the record.
    }
  }
  if (stdout.trim() !== '') {
    try {
      deps.evidence.record({
        taskId: input.task.id,
        attempt: input.task.attempt ?? 0,
        kind: 'log',
        content: Buffer.from(stdout, 'utf8'),
        engine: 'egm',
      });
    } catch {
      // Same rationale as above.
    }
  }

  const counts = parseConsolidatedReport(consolidated);
  const exitDetail = timedOut
    ? 'review timed out after 30 minutes; collected whatever reports exist'
    : exit.timedOut === false
      ? (exit.exit.reason === 'sandbox-unavailable'
        ? `sandbox unavailable: ${handle.detail}`
        : exit.exit.code !== 0
          ? `claude exited ${exit.exit.code} (${exit.exit.reason})`
          : '')
      : '';

  const completed = consolidated !== null && !timedOut && exitDetail === '';
  return {
    outcome: completed ? 'completed' : 'failed',
    reviewerAgent: reviewer.agent,
    blockers: counts.blockers,
    majors: counts.majors,
    nits: counts.nits,
    reviewDir,
    reports,
    ...(completed ? {} : { reason: exitDetail || 'consolidated review report was not produced' }),
    egmCloneDir: cloneDir,
    pluginRoot,
    ...(exitDetail ? { exitDetail } : {}),
  };
}
