// `devweft project add|list|remove` (M8-04, ADR-017/018/020; DW-009/DW-015):
// a loopback client only. The running controller (`devweft serve`) is the
// single store writer (ADR-017); this command registers, lists and removes
// projects through its API and renders the replies — it never opens the
// store. The server is authoritative for validation (slug, absolute path,
// git work tree, duplicates, live-task removal guard); this client only
// resolves the path to absolute and renders outcomes. After a successful
// add it prints the onboarding choices and runs none of them (DW-015) —
// recording a choice stays with `devweft onboard`.
import { parseArgs } from 'node:util';
import { basename, resolve } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_USAGE, pageQuery, parsePageArgs, requestAllPages, showingLine } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the project command needs (test seam). */
export interface ProjectApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

export interface ProjectCommandOptions {
  roots: DataRoots;
  /** Full `project …` argv after the command word (subcommand first). */
  args: string[];
  json: boolean;
  /** Endpoint override for tests; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: ProjectApiClient | undefined;
}

export const PROJECT_USAGE =
  'Usage: devweft project add|list|remove|training|auto-integrate … [options]\n' +
  '  add                        [<id>] <repository-path> [--target-branch <branch>] [--create] [--allow-training] [--auto-integrate]  (id defaults to the folder name)\n' +
  '                             --create makes the folder and a first commit when the path is new or not yet a repository\n' +
  '                             --allow-training lets workers use free sources that may train on prompts (default: never)\n' +
  '                             --auto-integrate merges a task into ai/integration after a passed review (default: off)\n' +
  '  auto-integrate             <id> [on|off]  (show or change automatic integration after a passed review)\n' +
  '  training                   <id> [allow|deny]  (show or change whether workers may use sources that train on prompts)\n' +
  '  list                       [--limit <1-100>] [--offset <n>]\n' +
  '  remove                     <id>\n';

const SUBCOMMANDS = new Set(['add', 'list', 'remove', 'training', 'auto-integrate']);

interface ProjectView {
  id: string;
  repositoryPath: string;
  targetBranch: string;
  createdAt: number;
}

function printProject(io: CliIo, project: ProjectView, json: boolean): void {
  if (json) {
    io.stdout(`${jsonLine({ id: project.id, repositoryPath: project.repositoryPath, targetBranch: project.targetBranch, createdAt: project.createdAt })}\n`);
    return;
  }
  io.stdout(`${sanitize(project.id)}  ${sanitize(project.repositoryPath)}  ${sanitize(project.targetBranch)}\n`);
}

function autoLine(id: string, enabled: boolean): string {
  return `${sanitize(id)}: auto-integrate ${enabled ? 'on (a passed review integrates into ai/integration)' : 'off'}`;
}

function fail(io: CliIo, sub: string, outcome: Extract<ClientOutcome<unknown>, { ok: false }>): number {
  io.stderr(`devweft project ${sub}: ${sanitize(outcome.message)}\n`);
  return outcome.exitCode;
}

export async function runProjectCommand(options: ProjectCommandOptions, io: CliIo): Promise<number> {
  const sub = options.args[0] ?? '';
  const rest = options.args.slice(1);
  if (!SUBCOMMANDS.has(sub)) {
    io.stderr(PROJECT_USAGE);
    return EXIT_USAGE;
  }

  let values: Record<string, string | boolean>;
  let positionals: string[];
  try {
    const parsed = parseArgs({
      args: rest,
      allowPositionals: true,
      options: {
        'target-branch': { type: 'string' },
        create: { type: 'boolean' },
        'allow-training': { type: 'boolean' },
        'auto-integrate': { type: 'boolean' },
        limit: { type: 'string' },
        offset: { type: 'string' },
        json: { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
    values = parsed.values as Record<string, string | boolean>;
    positionals = parsed.positionals;
  } catch (err) {
    io.stderr(`devweft project ${sub}: ${err instanceof Error ? err.message : String(err)}\n\n${PROJECT_USAGE}`);
    return EXIT_USAGE;
  }

  // ORC-22: `project add <path>` derives the id from the folder name.
  if (sub === 'add' && positionals.length === 1) {
    const derived = basename(resolve(positionals[0] as string)).toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '');
    if (derived === '') {
      io.stderr(`devweft project add: cannot derive an id from that path; pass <id> <repository-path>\n\n${PROJECT_USAGE}`);
      return EXIT_USAGE;
    }
    positionals = [derived, positionals[0] as string];
  }
  if (sub === 'add' && positionals.length !== 2) {
    io.stderr(`devweft project add: exactly [<id>] <repository-path> arguments are required\n\n${PROJECT_USAGE}`);
    return EXIT_USAGE;
  }
  if (sub === 'list' && positionals.length !== 0) {
    io.stderr(`devweft project list: unexpected argument "${sanitize(positionals[0] as string)}"\n\n${PROJECT_USAGE}`);
    return EXIT_USAGE;
  }
  if (sub === 'training' && (positionals.length < 1 || positionals.length > 2 || (positionals[1] !== undefined && positionals[1] !== 'allow' && positionals[1] !== 'deny'))) {
    io.stderr(`devweft project training: <id> [allow|deny]\n\n${PROJECT_USAGE}`);
    return EXIT_USAGE;
  }
  if (sub === 'auto-integrate' && (positionals.length < 1 || positionals.length > 2 || (positionals[1] !== undefined && positionals[1] !== 'on' && positionals[1] !== 'off'))) {
    io.stderr(`devweft project auto-integrate: <id> [on|off]\n\n${PROJECT_USAGE}`);
    return EXIT_USAGE;
  }
  if (sub === 'remove' && positionals.length !== 1) {
    io.stderr(`devweft project remove: exactly one <id> argument is required\n\n${PROJECT_USAGE}`);
    return EXIT_USAGE;
  }

  // Connect (or use the injected seam). With no live controller this is the
  // standard unreachable outcome (exit 4) — never a store fallback.
  let client: ProjectApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft project ${sub}: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  switch (sub) {
    case 'add': {
      const id = positionals[0] as string;
      // Resolve client-side so the controller gets an absolute path even
      // when the owner passes a relative folder; the server refuses empty
      // or relative paths as defence in depth.
      const repositoryPath = resolve(positionals[1] as string);
      const targetBranch = values['target-branch'] as string | undefined;
      const body: Record<string, unknown> = {
        id,
        repositoryPath,
        ...(targetBranch !== undefined && targetBranch !== '' ? { targetBranch } : {}),
        ...(values.create === true ? { create: true } : {}),
        ...(values['allow-training'] === true ? { trainingConsent: true } : {}),
        ...(values['auto-integrate'] === true ? { autoIntegrate: true } : {}),
      };
      const res = await client.request<{ project: ProjectView }>('POST', '/v1/projects', body);
      if (!res.ok) return fail(io, sub, res);
      if (options.json && body.autoIntegrate === true) io.stdout(`${jsonLine({ ...res.value.project, autoIntegrate: true })}\n`);
      else printProject(io, res.value.project, options.json);
      if (!options.json) {
        if (body.autoIntegrate === true) io.stdout(`${autoLine(id, true)}\n`);
        // DW-015: offer the choices, run none of them. Recording a choice
        // stays with `devweft onboard`.
        io.stdout(`onboard: devweft onboard --project ${sanitize(id)} skip|analyse|import|manual\n`);
      }
      return EXIT_OK;
    }
    case 'list': {
      const pageArgs = parsePageArgs(values);
      if ('error' in pageArgs) {
        io.stderr(`devweft project list: ${pageArgs.error}\n\n${PROJECT_USAGE}`);
        return EXIT_USAGE;
      }
      const explicit = pageArgs.limit !== undefined || pageArgs.offset !== undefined;
      if (explicit) {
        const res = await client.request<{ rows: ProjectView[]; total: number }>(
          'GET',
          `/v1/projects?${pageQuery(pageArgs).slice(1)}`,
        );
        if (!res.ok) return fail(io, sub, res);
        const projects = res.value.rows ?? [];
        for (const project of projects) printProject(io, project, options.json);
        if (!options.json) {
          if (projects.length === 0) io.stdout('(no projects on this page)\n');
          io.stdout(`${showingLine(projects.length, res.value.total)}\n`);
        }
        return EXIT_OK;
      }
      // Full list: page through until `total` (bounded) — never a silent
      // first page of 25 (opus review fix 2).
      const res = await requestAllPages<ProjectView>(client, (offset, limit) => `/v1/projects?limit=${limit}&offset=${offset}`);
      if (!res.ok) return fail(io, sub, res);
      for (const project of res.value.rows) printProject(io, project, options.json);
      if (!options.json) {
        if (res.value.rows.length === 0) io.stdout('(no projects)\n');
        io.stdout(`${showingLine(res.value.rows.length, res.value.total)}\n`);
      }
      return EXIT_OK;
    }
    case 'auto-integrate': {
      const id = positionals[0] as string;
      const path = `/v1/projects/${encodeURIComponent(id)}/auto-integrate`;
      const choice = positionals[1];
      const res = choice === undefined
        ? await client.request<{ enabled?: boolean }>('GET', path)
        : await client.request<{ enabled?: boolean }>('POST', `${path}/${choice === 'on' ? 'enable' : 'disable'}`, {});
      if (!res.ok) return fail(io, sub, res);
      const enabled = res.value.enabled === true;
      io.stdout(`${options.json ? jsonLine({ id, autoIntegrate: enabled }) : autoLine(id, enabled)}\n`);
      return EXIT_OK;
    }
    case 'training': {
      const id = positionals[0] as string;
      const path = `/v1/projects/${encodeURIComponent(id)}/quality`;
      const choice = positionals[1];
      const res = choice === undefined
        ? await client.request<{ trainingConsent?: boolean }>('GET', path)
        : await client.request<{ trainingConsent?: boolean }>('PUT', path, { trainingConsent: choice === 'allow' });
      if (!res.ok) return fail(io, sub, res);
      const allowed = res.value.trainingConsent === true;
      io.stdout(options.json
        ? `${jsonLine({ id, trainingConsent: allowed })}\n`
        : `${sanitize(id)}: ${allowed ? 'workers may use free sources that train on prompts' : 'workers use only sources that never train on prompts'}\n`);
      return EXIT_OK;
    }
    case 'remove': {
      const id = positionals[0] as string;
      const res = await client.request<{ project: ProjectView }>('DELETE', `/v1/projects/${encodeURIComponent(id)}`);
      if (!res.ok) return fail(io, sub, res);
      printProject(io, res.value.project, options.json);
      return EXIT_OK;
    }
    default:
      return EXIT_USAGE;
  }
}
