// `devweft remote connect|scopes|status|list|disconnect|push|open-pr|issues|comment|settings`
// (ADR-028, ADR-020; DW-014, DW-023): a loopback client only. The running
// controller (`devweft serve`) is the single store writer (ADR-017); this
// command sends requests through `LoopbackClient` and renders the replies —
// it never opens the store. Connecting/changing scopes need the admitted
// `local` scope server-side (ADR-018). Authentication is git's own credential
// helper / SSH agent / `gh` auth: DevWeft records only the method name (and
// the keychain *reference*), and credential-shaped flags are usage errors by
// construction. `settings` is always refused server-side: DevWeft never
// changes repository settings, rulesets or branch protections (ADR-028).
// When the controller is not running it fails with the standard "controller
// unreachable" outcome. Node built-ins only; no network calls in tests.
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_FAILURE, EXIT_USAGE, pageQuery, parsePageArgs, requestAllPages, showingLine } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the remote command needs (test seam). */
export interface RemoteApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

/** The remote read shape returned by the controller (method name/reference only). */
export interface RemoteView {
  projectId: string;
  url: string;
  scopes: string[];
  auth: string;
  keychainRef: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface RemoteCommandOptions {
  roots: DataRoots;
  /** Full `remote …` argv after the command word (subcommand first). */
  args: string[];
  json: boolean;
  /** Endpoint override for tests; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: RemoteApiClient | undefined;
}

export const REMOTE_USAGE =
  'Usage: devweft remote connect|scopes|status|list|disconnect|push|open-pr|issues|comment|settings [options]\n' +
  '  connect      --project <id> --url <url> --auth <gh|credential-helper|ssh-agent> [--scopes a,b]\n' +
  '  scopes       --project <id> --scopes a,b   (replaces the whole list)\n' +
  '  status       --project <id>\n' +
  '  list         [--limit <1-100>] [--offset <n>]\n' +
  '  disconnect   --project <id>\n' +
  '  push         --project <id> --ref <task/<id>-<slug>|ai/integration> [--repo <path>]\n' +
  '  open-pr      --project <id> --branch <task/<id>-<slug>> [--title <text>] [--body <text>]\n' +
  '  issues       --project <id>\n' +
  '  comment      --project <id> --issue <number> --body <text>\n' +
  '  settings     --project <id> --setting <name>   (always refused: DevWeft never changes repository settings)\n' +
  'Scopes: push-task, push-ai, open-pr, read-issues, comment-issues\n' +
  'Auth: gh and credential-helper for https:// URLs, ssh-agent for SSH URLs. Pull requests and issues always use gh.\n\n';

const SUBCOMMANDS = new Set(['connect', 'scopes', 'status', 'list', 'disconnect', 'push', 'open-pr', 'issues', 'comment', 'settings']);

function printRemote(io: CliIo, row: RemoteView, json: boolean): void {
  if (json) {
    io.stdout(`${jsonLine(row)}\n`);
    return;
  }
  io.stdout(`${sanitize(row.projectId)}  url: ${sanitize(row.url)}\n`);
  io.stdout(`  auth: ${sanitize(row.auth)}\n`);
  io.stdout(`  scopes: ${row.scopes.length === 0 ? 'none' : row.scopes.map(sanitize).join(', ')}\n`);
  if (row.keychainRef !== null) {
    io.stdout(`  keychainRef: ${sanitize(row.keychainRef)}\n`);
  }
}

interface Failure { reason?: string; kind?: string; detail?: string }
const detailOf = (v: Failure): string => (v.detail ? `: ${sanitize(v.detail)}` : '');

function fail(io: CliIo, sub: string, outcome: Extract<ClientOutcome<unknown>, { ok: false }>): number {
  io.stderr(`devweft remote ${sub}: ${sanitize(outcome.message)}\n`);
  return outcome.exitCode;
}

export async function runRemoteCommand(options: RemoteCommandOptions, io: CliIo): Promise<number> {
  const sub = options.args[0] ?? '';
  const rest = options.args.slice(1);
  if (!SUBCOMMANDS.has(sub)) {
    io.stderr(REMOTE_USAGE);
    return EXIT_USAGE;
  }

  let values: Record<string, string | boolean>;
  let positionals: string[];
  try {
    const parsed = parseArgs({
      args: rest,
      allowPositionals: true,
      options: {
        project: { type: 'string' },
        limit: { type: 'string' },
        offset: { type: 'string' },
        url: { type: 'string' },
        auth: { type: 'string' },
        scopes: { type: 'string' },
        'keychain-ref': { type: 'string' },
        ref: { type: 'string' },
        repo: { type: 'string' },
        branch: { type: 'string' },
        title: { type: 'string' },
        issue: { type: 'string' },
        body: { type: 'string' },
        setting: { type: 'string' },
        json: { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
    values = parsed.values as Record<string, string | boolean>;
    positionals = parsed.positionals;
  } catch (err) {
    io.stderr(`devweft remote ${sub}: ${err instanceof Error ? err.message : String(err)}\n\n${REMOTE_USAGE}`);
    return EXIT_USAGE;
  }
  if (positionals.length > 0) {
    io.stderr(`devweft remote ${sub}: unexpected argument "${sanitize(positionals[0] as string)}"\n\n${REMOTE_USAGE}`);
    return EXIT_USAGE;
  }

  const project = values.project as string | undefined;
  const needsProject = sub !== 'list';
  if (needsProject && !project) {
    io.stderr(`devweft remote ${sub}: --project <id> is required\n\n${REMOTE_USAGE}`);
    return EXIT_USAGE;
  }
  if (sub === 'connect' && (values.url === undefined || values.auth === undefined)) {
    io.stderr('devweft remote connect: --url <url> and --auth <method> are required\n\n' + REMOTE_USAGE);
    return EXIT_USAGE;
  }
  if (sub === 'scopes' && values.scopes === undefined) {
    io.stderr('devweft remote scopes: --scopes <a,b> is required\n\n' + REMOTE_USAGE);
    return EXIT_USAGE;
  }
  if (sub === 'push' && values.ref === undefined) {
    io.stderr('devweft remote push: --ref <branch> is required\n\n' + REMOTE_USAGE);
    return EXIT_USAGE;
  }
  if (sub === 'open-pr' && values.branch === undefined) {
    io.stderr('devweft remote open-pr: --branch <branch> is required\n\n' + REMOTE_USAGE);
    return EXIT_USAGE;
  }
  if (sub === 'comment' && (values.issue === undefined || values.body === undefined)) {
    io.stderr('devweft remote comment: --issue <number> and --body <text> are required\n\n' + REMOTE_USAGE);
    return EXIT_USAGE;
  }

  // Connect (or use the injected seam). With no live controller this is the
  // standard unreachable outcome (exit 4) — never a store fallback.
  let client: RemoteApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft remote ${sub}: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  const parseScopes = (raw: string | undefined): string[] =>
    raw === undefined ? [] : raw.split(',').map((s) => s.trim()).filter((s) => s !== '');

  switch (sub) {
    case 'connect': {
      const body: Record<string, unknown> = {
        projectId: project,
        url: values.url,
        scopes: parseScopes(values.scopes as string | undefined),
        authMethod: values.auth,
      };
      if (values['keychain-ref'] !== undefined) body.keychainRef = values['keychain-ref'];
      const res = await client.request<{ remote: RemoteView }>('POST', '/v1/remotes', body);
      if (!res.ok) return fail(io, sub, res);
      printRemote(io, res.value.remote, options.json);
      return EXIT_OK;
    }
    case 'scopes': {
      const res = await client.request<{ remote: RemoteView }>(
        'POST', `/v1/remotes/${encodeURIComponent(project as string)}/commands`,
        { command: 'scopes', scopes: parseScopes(values.scopes as string | undefined) },
      );
      if (!res.ok) return fail(io, sub, res);
      printRemote(io, res.value.remote, options.json);
      return EXIT_OK;
    }
    case 'status': {
      const res = await client.request<{ remote: RemoteView }>('GET', `/v1/remotes/${encodeURIComponent(project as string)}`);
      if (!res.ok) return fail(io, sub, res);
      printRemote(io, res.value.remote, options.json);
      return EXIT_OK;
    }
    case 'list': {
      const pageArgs = parsePageArgs(values);
      if ('error' in pageArgs) {
        io.stderr(`devweft remote list: ${pageArgs.error}\n\n${REMOTE_USAGE}`);
        return EXIT_USAGE;
      }
      const explicit = pageArgs.limit !== undefined || pageArgs.offset !== undefined;
      const res = explicit
        ? await client.request<{ rows: RemoteView[]; total: number }>(
            'GET',
            `/v1/remotes?${pageQuery(pageArgs).slice(1)}`,
          )
        : await requestAllPages<RemoteView>(client, (offset, limit) => `/v1/remotes?limit=${limit}&offset=${offset}`);
      if (!res.ok) return fail(io, sub, res);
      const rows = res.value.rows ?? [];
      if (options.json) {
        for (const row of rows) io.stdout(`${jsonLine(row)}\n`);
      } else if (rows.length === 0) {
        io.stdout(explicit ? '(no remotes on this page)\n' : '(no remotes)\n');
      } else {
        for (const row of rows) printRemote(io, row, false);
      }
      if (!options.json) io.stdout(`${showingLine(rows.length, res.value.total)}\n`);
      return EXIT_OK;
    }
    case 'disconnect': {
      const res = await client.request<{ disconnected: boolean }>(
        'POST', `/v1/remotes/${encodeURIComponent(project as string)}/commands`, { command: 'disconnect' },
      );
      if (!res.ok) return fail(io, sub, res);
      if (options.json) io.stdout(`${jsonLine({ projectId: project, disconnected: res.value.disconnected })}\n`);
      else io.stdout(`disconnected: ${sanitize(project as string)} (${res.value.disconnected ? 'removed' : 'no remote connected'})\n`);
      return EXIT_OK;
    }
    case 'push': {
      const res = await client.request<{ ok: boolean; reason?: string; kind?: string; detail?: string; ref?: string; commit?: string; attempts: number }>(
        'POST', `/v1/projects/${encodeURIComponent(project as string)}/push`,
        { ref: values.ref, ...(values.repo !== undefined ? { repositoryPath: resolve(values.repo as string) } : {}) },
      );
      if (!res.ok) return fail(io, sub, res);
      if (options.json) {
        io.stdout(`${jsonLine(res.value)}\n`);
      } else if (res.value.ok) {
        io.stdout(`pushed: ${sanitize(res.value.ref ?? values.ref as string)} @ ${sanitize(res.value.commit ?? '')}\n`);
      } else {
        const what = res.value.reason !== undefined ? 'refused' : 'failed';
        io.stderr(`push ${what}: ${sanitize(res.value.reason ?? res.value.kind ?? 'failed')}${detailOf(res.value)}\n`);
      }
      return res.value.ok ? EXIT_OK : EXIT_FAILURE;
    }
    case 'open-pr': {
      const res = await client.request<{ ok: boolean; url?: string } & Failure>(
        'POST', `/v1/projects/${encodeURIComponent(project as string)}/github`,
        { op: 'open-pr', branch: values.branch, ...(values.title !== undefined ? { title: values.title } : {}), ...(values.body !== undefined ? { body: values.body } : {}) },
      );
      if (!res.ok) return fail(io, sub, res);
      if (options.json) io.stdout(`${jsonLine(res.value)}\n`);
      else if (res.value.ok) io.stdout(`opened: ${sanitize(res.value.url ?? '')}\n`);
      else io.stderr(`devweft remote open-pr: refused (${sanitize(res.value.reason ?? 'failed')})${detailOf(res.value)}\n`);
      return res.value.ok ? EXIT_OK : EXIT_FAILURE;
    }
    case 'issues': {
      const res = await client.request<{ ok: boolean; issues?: unknown[] } & Failure>(
        'POST', `/v1/projects/${encodeURIComponent(project as string)}/github`, { op: 'read-issues' },
      );
      if (!res.ok) return fail(io, sub, res);
      if (options.json) {
        io.stdout(`${jsonLine(res.value.ok ? { issues: res.value.issues ?? [] } : { ...res.value, issues: [] })}\n`);
      } else if (res.value.ok) {
        const issues = res.value.issues ?? [];
        if (issues.length === 0) io.stdout('(no issues)\n');
        else for (const issue of issues) io.stdout(`${jsonLine(issue)}\n`);
      } else {
        io.stderr(`devweft remote issues: refused (${sanitize(res.value.reason ?? 'failed')})${detailOf(res.value)}\n`);
      }
      return res.value.ok ? EXIT_OK : EXIT_FAILURE;
    }
    case 'comment': {
      const issue = Number(values.issue);
      if (!Number.isInteger(issue) || issue < 1) {
        io.stderr(`devweft remote comment: --issue must be a positive whole number, got "${sanitize(values.issue as string)}"\n`);
        return EXIT_USAGE;
      }
      const res = await client.request<{ ok: boolean; issue?: number } & Failure>(
        'POST', `/v1/projects/${encodeURIComponent(project as string)}/github`,
        { op: 'comment-issues', issue, body: values.body },
      );
      if (!res.ok) return fail(io, sub, res);
      if (options.json) io.stdout(`${jsonLine(res.value)}\n`);
      else if (res.value.ok) io.stdout(`commented on issue ${issue}\n`);
      else io.stderr(`devweft remote comment: refused (${sanitize(res.value.reason ?? 'failed')})${detailOf(res.value)}\n`);
      return res.value.ok ? EXIT_OK : EXIT_FAILURE;
    }
    case 'settings': {
      // The controller always refuses (403 settings-change-refused): the CLI
      // forwards the request verbatim so the refusal is the server's, and no
      // settings call is ever made (ADR-028).
      const res = await client.request<{ ok: boolean }>(
        'POST', `/v1/remotes/${encodeURIComponent(project as string)}/commands`,
        { command: 'settings', setting: values.setting ?? 'repository-settings' },
      );
      if (!res.ok) return fail(io, sub, res);
      io.stderr('devweft remote settings: refused by the controller (repository settings are never changed)\n');
      return EXIT_FAILURE;
    }
    default:
      return EXIT_USAGE;
  }
}
