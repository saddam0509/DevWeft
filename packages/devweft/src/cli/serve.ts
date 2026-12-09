// `devweft serve` (ADR-018, ADR-038): opens the store in the platform data
// root, loads config, creates the controller, starts the loopback API and
// the scheduler tick. Writes `<data>/livedata.json` for client discovery
// and `<data>/ui-url.txt` with the one-time UI bootstrap URL. No real
// workers are started here — worker execution wiring is M1-12/M1-13.

import { join } from 'node:path';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createLogger } from '../log/index.ts';
import type { Logger } from '../log/index.ts';
import { loadConfig } from '../config/index.ts';
import type { Config } from '../config/index.ts';
import { createController } from '../controller/index.ts';
import type { Controller, ProjectSettings } from '../controller/index.ts';
import { createApiServer } from '../api/index.ts';
import type { ApiServer } from '../api/index.ts';
import type { TaskCommandHandler, TaskCommandRequest, TaskCommandResult } from '../api/index.ts';
import type { Candidate, SpendPolicy } from '../models/index.ts';
import { EXIT_OK, EXIT_FAILURE } from './client.ts';
import type { CliIo } from './index.ts';

export interface ServeOptions {
  roots: DataRoots;
  port?: number;
  tickMs?: number;
  signal?: AbortSignal;
}

/**
 * Build scheduler candidates from config `allowedRunners` (`provider/model`
 * keys) only (deferred M1-08, ADR-021/038). An identifier alone states no
 * price, listing or capabilities, so invent none: the entry stays empty and
 * unlisted, with no overlay. `eligible()` therefore reports the runner
 * unverified and not leased (ADR-021) while tasks still promote to `ready`
 * under the scheduler tick; a real catalogue entry lands with its owner task.
 */
export function candidatesFromConfig(config: Config): Candidate[] {
  const runners = config.get('allowedRunners') as string[];
  const candidates: Candidate[] = [];
  for (const key of runners) {
    const slash = key.indexOf('/');
    if (slash <= 0) continue;
    candidates.push({
      provider: key.slice(0, slash),
      model: key.slice(slash + 1),
      entry: {},
      listed: false,
    } satisfies Candidate);
  }
  return candidates;
}

/**
 * Remove this instance's discovery files (`livedata.json`, `ui-url.txt`) at
 * shutdown, guarded by the owning-instance check in `livedata.json`
 * (`pid === process.pid`). If a replacement instance has already taken over
 * discovery, both files belong to it and are preserved (ADR-017). Exported
 * for the focused serve test; `processPid` is injectable so the test models
 * the old instance shutting down after the replacement wrote the files.
 */
export function removeOwnedDiscoveryFiles(dataRootPath: string, processPid: number = process.pid): void {
  const livePath = join(dataRootPath, 'livedata.json');
  if (!existsSync(livePath)) return;
  let ownerPid: number | undefined;
  try {
    const parsed = JSON.parse(readFileSync(livePath, 'utf8')) as { pid?: number };
    ownerPid = parsed.pid;
  } catch { /* unreadable live data: ownership unproven, preserve both files */ }
  if (ownerPid !== processPid) return;
  for (const file of ['livedata.json', 'ui-url.txt']) {
    try {
      rmSync(join(dataRootPath, file), { force: true });
    } catch { /* discovery cleanup is best-effort */ }
  }
}

function controllerOptionsFor(config: Config, projects: ProjectSettings[]) {
  const spend = config.get('spendPolicy');
  const policy: SpendPolicy = {
    spend: spend === 'budget' ? 'budget' : 'free-only',
    approvedUnknown: new Set<string>(),
  };
  return { policy, candidates: candidatesFromConfig(config), projects };
}

class ServeHandler implements TaskCommandHandler {
  private controller: Controller;
  private readonly store: Store;
  private readonly projects = new Map<string, ProjectSettings>();
  private readonly config: Config;
  private readonly actor: string;
  private readonly dataRootPath: string;

  constructor(store: Store, config: Config, actor: string, dataRootPath: string) {
    this.store = store;
    this.config = config;
    this.actor = actor;
    this.dataRootPath = dataRootPath;
    this.controller = this.buildController();
  }

  private buildController(): Controller {
    const { policy, candidates } = controllerOptionsFor(this.config, [...this.projects.values()]);
    return createController(this.store, { policy, candidates, projects: [...this.projects.values()] });
  }

  private ensureProject(projectId: string): void {
    if (!this.projects.has(projectId)) {
      this.projects.set(projectId, { id: projectId, trainingConsent: false });
      // Recreate the controller so the new project joins the tick snapshot.
      // The store is the source of truth; only the in-memory taskCtx resets
      // (role/minContext defaults are deterministic).
      this.controller = this.buildController();
    }
  }

  /** Run one scheduler tick over the current controller. */
  tick(): void {
    this.controller.tick();
  }

  /** Register a project discovered at startup (seeding) without a task row. */
  registerProject(projectId: string): void {
    this.ensureProject(projectId);
  }

  async handleCommand(request: TaskCommandRequest): Promise<TaskCommandResult> {
    const body = (request.body ?? {}) as Record<string, unknown>;
    try {
      if (request.method === 'POST' && request.path === '/v1/tasks') {
        const projectId = typeof body.projectId === 'string' ? body.projectId : '';
        const id = typeof body.id === 'string' ? body.id : '';
        if (projectId === '' || id === '') {
          return envelope(400, 'bad-request', 'projectId and id are required');
        }
        this.ensureProject(projectId);
        const task = this.controller.createTask({
          id,
          projectId,
          title: typeof body.title === 'string' ? body.title : undefined,
          objective: typeof body.objective === 'string' ? body.objective : undefined,
          acceptanceCriteria: typeof body.acceptanceCriteria === 'string' ? body.acceptanceCriteria : undefined,
          scopeIn: typeof body.scopeIn === 'string' ? body.scopeIn : undefined,
          scopeOut: typeof body.scopeOut === 'string' ? body.scopeOut : undefined,
          sourceRequirement: typeof body.sourceRequirement === 'string' ? body.sourceRequirement : undefined,
          expectedTests: typeof body.expectedTests === 'string' ? body.expectedTests : undefined,
          dependencies: Array.isArray(body.dependencies) ? (body.dependencies as string[]) : undefined,
          branch: typeof body.branch === 'string' ? body.branch : undefined,
          baseRef: typeof body.baseRef === 'string' ? body.baseRef : undefined,
        });
        return { status: 201, body: { task: serializeTask(task) } };
      }

      const commandsMatch = /^\/v1\/tasks\/([^/]+)\/commands$/.exec(request.path);
      if (commandsMatch) {
        const taskId = decodeURIComponent(commandsMatch[1] as string);
        const command = typeof body.command === 'string' ? body.command : '';
        const task = this.controller.getTask(taskId);
        if (!task) return envelope(404, 'not-found', `task ${taskId} not found`);
        this.ensureProject(task.projectId);
        switch (command) {
          case 'review': {
            const verdict = body.verdict === 'fail' ? 'fail' : 'pass';
            const reviewer = typeof body.reviewer === 'string' ? body.reviewer : this.actor;
            const notes = typeof body.notes === 'string' ? body.notes : undefined;
            const moved = this.controller.recordReview(taskId, verdict, reviewer, notes);
            return { status: 200, body: { task: serializeTask(moved) } };
          }
          case 'resume': {
            // checkpointed/blocked -> ready is the declared recovery edge;
            // the scheduler re-leases on the next tick.
            const moved = this.controller.transition(taskId, 'ready', { actor: this.actor, reason: 'cli-resume' });
            return { status: 200, body: { task: serializeTask(moved) } };
          }
          case 'checkout': {
            const checkoutPath = join(this.dataRootPath, 'checkouts', task.projectId, task.id);
            return {
              status: 200,
              body: { taskId: task.id, projectId: task.projectId, branch: task.branch ?? null, checkoutPath },
            };
          }
          case 'integrate': {
            const moved = this.controller.integrate(taskId, this.actor);
            return { status: 200, body: { task: serializeTask(moved) } };
          }
          default:
            return envelope(400, 'bad-request', `unknown task command "${command}"`);
        }
      }

      const approveMatch = /^\/v1\/tasks\/([^/]+)\/approve-merge$/.exec(request.path);
      if (approveMatch) {
        const taskId = decodeURIComponent(approveMatch[1] as string);
        const task = this.controller.getTask(taskId);
        if (!task) return envelope(404, 'not-found', `task ${taskId} not found`);
        // Protected-branch merge approval is DISABLED in M1 (architect
        // decision 2026-12-09): every local client shares the bearer token,
        // so no trustworthy human authentication exists; ADR-028 already
        // makes protected-branch merges the owner's job with git. The body
        // is never read as proof of a human — with `{human:true}` or
        // without, the request is refused (501), no task write happens, and
        // a `transition-refused` event records the refusal.
        this.store.appendEvent({
          projectId: task.projectId,
          taskId: task.id,
          kind: 'transition-refused',
          actor: this.actor,
          payload: { reason: 'protected-approval-unavailable' },
        });
        return envelope(
          501,
          'protected-approval-unavailable',
          'Protected-branch merges are approved and performed by the owner with git (ADR-028); human-bound approval is not available yet.',
        );
      }

      return envelope(404, 'not-found', 'unknown command path');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const name = err instanceof Error ? err.name : '';
      if (name === 'IllegalTransitionError') return envelope(409, 'illegal-transition', message);
      if (name === 'ValidationError') return envelope(400, 'bad-request', message);
      if (name === 'StaleTokenError') return envelope(409, 'stale-token', message);
      return envelope(500, 'internal', message);
    }
  }

}

function envelope(status: number, code: string, message: string): TaskCommandResult {
  return { status, body: { error: { code, message } } };
}

function serializeTask(task: { id: string; projectId: string; status: string; branch?: string | null; attempt?: number; title?: string | null }): Record<string, unknown> {
  return {
    id: task.id,
    projectId: task.projectId,
    status: task.status,
    branch: task.branch ?? null,
    attempt: task.attempt ?? 0,
    ...(task.title ? { title: task.title } : {}),
  };
}

/** Seed the project registry from stored events (restart-safe discovery). */
function seedProjects(store: Store): string[] {
  const ids = new Set<string>();
  for (const event of store.listEvents({ limit: 10000 })) {
    if (event.projectId) ids.add(event.projectId);
  }
  return [...ids];
}

export async function runServe(options: ServeOptions, io: CliIo): Promise<number> {
  const roots = options.roots;
  Platform.ensureRoots(roots);
  const store = openStore(join(roots.data, 'devweft.db'));
  const logger: Logger = createLogger({
    filePath: join(roots.logs, 'controller.jsonl'),
    tasksRoot: join(roots.logs, 'tasks'),
  });
  const configPath = join(roots.config, 'config.json');
  let config: Config;
  try {
    config = loadConfig({ userFile: configPath });
  } catch (err) {
    io.stderr(`devweft serve: config error: ${err instanceof Error ? err.message : String(err)}\n`);
    store.close();
    return EXIT_FAILURE;
  }

  const activeHandler = new ServeHandler(store, config, 'cli', roots.data);
  for (const projectId of seedProjects(store)) {
    activeHandler.registerProject(projectId);
  }

  let server: ApiServer;
  try {
    server = createApiServer({
      store,
      tokenFile: join(roots.config, 'api-token'),
      handlers: activeHandler,
      port: options.port ?? 0,
    });
  } catch (err) {
    io.stderr(`devweft serve: failed to create API server: ${err instanceof Error ? err.message : String(err)}\n`);
    store.close();
    return EXIT_FAILURE;
  }

  let bound: { address: string; port: number };
  try {
    bound = await server.listen();
  } catch (err) {
    io.stderr(`devweft serve: failed to listen: ${err instanceof Error ? err.message : String(err)}\n`);
    store.close();
    return EXIT_FAILURE;
  }

  writeFileSync(join(roots.data, 'livedata.json'), JSON.stringify({ port: bound.port, pid: process.pid }) + '\n', { mode: 0o600 });
  const uiToken = server.mintUiBootstrapToken();
  writeFileSync(join(roots.data, 'ui-url.txt'), `http://127.0.0.1:${bound.port}/ui?t=${uiToken}\n`, { mode: 0o600 });
  io.stdout(`devweft serve listening on http://127.0.0.1:${bound.port}\n`);

  logger.log('info', 'serve', 'controller started', { port: bound.port });

  const tickMs = options.tickMs ?? 1000;
  const timer = setInterval(() => {
    try {
      activeHandler.tick();
    } catch (err) {
      logger.log('error', 'serve', 'scheduler tick failed', { error: err instanceof Error ? err.message : String(err) });
    }
  }, tickMs);
  timer.unref?.();

  const signal = options.signal;
  await new Promise<void>((resolvePromise) => {
    const finish = (): void => resolvePromise();
    if (signal) {
      if (signal.aborted) finish();
      else signal.addEventListener('abort', finish, { once: true });
    } else {
      process.once('SIGINT', finish);
      process.once('SIGTERM', finish);
    }
  });

  clearInterval(timer);
  await server.close();
  // Remove this instance's discovery files, so a client starting after the
  // shutdown reports "controller unreachable" instead of dialling a dead
  // port until a restarted instance overwrites them. Ownership is checked
  // against `livedata.json`'s pid for *both* files (ADR-017): if a newer
  // instance has already replaced the discovery files, this old instance
  // preserves both of them.
  removeOwnedDiscoveryFiles(roots.data);
  store.close();
  return EXIT_OK;
}
