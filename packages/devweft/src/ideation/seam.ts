// Ideation seam binder (ai-requirements-chat-and-spec-pipeline): adapts the
// pure ideation port to the store, project registry and spec-sync contract.
// Injected into createApiServer as `ideation`; absent seams answer 501.

import { randomBytes } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { IdeationSeam, SeamOutcome } from '../api/index.ts';
import type { SyncResult } from '../specsync/index.ts';
import { commitSpecFiles, committedTasksText } from '../specsync/index.ts';
import type {
  CreateIdeationSessionInput,
  IdeationMessageRow,
  IdeationSessionRow,
} from '../store/index.ts';
import {
  IdeationError,
  exportBrsToProject,
  parseIdeationConfig,
  draftPromptTurns,
  draftTasksFromText,
  readProjectFile,
  parseConversationDraft,
  plainDraftText,
  policyRefusal,
  readOpenSpecTaskItems,
  renderBrsMarkdown,
  requestIdeationReply,
  scaffoldOpenSpecChange,
  validateOpenSpecDefault,
  validateSlug,
  type ConversationDraft,
  type DraftTask,
  type IdeationConfig,
  type IdeationDeps,
  type IdeationStream,
  type IdeationTurn,
  type OpenSpecValidationResult,
} from './index.ts';

export interface IdeationTaskLink {
  id: string;
  title: string;
  changeName: string;
  specItemId: string;
}

export interface IdeationStorePort {
  listIdeationSessions(): IdeationSessionRow[];
  createIdeationSession(input: CreateIdeationSessionInput): IdeationSessionRow;
  getIdeationSession(id: string): IdeationSessionRow | null;
  updateIdeationSessionRoute(id: string, route: Pick<CreateIdeationSessionInput, 'adapter' | 'model' | 'baseUrl' | 'command' | 'costClass' | 'policy'>): IdeationSessionRow;
  renameIdeationSession(id: string, title: string): IdeationSessionRow;
  deleteIdeationSession(id: string): boolean;
  addIdeationMessage(sessionId: string, role: string, content: string): IdeationMessageRow;
  listIdeationMessages(sessionId: string): IdeationMessageRow[];
  listTasks(projectId: string): Array<{ id: string; title?: string | null; changeName?: string | null; specItemId?: string | null; status: string }>;
  updateTaskFields(id: string, fields: { title?: string; changeName?: string; specItemId?: string }): void;
}

export interface IdeationSeamDeps {
  store: IdeationStorePort;
  /** Registered project root, or null when the project/session has none. */
  projectRoot(projectId: string): string | null;
  /** Existing specSync contract (`controller.syncSpecs`). */
  syncSpecs(projectId: string, changeName: string, actor: string): SyncResult;
  /** Controller task create; absent in pure seam tests. */
  createTask?: (input: IdeationTaskLink & { projectId: string; objective?: string; acceptanceCriteria?: string; dependencies?: string[] }) => unknown;
  requestReply?: typeof requestIdeationReply;
  validateOpenSpec?: (projectRoot: string, slug: string) => Promise<OpenSpecValidationResult>;
  ideationDeps?: IdeationDeps;
}

function errorOutcome(err: unknown): SeamOutcome {
  if (err instanceof IdeationError) {
    return { status: err.status, body: { error: { code: err.code, message: err.message } } };
  }
  throw err;
}

function configFromRow(row: IdeationSessionRow): IdeationConfig {
  return {
    adapter: row.adapter as IdeationConfig['adapter'],
    model: row.model,
    baseUrl: row.baseUrl,
    command: row.command,
    costClass: row.costClass as IdeationConfig['costClass'],
    policy: row.policy as IdeationConfig['policy'],
    projectId: row.projectId,
    title: row.title,
  };
}

function turnsFrom(messages: IdeationMessageRow[]): IdeationTurn[] {
  return messages.map((m) => ({
    role: m.role === 'assistant' ? 'assistant' : m.role === 'system' ? 'system' : 'user',
    content: m.content,
  }));
}

/** Build the API ideation seam over the real store and project registry. */
export function createIdeationSeam(deps: IdeationSeamDeps): IdeationSeam {
  const reply = deps.requestReply ?? requestIdeationReply;
  const validate = deps.validateOpenSpec ?? validateOpenSpecDefault;

  const requireSession = (id: string): IdeationSessionRow => {
    const session = deps.store.getIdeationSession(id);
    if (!session) throw new IdeationError(`unknown ideation session: ${id}`, 404, 'not-found');
    return session;
  };
  const requireRoot = (session: IdeationSessionRow): string => {
    if (session.projectId === null) {
      throw new IdeationError('session has no projectId: create the session with a registered project to export or draft', 400, 'bad-request');
    }
    const root = deps.projectRoot(session.projectId);
    if (root === null) throw new IdeationError(`no repository path registered for project ${session.projectId}`, 404, 'not-found');
    return root;
  };

  // Shared by sendMessage and sendMessageStream (chat-streaming): same gate and storage rules.
  const send = async (id: string, content: string, stream?: IdeationStream): Promise<SeamOutcome> => {
    try {
      const session = requireSession(id);
      const config = { ...configFromRow(session), cwd: session.projectId ? deps.projectRoot(session.projectId) : null };
      const refusal = policyRefusal(config);
      if (refusal !== null) return { status: 403, body: { error: { code: 'policy-refused', message: refusal } } };
      // A retry after a provider error re-sends the unanswered last user turn: do not store it twice.
      const last = deps.store.listIdeationMessages(id).at(-1);
      if (!(last?.role === 'user' && last.content === content)) deps.store.addIdeationMessage(id, 'user', content);
      const turns = turnsFrom(deps.store.listIdeationMessages(id));
      const result = await reply(config, turns, deps.ideationDeps, stream);
      if (stream?.signal?.aborted) {
        return { status: 499, body: { error: { code: 'aborted', message: 'client stopped the reply' }, messages: deps.store.listIdeationMessages(id) } };
      }
      if (!result.ok) {
        return { status: result.status, body: { error: { code: result.code, message: result.message }, messages: deps.store.listIdeationMessages(id) } };
      }
      deps.store.addIdeationMessage(id, 'assistant', result.content);
      const next = deps.store.getIdeationSession(id) as IdeationSessionRow;
      return { status: 200, body: { session: next, messages: deps.store.listIdeationMessages(id) } };
    } catch (err) {
      return errorOutcome(err);
    }
  };

  // draft-from-conversation: ask the chat's own route for a structured draft.
  // Any failure returns the reason; the caller then drafts the template.
  const askDraft = async (session: IdeationSessionRow, messages: IdeationMessageRow[]): Promise<{ draft: ConversationDraft } | { reason: string }> => {
    const turns = turnsFrom(messages).filter((t) => t.role !== 'system');
    if (!turns.some((t) => t.role === 'user')) return { reason: 'the conversation is empty' };
    const config = { ...configFromRow(session), cwd: session.projectId ? deps.projectRoot(session.projectId) : null };
    const refusal = policyRefusal(config);
    if (refusal !== null) return { reason: `policy: ${refusal}` };
    const res = await reply(config, draftPromptTurns(session.title, turns), deps.ideationDeps);
    if (!res.ok) return { reason: `${res.code === 'policy-refused' ? 'policy' : 'model call failed'}: ${res.message.slice(0, 300)}` };
    const parsed = parseConversationDraft(res.content);
    return parsed.ok ? { draft: parsed.draft } : { reason: `parse: ${parsed.reason}` };
  };

  return {
    listSessions: () => ({ sessions: deps.store.listIdeationSessions() }),

    createSession(body, seed): SeamOutcome {
      try {
        const config = parseIdeationConfig(body);
        const refusal = policyRefusal(config);
        if (refusal !== null) return { status: 403, body: { error: { code: 'policy-refused', message: refusal } } };
        if (config.projectId !== null && deps.projectRoot(config.projectId) === null) {
          return { status: 404, body: { error: { code: 'not-found', message: `unknown project: ${config.projectId}` } } };
        }
        const id = `ide_${randomBytes(6).toString('hex')}`;
        const session = deps.store.createIdeationSession({
          id,
          projectId: config.projectId,
          title: config.title,
          adapter: config.adapter,
          model: config.model,
          baseUrl: config.baseUrl,
          command: config.command,
          costClass: config.costClass,
          policy: config.policy,
        });
        if (seed !== undefined) deps.store.addIdeationMessage(id, 'system', seed);
        return { status: 201, body: { session, messages: deps.store.listIdeationMessages(id) } };
      } catch (err) {
        return errorOutcome(err);
      }
    },

    getSession(id): SeamOutcome {
      try {
        const session = requireSession(id);
        return { status: 200, body: { session, messages: deps.store.listIdeationMessages(id) } };
      } catch (err) {
        return errorOutcome(err);
      }
    },

    // web-chat-workspace: switch the model/route mid-chat. Same parse and
    // free-only gate as createSession; title and project stay fixed.
    updateRoute(id, body): SeamOutcome {
      try {
        const session = requireSession(id);
        const config = parseIdeationConfig({ ...body, title: session.title, projectId: session.projectId });
        const refusal = policyRefusal(config);
        if (refusal !== null) return { status: 403, body: { error: { code: 'policy-refused', message: refusal } } };
        const next = deps.store.updateIdeationSessionRoute(id, {
          adapter: config.adapter,
          model: config.model,
          baseUrl: config.baseUrl,
          command: config.command,
          costClass: config.costClass,
          policy: config.policy,
        });
        return { status: 200, body: { session: next, messages: deps.store.listIdeationMessages(id) } };
      } catch (err) {
        return errorOutcome(err);
      }
    },

    // web-chat-manage: rename keeps route and transcript; title is 1–120 chars after trim.
    renameSession(id, body): SeamOutcome {
      try {
        requireSession(id);
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        if (title === '' || title.length > 120) {
          return { status: 400, body: { error: { code: 'bad-request', message: 'title must be 1–120 characters' } } };
        }
        return { status: 200, body: { session: deps.store.renameIdeationSession(id, title) } };
      } catch (err) {
        return errorOutcome(err);
      }
    },

    // web-chat-manage: removes only the chat; BRS/OpenSpec files already written stay.
    deleteSession(id): SeamOutcome {
      if (!deps.store.deleteIdeationSession(id)) {
        return { status: 404, body: { error: { code: 'not-found', message: `unknown ideation session: ${id}` } } };
      }
      return { status: 200, body: { deleted: id } };
    },

    sendMessage: (id, content) => send(id, content),

    sendMessageStream: (id, content, stream) => send(id, content, stream),

    exportBrs(id, slug, overwrite): SeamOutcome {
      try {
        validateSlug(slug);
        const session = requireSession(id);
        const root = requireRoot(session);
        const markdown = renderBrsMarkdown(session.title, turnsFrom(deps.store.listIdeationMessages(id)));
        const out = exportBrsToProject(root, slug, markdown, { overwrite });
        // Like a drafted OpenSpec change, the BRS lives on ai/integration and reaches main
        // with the person's merge. A loose file would make the tree dirty and block the
        // next step (draft OpenSpec, new tasks).
        if (existsSync(join(root, '.git'))) {
          // This chat's own uncommitted OpenSpec draft is DevWeft's output, not unrelated work: commit it with the BRS.
          const changeRel = `openspec/changes/${slug}`;
          const changeDir = join(root, changeRel);
          const ownDraft = existsSync(changeDir)
            ? readdirSync(changeDir, { recursive: true, encoding: 'utf8' })
              .filter((f) => statSync(join(changeDir, f)).isFile())
              .map((f) => `${changeRel}/${f.split('\\').join('/')}`)
            : [];
          const edits = [{ relPath: out.relativePath, content: markdown },
            ...ownDraft.map((rel) => ({ relPath: rel, content: readFileSync(join(root, rel), 'utf8') }))];
          const published = commitSpecFiles(root, edits, `ideation: BRS ${slug} (DevWeft)`,
            { dirtyExemptPaths: edits.map((e) => e.relPath) });
          rmSync(out.path, { force: true });
          if (published.status !== 'refused' && ownDraft.length > 0) rmSync(changeDir, { recursive: true, force: true });
          if (published.status === 'refused') {
            return { status: 409, body: { error: { code: 'sync-refused', message: published.message ?? 'Could not commit the BRS.' }, path: out.relativePath } };
          }
          return { status: 200, body: { path: out.relativePath, absolutePath: out.path, ...(published.status === 'noop' ? { unchanged: true } : { committed: 'ai/integration' }) } };
        }
        return { status: 200, body: { path: out.relativePath, absolutePath: out.path } };
      } catch (err) {
        return errorOutcome(err);
      }
    },

    async draftOpenSpec(id, slug, syncRequested = true, overwrite = false): Promise<SeamOutcome> {
      try {
        validateSlug(slug);
        const session = requireSession(id);
        const root = requireRoot(session);
        const messages = deps.store.listIdeationMessages(id);
        const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant')?.content ?? '';
        const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
        const summary = (lastAssistant !== '' ? lastAssistant : lastUser).trim();
        const changeDir = join(root, 'openspec', 'changes', slug);
        const found = existsSync(changeDir) || committedTasksText(root, slug) !== null;
        if (found && !syncRequested && !overwrite) {
          return { status: 409, body: { error: { code: 'conflict', message: `OpenSpec change already exists: openspec/changes/${slug}. Tick "Overwrite existing" to draft it again, or use Validate & create tasks to continue with it.` } } };
        }
        // Overwrite drafts afresh from the conversation; the new commit replaces the files on ai/integration.
        if (found && overwrite) rmSync(changeDir, { recursive: true, force: true });
        const inTree = existsSync(changeDir);
        // web-only-journey: a drafted change lives on ai/integration (like a
        // New task stub), so it reaches main with the person's merge.
        const committedTasks = inTree || overwrite ? null : committedTasksText(root, slug);
        const existing = inTree || committedTasks !== null;
        // A new change is drafted from the conversation, or the template with the reason.
        const asked = existing ? null : await askDraft(session, messages);
        let draft = asked !== null && 'draft' in asked ? asked.draft : undefined;
        let info: { drafted?: 'model' | 'template'; draftReason?: string } = asked === null ? {} : draft ? { drafted: 'model' } : { drafted: 'template', draftReason: (asked as { reason: string }).reason };
        let scaffold = existing
          ? { dir: join(root, 'openspec', 'changes', slug), relativePath: `openspec/changes/${slug}`, files: [] as string[] }
          : scaffoldOpenSpecChange({ projectRoot: root, slug, title: session.title, summary, ...(draft ? { draft } : {}) });
        let validation = committedTasks !== null
          ? { ok: true, output: 'validated when drafted (committed on ai/integration)' } as OpenSpecValidationResult
          : await validate(root, slug);
        if (!validation.ok && draft) {
          // A model draft that fails strict validation falls back to the template.
          rmSync(scaffold.dir, { recursive: true, force: true });
          draft = undefined;
          info = { drafted: 'template', draftReason: `validation: ${validation.output.slice(0, 300)}` };
          scaffold = scaffoldOpenSpecChange({ projectRoot: root, slug, title: session.title, summary });
          validation = await validate(root, slug);
        }
        if (!validation.ok) {
          return {
            status: 422,
            body: {
              error: { code: 'validation-failed', message: 'OpenSpec validation failed. The lines below say what to fix.', issues: validation.output },
              change: scaffold.relativePath,
              validation,
              ...info,
            },
          };
        }
        // Drafted objective/acceptance by tasks.md item id (renderDraftFiles numbers them 1.1, 1.2, …).
        // From this call's draft, else read back from the drafted tasks.md (sync is usually a later call).
        const draftTasks = draft
          ? new Map<string, DraftTask>(draft.tasks.map((t, i) => [`1.${i + 1}`, t]))
          : draftTasksFromText(committedTasks ?? readProjectFile(root, `openspec/changes/${slug}/tasks.md`) ?? '');
        // Taken before publishing removes the working-tree copy.
        const taskItems = committedTasks !== null ? taskItemsFromText(committedTasks) : readOpenSpecTaskItems(root, slug);
        if (scaffold.files.length > 0) {
          const rels = scaffold.files.map((f) => `${scaffold.relativePath}/${f}`);
          const published = commitSpecFiles(root, rels.map((rel) => ({ relPath: rel, content: readFileSync(join(root, rel), 'utf8') })),
            `ideation: draft ${slug} (DevWeft)`, { dirtyExemptPaths: rels });
          const isGit = existsSync(join(root, '.git'));
          // Identical untracked copies would block the later merge of ai/integration;
          // a refused publish removes the draft too (the chat can redraft it).
          if (published.status !== 'refused' || isGit) rmSync(scaffold.dir, { recursive: true, force: true });
          if (published.status === 'refused' && isGit) {
            return { status: 409, body: { error: { code: 'sync-refused', message: published.message ?? 'Could not commit the drafted change.' }, change: scaffold.relativePath, validation, ...info } };
          }
        }
        if (!syncRequested) {
          return { status: 200, body: { change: scaffold.relativePath, validation, synced: false, ...info } };
        }
        const projectId = session.projectId as string;
        // Link controller tasks to the change's dotted-decimal tasks.md items
        // (reusing an existing unlinked task id, or creating a linked task).
        const createdTasks: Array<{ id: string; specItemId: string; title: string }> = [];
        const updatedTasks: Array<{ id: string; specItemId: string; title: string }> = [];
        const tasks = [...deps.store.listTasks(projectId)];
        // sequential-drafted-tasks: a model draft lists tasks in build order,
        // so each created task depends on the task for the previous item.
        let previousTaskId: string | undefined;
        for (const item of taskItems) {
          const linked = tasks.find((t) => t.changeName === slug && t.specItemId === item.id);
          if (linked) {
            previousTaskId = linked.id;
            if ((linked.title ?? '') !== item.title) {
              deps.store.updateTaskFields(linked.id, { title: item.title });
              linked.title = item.title;
              updatedTasks.push({ id: linked.id, specItemId: item.id, title: item.title });
            }
            continue;
          }
          const baseId = `${slug}-${item.id.replace(/\./g, '-')}`;
          const unlinked = tasks.find((t) => t.id === baseId && !t.changeName);
          if (unlinked) {
            deps.store.updateTaskFields(unlinked.id, { title: item.title, changeName: slug, specItemId: item.id });
            unlinked.title = item.title;
            unlinked.changeName = slug;
            unlinked.specItemId = item.id;
            previousTaskId = unlinked.id;
            updatedTasks.push({ id: unlinked.id, specItemId: item.id, title: item.title });
            continue;
          }
          let taskId = baseId;
          let suffix = 2;
          while (tasks.some((t) => t.id === taskId)) taskId = `${baseId}-${suffix++}`;
          if (!deps.createTask) continue;
          // A draft needs an objective and acceptance criteria before the
          // scheduler will run it: the drafted ones, else derived from the spec item.
          const drafted = draftTasks.get(item.id);
          deps.createTask({
            id: taskId, projectId, title: item.title, changeName: slug, specItemId: item.id,
            objective: drafted ? `${plainDraftText(drafted.objective)} (OpenSpec change ${slug}, tasks.md item ${item.id}.)` : `${item.title} (OpenSpec change ${slug}, tasks.md item ${item.id}; read openspec/changes/${slug}/ first).`,
            acceptanceCriteria: drafted ? plainDraftText(drafted.acceptance) : `Item ${item.id} is done as the specs in openspec/changes/${slug}/ describe, and its tasks.md checkbox is ticked.`,
            // Drafted tasks are in build order: each waits for the previous one (sequential-drafted-tasks).
            ...(drafted && previousTaskId ? { dependencies: [previousTaskId] } : {}),
          });
          previousTaskId = taskId;
          tasks.push({ id: taskId, title: item.title, changeName: slug, specItemId: item.id, status: 'draft' });
          createdTasks.push({ id: taskId, specItemId: item.id, title: item.title });
        }
        const taskSync = { created: createdTasks, updated: updatedTasks };
        const sync = deps.syncSpecs(projectId, slug, 'ideation');
        if (sync.status === 'refused') {
          return {
            status: 409,
            body: {
              error: { code: 'sync-refused', message: sync.message ?? 'spec sync refused' },
              change: scaffold.relativePath,
              validation,
              sync,
              tasks: taskSync,
              ...info,
            },
          };
        }
        // Creating or linking tasks is real work even when every checkbox
        // already matches its task status; report it instead of a bare noop.
        const reportedSync = sync.status === 'noop' && createdTasks.length + updatedTasks.length > 0
          ? { ...sync, status: 'linked', message: `linked ${createdTasks.length} created and ${updatedTasks.length} updated task(s); checkbox state already matched` }
          : sync;
        return { status: 200, body: { change: scaffold.relativePath, validation, sync: reportedSync, tasks: taskSync, ...info } };
      } catch (err) {
        return errorOutcome(err);
      }
    },
  };
}

/** Dotted-decimal task items from a committed tasks.md (same rules as readOpenSpecTaskItems). */
function taskItemsFromText(text: string): Array<{ id: string; title: string; ticked: boolean }> {
  const items: Array<{ id: string; title: string; ticked: boolean }> = [];
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*-\s+\[([ xX])\]\s+(\S+)\s+(.*)$/.exec(line);
    if (!match || !/^[0-9]+(\.[0-9]+)*$/.test(match[2] as string)) continue;
    items.push({ id: match[2] as string, title: (match[3] as string).replace(/\s*<!--[^>]*-->\s*$/, '').trim() || (match[2] as string), ticked: match[1] !== ' ' });
  }
  return items;
}
