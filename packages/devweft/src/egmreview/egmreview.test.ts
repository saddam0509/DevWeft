import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import type { Candidate, EligibilityContext, ModelEntry } from '../models/index.ts';
import { egmCloneDir, EGM_PINNED_COMMIT } from '../agentplugins/index.ts';
import { defaultRolesConfig } from '../roles/index.ts';
import type { SandboxBackend, SandboxHandle, SandboxSpec } from '../sandbox/index.ts';
import type { EvidenceStore } from '../evidence/index.ts';
import type { TaskRow } from '../store/index.ts';
import {
  EGM_REVIEW_TIMEOUT_MS,
  locateEgmPluginRoot,
  parseConsolidatedReport,
  prepareReviewFolder,
  resolveReviewerAgent,
  runEgmReview,
} from './index.ts';
import type { EgmReviewDeps, EgmReviewFileSystem, ReviewerResolution } from './index.ts';

// M10-02 (ADR-042): the EGM review runner. Fake sandbox + fake runner
// everywhere — no tokens, no network, no credentials. The parser
// fixture is the real headless proof report.

const PROOF = readFileSync(
  join(process.cwd(), 'docs/research/evidence/egm-proof/consolidated_review_report.md'),
  'utf8',
);

const NOW = Date.parse('2026-12-11T10:00:00Z');

const task: TaskRow = {
  id: 't1',
  projectId: 'p1',
  title: 'Build the thing (openspec/changes/m10-02-egm-review-step)',
  objective: 'Ship the EGM review step.',
  acceptanceCriteria: 'Reviews run before start.',
  scopeIn: 'Runner and wiring.',
  scopeOut: 'TUI rendering.',
  sourceRequirement: 'DW-005',
  status: 'ready',
  attempt: 2,
};

function depsWith(root: string, over: Partial<EgmReviewDeps> = {}): { deps: EgmReviewDeps; specs: SandboxSpec[]; evidence: Array<Record<string, unknown>>; dir: string } {
  const specs: SandboxSpec[] = [];
  const evidence: Array<Record<string, unknown>> = [];
  const dir = mkdtempSync(join(tmpdir(), 'devweft-egm-'));
  void root;
  const fs: EgmReviewFileSystem = {
    exists: (p) => existsSync(p),
    readFile: (p) => { try { return readFileSync(p, 'utf8'); } catch { return null; } },
    writeFile: (p, content) => { mkdirSync(join(p, '..'), { recursive: true }); writeFileSync(p, content); },
    mkdirp: (p) => { mkdirSync(p, { recursive: true }); },
    listDir: (p) => { try { return readdirSync(p); } catch { return []; } },
  };
  const sandbox: SandboxBackend = {
    async levels() { return [{ level: 'L0', available: true, label: 'L0' }]; },
    async run(spec) {
      specs.push(spec);
      const cwd = spec.cwd ?? dir;
      mkdirSync(cwd, { recursive: true });
      for (const name of ['zoom_out_report.md', 'comprehension_report.md', 'critic_report.md', 'intermediate_zoom_out_report.md', 'consolidated_review_report.md']) {
        writeFileSync(join(cwd, name), name === 'consolidated_review_report.md' ? PROOF : `# ${name}\n`);
      }
      const handle: SandboxHandle = {
        level: 'L0',
        label: 'L0',
        stdout: Readable.from(['{"ok":true}\n']),
        stderr: Readable.from([]),
        stdin: null,
        exit: Promise.resolve({ code: 0, signal: null, reason: 'completed' }),
        stop: async () => undefined,
        detail: 'fake',
      };
      return handle;
    },
  };
  const evidenceStore: EvidenceStore = {
    record(input) {
      evidence.push({ ...input, content: String(input.content) });
      return {
        id: evidence.length, taskId: input.taskId, projectId: 'p1', attempt: input.attempt,
        kind: input.kind, sha256: '0'.repeat(64), size: Buffer.byteLength(String(input.content)), engine: input.engine ?? null, recordedAt: NOW,
      };
    },
    verify() { throw new Error('not used'); },
    listForAttempt() { return []; },
    checkResult() { throw new Error('not used'); },
  } as EvidenceStore;
  const deps: EgmReviewDeps = {
    sandbox,
    commandRunner: {
      async run(command, args) {
        void command; void args;
        return { code: 0, stdout: '', stderr: '' };
      },
    },
    evidence: evidenceStore,
    fileSystem: fs,
    dataRoot: dir,
    level: 'L0',
    now: () => NOW,
    claudeExecutable: '/usr/bin/claude',
    ...over,
  };
  return { deps, specs, evidence, dir };
}

const reviewerClaude: ReviewerResolution = { kind: 'claude-code', activeModel: 'anthropic/claude-x', agent: 'claude-code' };

function cleanup(...dirs: string[]): void {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
}

// --- Parser ---

test('parser reads the real proof report: 3 blockers, 10 majors, 11 nits', () => {
  const counts = parseConsolidatedReport(PROOF);
  assert.equal(counts.blockers, 3);
  assert.equal(counts.majors, 10);
  assert.equal(counts.nits, 11);
});

test('parser yields nulls for missing or unreadable reports, never throws', () => {
  assert.deepEqual(parseConsolidatedReport(null), { blockers: null, majors: null, nits: null });
  assert.deepEqual(parseConsolidatedReport(''), { blockers: null, majors: null, nits: null });
  assert.deepEqual(parseConsolidatedReport('# No findings here\n'), { blockers: null, majors: null, nits: null });
  const corrupted = PROOF.replace(/### A\d+\./g, '### X?.');
  const counts = parseConsolidatedReport(corrupted);
  assert.equal(counts.blockers, 3, 'verdict sentence still readable');
  assert.equal(counts.majors, 10);
});

// --- Reviewer resolution ---

test('resolveReviewerAgent: non-Claude reviewer is unavailable, Claude is runnable', () => {
  const entry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, limit: { context: 100000 } };
  const cand = (provider: string, model: string): Candidate => ({
    provider, model, entry, listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { signedIn: true },
  });
  const quota: EligibilityContext = {
    role: 'reviewer', minContext: 0, now: NOW,
    policy: { spend: 'budget', approvedUnknown: new Set() },
    project: { trainingConsent: true },
  };
  const roles = defaultRolesConfig();
  roles.assignments.find((a) => a.role === 'reviewer')!.chain = ['acme/reviewer-x'];
  const other = resolveReviewerAgent({ roles, candidates: [cand('acme', 'reviewer-x')], quota });
  assert.equal(other.kind, 'unavailable');
  assert.match(other.reason ?? '', /not Claude Code/);

  const roles2 = defaultRolesConfig();
  roles2.assignments.find((a) => a.role === 'reviewer')!.chain = ['anthropic/claude-x'];
  const claude = resolveReviewerAgent({ roles: roles2, candidates: [cand('anthropic', 'claude-x')], quota });
  assert.equal(claude.kind, 'claude-code');
  assert.equal(claude.agent, 'claude-code');

  const none = resolveReviewerAgent({ roles: defaultRolesConfig(), candidates: [], quota });
  assert.equal(none.kind, 'unavailable');
});

// --- Folder assembly + plugin root ---

test('prepareReviewFolder builds plan.md from the objective, copies change docs, git inits', async () => {
  const { deps, dir } = depsWith('');
  try {
    const srcRoot = join(dir, 'repo');
    mkdirSync(join(srcRoot, 'openspec/changes/m10-02-egm-review-step'), { recursive: true });
    writeFileSync(join(srcRoot, 'openspec/changes/m10-02-egm-review-step/proposal.md'), '# Proposal\n');
    writeFileSync(join(srcRoot, 'openspec/changes/m10-02-egm-review-step/design.md'), '# Design\n');
    const calls: string[][] = [];
    deps.commandRunner = {
      async run(command, args) { calls.push([command, ...args]); return { code: 0, stdout: '', stderr: '' }; },
    };
    const prepared = await prepareReviewFolder(deps, task, srcRoot);
    const plan = readFileSync(prepared.planPath, 'utf8');
    assert.match(plan, /Ship the EGM review step\./);
    assert.match(plan, /Acceptance criteria/);
    assert.deepEqual(prepared.copiedDocs.sort(), ['design.md', 'proposal.md']);
    assert.equal(readFileSync(join(prepared.reviewDir, 'proposal.md'), 'utf8'), '# Proposal\n');
    assert.ok(calls.some((c) => c[0] === 'git' && c[1] === 'init' && c[2] === prepared.reviewDir));
  } finally {
    cleanup(dir);
  }
});

test('locateEgmPluginRoot finds .claude-plugin/plugin.json by search', async () => {
  const { deps, dir } = depsWith('');
  try {
    const clone = egmCloneDir(deps.dataRoot);
    mkdirSync(join(clone, '.claude-plugin'), { recursive: true });
    writeFileSync(join(clone, '.claude-plugin/plugin.json'), '{"name":"egm"}');
    assert.equal(locateEgmPluginRoot(clone, deps.fileSystem), clone);
    assert.equal(locateEgmPluginRoot(join(dir, 'missing'), deps.fileSystem), null);
  } finally {
    cleanup(dir);
  }
});

// --- Full run ---

test('runEgmReview executes the proven argv, collects reports and evidence, parses counts', async () => {
  const { deps, specs, evidence, dir } = depsWith('');
  try {
    const clone = egmCloneDir(deps.dataRoot);
    mkdirSync(join(clone, '.claude-plugin'), { recursive: true });
    writeFileSync(join(clone, '.claude-plugin/plugin.json'), '{"name":"egm"}');
    const checkoutCalls: string[][] = [];
    deps.commandRunner = {
      async run(command, args) {
        checkoutCalls.push([command, ...args]);
        return { code: 0, stdout: '', stderr: '' };
      },
    };
    const result = await runEgmReview({ task, trigger: 'manual', reviewer: reviewerClaude }, deps);
    assert.equal(result.outcome, 'completed', result.reason);
    assert.equal(result.blockers, 3);
    assert.equal(result.majors, 10);
    assert.equal(result.nits, 11);
    assert.equal(result.reports.length, 5);
    assert.equal(specs.length, 1);
    const spec = specs[0]!;
    assert.equal(spec.command, '/usr/bin/claude');
    assert.deepEqual(spec.args, [
      '-p',
      '/egm:egm-review plan.md uninterrupted',
      '--plugin-dir',
      clone,
      '--allowedTools',
      'Read,Write,Glob,Grep,Agent',
      '--output-format',
      'json',
    ]);
    assert.deepEqual(spec.writablePaths, [result.reviewDir]);
    assert.deepEqual(spec.readOnlyPaths, [clone]);
    assert.ok(checkoutCalls.some((c) => c[0] === 'git' && c[1] === '-C' && c[3] === 'checkout' && c[4] === EGM_PINNED_COMMIT), JSON.stringify(checkoutCalls));
    assert.ok(evidence.length >= 5, 'every stage report recorded as evidence');
    assert.ok(evidence.every((e) => e.engine === 'egm' && e.kind === 'log'));
  } finally {
    cleanup(dir);
  }
});

test('runEgmReview with a non-Claude reviewer is unavailable and runs nothing', async () => {
  const { deps, specs, dir } = depsWith('');
  try {
    const result = await runEgmReview(
      { task, trigger: 'manual', reviewer: { kind: 'unavailable', activeModel: 'acme/x', agent: 'acme', reason: 'reviewer agent acme/x is not Claude Code' } },
      deps,
    );
    assert.equal(result.outcome, 'unavailable');
    assert.equal(specs.length, 0, 'no process started');
    assert.equal(result.reviewDir, null);
  } finally {
    cleanup(dir);
  }
});

test('runEgmReview times out, stops the tree, and collects what exists', async () => {
  const { deps, dir } = depsWith('');
  try {
    const clone = egmCloneDir(deps.dataRoot);
    mkdirSync(join(clone, '.claude-plugin'), { recursive: true });
    writeFileSync(join(clone, '.claude-plugin/plugin.json'), '{"name":"egm"}');
    let stopped = false;
    deps.sandbox = {
      async levels() { return [{ level: 'L0', available: true, label: 'L0' }]; },
      async run(spec) {
        const cwd = spec.cwd ?? dir;
        writeFileSync(join(cwd, 'zoom_out_report.md'), '# partial\n');
        const handle: SandboxHandle = {
          level: 'L0', label: 'L0',
          stdout: Readable.from([]), stderr: Readable.from([]), stdin: null,
          exit: new Promise(() => undefined),
          stop: async () => { stopped = true; },
          detail: 'fake-hang',
        };
        return handle;
      },
    };
    deps.timeoutMs = 50;
    const result = await runEgmReview({ task, trigger: 'before-start', reviewer: reviewerClaude }, deps);
    assert.equal(result.outcome, 'failed');
    assert.equal(stopped, true);
    assert.deepEqual(result.reports, ['zoom_out_report.md']);
    assert.equal(result.blockers, null);
    assert.match(result.reason ?? '', /timed out/);
    assert.equal(EGM_REVIEW_TIMEOUT_MS, 30 * 60 * 1000);
  } finally {
    cleanup(dir);
  }
});
