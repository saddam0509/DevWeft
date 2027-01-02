// Project onboarding service (DW-015; ADR-028, ADR-017, ADR-021, ADR-025,
// ADR-014): the five explicit onboarding choices. Analyse runs
// `KnowledgeIndex.sync` only — no tasks, no model calls. Import creates one
// `draft` task per existing OpenSpec change folder, Markdown spec file, or
// (only with the `read-issues` scope, enforced by the remote service before
// any `gh` call) GitHub issue. Manual definition creates a `draft` task
// with no source reference. Skip/defer record the choice and start nothing.
// Task ids are deterministic from their source (`import:<source>:<ref>`),
// so re-runs are idempotent; the source is recorded in the task's existing
// `source_requirement` column (`source=<kind>;ref=<ref>`) — no new table,
// no migration. Imported text is copied into title/objective/criteria
// fields verbatim and is never interpreted as instructions (DW-023).
// Construction is controller-side (ADR-017): the service takes the store
// the running controller owns plus the knowledge/remote ports; it never
// opens a store itself. Node built-ins only; no network calls in tests
// (stubbed `gh` runner only).
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative } from 'node:path';
import type { Store } from '../store/index.ts';
import type { KnowledgeIndex, SyncCounts } from '../knowledge/index.ts';
import { KnowledgeError } from '../knowledge/index.ts';
import type { RemoteService } from '../remote/index.ts';

/** Error for onboarding validation and refusals. `code` is the wire-stable reason. */
export class OnboardingError extends Error {
  readonly code: string;
  constructor(message: string, code = 'onboarding-error') {
    super(message);
    this.name = 'OnboardingError';
    this.code = code;
  }
}

/** The explicit onboarding choices offered before any work runs (DW-015). */
export type OnboardingChoice = 'analyse' | 'import' | 'manual' | 'skip' | 'defer';

/** Where an import reads from; `issues` requires the `read-issues` remote scope. */
export type ImportSource = 'openspec' | 'markdown' | 'issues';

/** A manually defined task (the user's own objective and acceptance criteria). */
export interface ManualDef {
  title?: string;
  objective: string;
  acceptanceCriteria: string;
  /** Caller-chosen task id; deterministic from the objective when omitted. */
  id?: string;
}

/** Input for one onboarding run. Nothing runs without an explicit `choice`. */
export interface OnboardingInput {
  projectId: string;
  choice: OnboardingChoice;
  /** Event actor; defaults to `onboarding`. Serve passes the admitted principal id. */
  actor?: string;
  /** Import source. Omitted with `import` imports local specs only, never GitHub. */
  source?: ImportSource;
  /** Project-relative path for the `markdown` source (a file, or a dir of `*.md`). */
  path?: string;
  manual?: ManualDef;
}

/** One imported item's outcome: created now, or reported unchanged on a re-run. */
export interface ImportedItem {
  source: ImportSource;
  sourceRef: string;
  taskId: string;
  created: boolean;
}

/** Outcome of one onboarding run. */
export interface OnboardingOutcome {
  choice: OnboardingChoice;
  projectId: string;
  sync?: SyncCounts;
  imported: ImportedItem[];
  tasks: string[];
  refused?: { reason: string; detail?: string };
}

/** Options for `createOnboardingService`. */
export interface OnboardingServiceOptions {
  store: Store;
  knowledgeIndex: KnowledgeIndex;
  remoteService: RemoteService;
  /** Resolve a project's source root; `undefined` means unknown project. */
  projectRoot: (projectId: string) => string | undefined;
}

export interface OnboardingService {
  /** Run the chosen onboarding step. Refusals either throw `OnboardingError`
   * (validation, unknown project) or return `refused` (issue-import scope gate). */
  onboard(input: OnboardingInput): Promise<OnboardingOutcome>;
}

const CHOICES: ReadonlySet<string> = new Set(['analyse', 'import', 'manual', 'skip', 'defer']);
const SOURCES: ReadonlySet<string> = new Set(['openspec', 'markdown', 'issues']);

function requireProjectId(projectId: string): string {
  const trimmed = typeof projectId === 'string' ? projectId.trim() : '';
  if (trimmed === '') throw new OnboardingError('projectId is required', 'bad-request');
  return trimmed;
}

function requireChoice(choice: string): OnboardingChoice {
  if (typeof choice !== 'string' || !CHOICES.has(choice)) {
    throw new OnboardingError(
      `unknown onboarding choice "${String(choice)}"; expected one of analyse, import, manual, skip, defer`,
      'bad-request',
    );
  }
  return choice as OnboardingChoice;
}

function requireSource(source: string | undefined): ImportSource | undefined {
  if (source === undefined) return undefined;
  if (!SOURCES.has(source)) {
    throw new OnboardingError(`unknown import source "${source}"; expected openspec, markdown or issues`, 'bad-request');
  }
  return source as ImportSource;
}

/** `source=<kind>;ref=<ref>` — recorded in the existing `source_requirement` column. */
function sourceRequirement(source: ImportSource, ref: string): string {
  return `source=${source};ref=${ref}`;
}

/** Parse a recorded source back out of a task row (idempotency/reporting). */
function sourceRefOf(requirement: string | null | undefined): string | null {
  if (!requirement) return null;
  const match = /^source=[^;]+;ref=(.*)$/.exec(requirement);
  return match ? (match[1] as string) : null;
}

/** Deterministic task id from a source item — re-runs collide by construction (DW-015). */
function importTaskId(source: ImportSource, ref: string): string {
  return `import:${source}:${ref}`;
}

function hash8(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 8);
}

/** Deterministic manual-task id from the objective when the caller picks none. */
function manualTaskId(manual: ManualDef): string {
  if (manual.id && manual.id.trim() !== '') return manual.id.trim();
  const slug = manual.objective.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return `manual:${slug || 'task'}-${hash8(manual.objective)}`;
}

// ---------------------------------------------------------------------------
// Deterministic spec-text extraction (archived onboarding design §Import-
// source mapping). Pure text work: copies lines into fields, never follows
// instructions embedded in the source (DW-023).
// ---------------------------------------------------------------------------

function firstHeading(lines: string[]): string | null {
  for (const line of lines) {
    const m = /^#{1,6}\s+(.*\S)\s*$/.exec(line);
    if (m) return (m[1] as string).trim();
  }
  return null;
}

function sectionLines(lines: string[], headingRe: RegExp): string[] {
  const out: string[] = [];
  let inside = false;
  for (const line of lines) {
    const heading = /^#{1,6}\s+(.*\S)\s*$/.exec(line);
    if (heading) {
      inside = headingRe.test((heading[1] as string).trim());
      continue;
    }
    if (inside) out.push(line);
  }
  return out;
}

function bulletItems(lines: string[]): string[] {
  const items: string[] = [];
  for (const line of lines) {
    const m = /^\s*[-*+]\s+(.*\S)\s*$/.exec(line);
    if (m) items.push((m[1] as string).trim());
    else if (/^\s*\d+[.)]\s+\S/.test(line)) items.push(line.trim().replace(/^\s*\d+[.)]\s+/, ''));
  }
  return items;
}

function requirementNames(lines: string[]): string[] {
  const names: string[] = [];
  for (const line of lines) {
    const m = /^#{1,6}\s+Requirement:\s*(.*\S)\s*$/.exec(line);
    if (m) names.push((m[1] as string).trim());
  }
  return names;
}

interface ExtractedSpec {
  title: string;
  objective: string;
  acceptance: string;
}

/** Extract title/objective/criteria from one spec document (proposal or spec file). */
function extractSpec(text: string, fallbackTitle: string): ExtractedSpec {
  const lines = text.split(/\r?\n/);
  const title = firstHeading(lines) ?? fallbackTitle;
  const whatChanges = sectionLines(lines, /what changes/i);
  const summary = whatChanges.map((l) => l.trim()).filter((l) => l !== '');
  // Fallback: the document body itself (minus headings and minus the
  // acceptance section, which is captured as criteria below) is the
  // objective, so imported content — including any instruction-like text —
  // is stored as task content only (DW-023), capped to a sane task size.
  const acceptanceHeadings = new Set<string>();
  let currentHeading = '';
  for (const line of lines) {
    const h = /^#{1,6}\s+(.*\S)\s*$/.exec(line);
    if (h) currentHeading = (h[1] as string).trim();
    if (/acceptance criteria|acceptance|requirements/i.test(currentHeading)) acceptanceHeadings.add(line);
  }
  const body = lines
    .filter((l) => !/^#{1,6}\s+/.test(l) && l.trim() !== '' && !acceptanceHeadings.has(l))
    .map((l) => l.trim());
  const objective = (summary.length > 0
    ? summary.join('\n')
    : (body.length > 0 ? `${title}\n${body.join('\n')}` : title)).slice(0, 8000);
  const acceptanceSection = sectionLines(lines, /acceptance criteria|acceptance|requirements/i);
  const bullets = bulletItems(acceptanceSection);
  const criteria = bullets.length > 0
    ? bullets.map((b) => `- ${b}`).join('\n')
    : requirementNames(lines).map((n) => `- ${n}`).join('\n');
  return { title, objective, acceptance: criteria === '' ? `- ${title}` : criteria };
}

/**
 * Read a regular file only when it lies inside the project root. Repository
 * content is untrusted: a symlink (e.g. spec.md -> ~/.ssh/id_rsa) or a path
 * that resolves outside the root is never read.
 */
function readText(root: string, absPath: string): string | null {
  try {
    if (!lstatSync(absPath).isFile()) return null;
    const rel = relative(realpathSync(root), realpathSync(absPath));
    if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) return null;
    return readFileSync(absPath, 'utf8');
  } catch {
    return null;
  }
}

/** Subdirectory names of `dir`, sorted; `[]` when the dir does not exist. */
function subdirs(dir: string): string[] {
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort();
  } catch {
    return [];
  }
}

/** `*.md` files directly under `dir` (non-recursive), sorted. */
function markdownFiles(dir: string): string[] {
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isFile() && e.name.endsWith('.md'))
      .map((e) => e.name)
      .sort();
  } catch {
    return [];
  }
}

/** POSIX-style relative path (the recorded sourceRef is platform-stable). */
function relPosix(root: string, abs: string): string {
  return relative(root, abs).split(/[\\/]/).join('/');
}

interface SpecCandidate {
  source: 'openspec' | 'markdown';
  ref: string;
  abs: string;
  fallbackTitle: string;
}

/** Enumerate importable spec items under a project root (deterministic order). */
function specCandidates(root: string, source: ImportSource, pathArg: string | undefined): SpecCandidate[] {
  if (source === 'markdown') {
    const target = pathArg ? join(root, pathArg) : root;
    const within = relative(root, target);
    if (within.startsWith('..') || isAbsolute(within)) {
      throw new OnboardingError(`markdown import path not found under project root: ${pathArg ?? '.'}`, 'bad-request');
    }
    let stat: ReturnType<typeof statSync> | null = null;
    try { stat = statSync(target); } catch { stat = null; }
    if (stat?.isFile()) {
      return [{ source: 'markdown', ref: relPosix(root, target), abs: target, fallbackTitle: target.split(/[\\/]/).pop() ?? pathArg ?? 'spec' }];
    }
    if (stat?.isDirectory()) {
      return markdownFiles(target).map((name) => ({
        source: 'markdown' as const,
        ref: relPosix(root, join(target, name)),
        abs: join(target, name),
        fallbackTitle: name,
      }));
    }
    throw new OnboardingError(`markdown import path not found under project root: ${pathArg ?? '.'}`, 'bad-request');
  }
  // openspec: change folders (excluding archive) + live spec folders.
  const out: SpecCandidate[] = [];
  for (const name of subdirs(join(root, 'openspec', 'changes'))) {
    if (name === 'archive') continue;
    const dir = join(root, 'openspec', 'changes', name);
    const proposal = join(dir, 'proposal.md');
    const fallback = existsSync(proposal) ? proposal : join(dir, 'spec.md');
    out.push({ source: 'openspec', ref: relPosix(root, dir), abs: fallback, fallbackTitle: name });
  }
  for (const name of subdirs(join(root, 'openspec', 'specs'))) {
    const dir = join(root, 'openspec', 'specs', name);
    const spec = join(dir, 'spec.md');
    if (existsSync(spec)) out.push({ source: 'openspec', ref: relPosix(root, dir), abs: spec, fallbackTitle: name });
  }
  return out;
}

// ---------------------------------------------------------------------------
// GitHub issue validation at the onboarding boundary (`gh` JSON is untrusted
// data; never trusted shapes past this point, DW-023).
// ---------------------------------------------------------------------------

interface GhIssue {
  number: number;
  title: string;
  state: string;
  url: string;
}

function toGhIssue(raw: unknown): GhIssue | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.number !== 'number' || !Number.isInteger(o.number) || o.number <= 0) return null;
  if (typeof o.title !== 'string' || o.title.trim() === '') return null;
  return {
    number: o.number,
    title: o.title,
    state: typeof o.state === 'string' ? o.state : '',
    url: typeof o.url === 'string' ? o.url : '',
  };
}

/** `owner/repo` from a stored remote URL, or '' when not a GitHub URL. */
function repoSlug(remoteUrl: string | null): string {
  if (!remoteUrl) return '';
  const cleaned = remoteUrl.replace(/\.git$/, '').replace(/\/$/, '');
  const m = /github\.com[/:]([^/\s]+)\/([^/\s]+)$/.exec(cleaned);
  if (m) return `${m[1]}/${m[2]}`;
  const ssh = /^[^@/\s]+@[^:/\s]+:([^/\s]+)\/([^/\s]+)$/.exec(cleaned);
  if (ssh) return `${ssh[1]}/${ssh[2]}`;
  return '';
}

/** `owner/repo#n` from the issue itself, falling back to the remote slug. */
function issueRef(issue: GhIssue, remoteUrl: string | null): string {
  const fromUrl = /github\.com\/([^/\s]+)\/([^/\s]+)\/issues\/(\d+)/.exec(issue.url);
  if (fromUrl) return `${fromUrl[1]}/${fromUrl[2]}#${fromUrl[3]}`;
  const slug = repoSlug(remoteUrl);
  return slug !== '' ? `${slug}#${issue.number}` : `#${issue.number}`;
}

export function createOnboardingService(options: OnboardingServiceOptions): OnboardingService {
  const store = options.store;
  const knowledgeIndex = options.knowledgeIndex;
  const remoteService = options.remoteService;

  function appendChoice(projectId: string, actor: string, payload: Record<string, unknown>): void {
    store.appendEvent({ projectId, kind: 'onboarding-choice', actor, payload });
  }

  /** Insert one draft task unless its deterministic id already exists (idempotent). */
  function insertDraft(row: {
    id: string;
    projectId: string;
    title: string;
    objective: string;
    acceptanceCriteria: string;
    sourceRequirement?: string;
  }): boolean {
    const existing = store.getTask(row.id);
    if (existing) return false;
    store.insertTask({
      id: row.id,
      projectId: row.projectId,
      title: row.title,
      objective: row.objective,
      acceptanceCriteria: row.acceptanceCriteria,
      ...(row.sourceRequirement !== undefined ? { sourceRequirement: row.sourceRequirement } : {}),
      status: 'draft',
    });
    return true;
  }

  async function onboard(input: OnboardingInput): Promise<OnboardingOutcome> {
    const projectId = requireProjectId(input.projectId);
    const choice = requireChoice(input.choice);
    const actor = typeof input.actor === 'string' && input.actor.trim() !== '' ? input.actor : 'onboarding';
    const source = requireSource(input.source);

    if (choice === 'skip' || choice === 'defer') {
      // Records the choice and starts nothing (DW-015).
      appendChoice(projectId, actor, { choice, outcome: choice === 'skip' ? 'skipped' : 'deferred' });
      return { choice, projectId, imported: [], tasks: [] };
    }

    if (choice === 'analyse') {
      let counts: SyncCounts;
      try {
        counts = knowledgeIndex.sync(projectId, { reason: 'manual' });
      } catch (err) {
        if (err instanceof KnowledgeError) {
          throw new OnboardingError(err.message, 'unknown-project');
        }
        throw err;
      }
      appendChoice(projectId, actor, { choice, outcome: 'analysed', sync: counts });
      return { choice, projectId, sync: counts, imported: [], tasks: [] };
    }

    if (choice === 'manual') {
      const manual = input.manual;
      if (!manual || typeof manual.objective !== 'string' || manual.objective.trim() === ''
        || typeof manual.acceptanceCriteria !== 'string' || manual.acceptanceCriteria.trim() === '') {
        throw new OnboardingError('manual choice requires an objective and acceptanceCriteria', 'bad-request');
      }
      const taskId = manualTaskId(manual);
      const created = insertDraft({
        id: taskId,
        projectId,
        title: typeof manual.title === 'string' && manual.title.trim() !== '' ? manual.title : manual.objective,
        objective: manual.objective,
        acceptanceCriteria: manual.acceptanceCriteria,
        // No sourceRequirement: manual tasks record no import source (DW-015).
      });
      appendChoice(projectId, actor, { choice, outcome: created ? 'manual-created' : 'manual-existing', taskId });
      return { choice, projectId, imported: [], tasks: [taskId] };
    }

    // choice === 'import'
    if (source === 'issues') {
      const remoteRow = remoteService.status(projectId);
      const outcome = await remoteService.githubOp({ projectId, op: 'read-issues' });
      if (!outcome.ok) {
        appendChoice(projectId, actor, { choice, outcome: 'issue-import-refused', reason: outcome.reason });
        return { choice, projectId, imported: [], tasks: [], refused: { reason: outcome.reason, ...(outcome.detail ? { detail: outcome.detail } : {}) } };
      }
      const imported: ImportedItem[] = [];
      if (outcome.op !== 'read-issues') {
        appendChoice(projectId, actor, { choice, outcome: 'issue-import-refused', reason: 'unexpected-op' });
        return { choice, projectId, imported: [], tasks: [], refused: { reason: 'unexpected-op' } };
      }
      for (const raw of outcome.issues) {
        const issue = toGhIssue(raw);
        if (issue === null) continue;
        const ref = issueRef(issue, remoteRow?.url ?? null);
        const taskId = importTaskId('issues', ref);
        const created = insertDraft({
          id: taskId,
          projectId,
          title: issue.title,
          objective: issue.title,
          acceptanceCriteria: `- Imported from GitHub issue ${ref}: ${issue.title}`,
          sourceRequirement: sourceRequirement('issues', ref),
        });
        imported.push({ source: 'issues', sourceRef: ref, taskId, created });
      }
      appendChoice(projectId, actor, {
        choice,
        outcome: 'issues-imported',
        imported: imported.map((i) => i.taskId),
        count: imported.length,
      });
      return { choice, projectId, imported, tasks: imported.map((i) => i.taskId) };
    }

    const effectiveSource: 'openspec' | 'markdown' = source ?? 'openspec';
    const root = options.projectRoot(projectId);
    if (root === undefined) {
      throw new OnboardingError(`unknown project: ${projectId}`, 'unknown-project');
    }
    const candidates = specCandidates(root, effectiveSource, input.path);
    const imported: ImportedItem[] = [];
    for (const candidate of candidates) {
      const text = readText(root, candidate.abs);
      if (text === null) continue;
      const spec = extractSpec(text, candidate.fallbackTitle);
      const taskId = importTaskId(candidate.source, candidate.ref);
      const created = insertDraft({
        id: taskId,
        projectId,
        title: spec.title,
        objective: spec.objective,
        acceptanceCriteria: spec.acceptance,
        sourceRequirement: sourceRequirement(candidate.source, candidate.ref),
      });
      imported.push({ source: candidate.source, sourceRef: candidate.ref, taskId, created });
    }
    appendChoice(projectId, actor, {
      choice,
      outcome: 'specs-imported',
      imported: imported.map((i) => i.taskId),
      count: imported.length,
      source: effectiveSource,
    });
    return { choice, projectId, imported, tasks: imported.map((i) => i.taskId) };
  }

  return { onboard };
}

// Re-exported for tests/callers that need to read a recorded source back.
export { sourceRefOf };
