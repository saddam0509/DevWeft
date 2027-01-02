// `devweft onboard --project <id> analyse|import|skip|defer`
// (DW-015; ADR-028, ADR-017, ADR-018, ADR-020): a loopback client only. The
// running controller (`devweft serve`) is the single store writer (ADR-017);
// this command sends requests through `LoopbackClient` and renders the
// replies — it never opens the store and never runs migrations. Onboarding
// is an explicit choice: nothing runs without one (DW-015), and the server
// additionally requires the human principal carrying the `local` scope.
// `--source openspec|markdown|issues` selects the import source (issues
// require the remote's `read-issues` scope, ADR-028); `--path` narrows a
// markdown import. `manual` defines one draft task from --title/--objective/
// --acceptance. Credential-shaped flags are refused by construction: only
// the named fields are read. When the controller is not running it fails
// with the standard "controller unreachable" outcome. Node built-ins only;
// no network calls in tests (injected client seam / local server only).
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_FAILURE, EXIT_USAGE } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the onboard command needs (test seam). */
export interface OnboardApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

/** The onboarding outcome shape returned by the controller. */
export interface OnboardView {
  choice: string;
  projectId: string;
  imported?: Array<{ source: string; sourceRef: string; taskId: string; created: boolean }>;
  tasks?: string[];
  sync?: { added: number; updated: number; removed: number; skipped: number };
  refused?: { reason: string };
}

export interface OnboardCommandOptions {
  roots: DataRoots;
  /** Full `onboard …` argv after the command word (choice first). */
  args: string[];
  json: boolean;
  /** Endpoint override for tests; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: OnboardApiClient | undefined;
}

export const ONBOARD_USAGE =
  'Usage: devweft onboard --project <id> analyse|import|manual|skip|defer [options]\n' +
  '  analyse                  sync the knowledge index only (no tasks, no model calls)\n' +
  '  import [--source openspec|markdown|issues] [--path <p>]  create draft tasks from specs/issues\n' +
  '  manual --objective <text> --acceptance <text> [--title <t>] [--id <id>]  define one draft task\n' +
  '  skip | defer             record the choice and start nothing\n';

const CHOICES = new Set(['analyse', 'import', 'manual', 'skip', 'defer']);
const SOURCES = new Set(['openspec', 'markdown', 'issues']);

// Credential-shaped flag spellings are usage errors by construction (ADR-021):
// only the named fields below are ever read.
const CREDENTIAL_FLAGS = new Set(['token', 'password', 'passwd', 'api-key', 'apikey', 'secret', 'credential', 'credentials', 'auth-token']);

function fail(io: CliIo, outcome: Extract<ClientOutcome<unknown>, { ok: false }>): number {
  io.stderr(`devweft onboard: ${sanitize(outcome.message)}\n`);
  return outcome.exitCode;
}

export async function runOnboardCommand(options: OnboardCommandOptions, io: CliIo): Promise<number> {
  // Accept both `onboard <choice> --project <id> …` and
  // `onboard --project <id> <choice> …` (the task's CLI shape).
  let args = options.args;
  let choice = args[0] ?? '';
  if (choice.startsWith('--')) {
    const projectIdx = args.indexOf('--project');
    const projectValue = projectIdx >= 0 ? args[projectIdx + 1] : undefined;
    const afterValue = projectIdx >= 0 ? args[projectIdx + 2] ?? '' : '';
    if (projectValue !== undefined && CHOICES.has(afterValue)) {
      args = [afterValue, ...args.slice(0, projectIdx), '--project', projectValue, ...args.slice(projectIdx + 3)];
      choice = afterValue;
    }
  }
  const rest = args.slice(1);
  if (!CHOICES.has(choice)) {
    io.stderr(ONBOARD_USAGE);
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
        source: { type: 'string' },
        path: { type: 'string' },
        title: { type: 'string' },
        objective: { type: 'string' },
        acceptance: { type: 'string' },
        id: { type: 'string' },
        json: { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
    values = parsed.values as Record<string, string | boolean>;
    positionals = parsed.positionals;
  } catch (err) {
    io.stderr(`devweft onboard ${choice}: ${err instanceof Error ? err.message : String(err)}\n\n${ONBOARD_USAGE}`);
    return EXIT_USAGE;
  }
  for (const name of Object.keys(values)) {
    if (CREDENTIAL_FLAGS.has(name)) {
      io.stderr(`devweft onboard ${choice}: credential-shaped flag "--${name}" is refused (DevWeft never reads credentials)\n\n${ONBOARD_USAGE}`);
      return EXIT_USAGE;
    }
  }
  if (positionals.length > 0) {
    io.stderr(`devweft onboard ${choice}: unexpected argument "${sanitize(positionals[0] as string)}"\n\n${ONBOARD_USAGE}`);
    return EXIT_USAGE;
  }

  const projectId = typeof values.project === 'string' ? values.project : '';
  if (projectId.trim() === '') {
    io.stderr(`devweft onboard ${choice}: --project <id> is required\n\n${ONBOARD_USAGE}`);
    return EXIT_USAGE;
  }

  const body: Record<string, unknown> = { choice };
  if (typeof values.source === 'string' && values.source !== '') {
    if (!SOURCES.has(values.source)) {
      io.stderr(`devweft onboard: unknown import source "${sanitize(values.source)}"; expected openspec, markdown or issues\n\n${ONBOARD_USAGE}`);
      return EXIT_USAGE;
    }
    body.source = values.source;
  }
  if (typeof values.path === 'string' && values.path !== '') body.path = values.path;
  if (choice === 'manual') {
    const objective = typeof values.objective === 'string' ? values.objective : '';
    const acceptance = typeof values.acceptance === 'string' ? values.acceptance : '';
    if (objective.trim() === '' || acceptance.trim() === '') {
      io.stderr(`devweft onboard manual: --objective and --acceptance are required\n\n${ONBOARD_USAGE}`);
      return EXIT_USAGE;
    }
    body.manual = {
      objective,
      acceptanceCriteria: acceptance,
      ...(typeof values.title === 'string' && values.title !== '' ? { title: values.title } : {}),
      ...(typeof values.id === 'string' && values.id !== '' ? { id: values.id } : {}),
    };
  }

  let client: OnboardApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) return fail(io, connected);
    client = connected.value;
  }

  const result = await client.request<OnboardView>(
    'POST',
    `/v1/projects/${encodeURIComponent(projectId)}/onboarding`,
    body,
  );
  if (!result.ok) return fail(io, result);
  const view = result.value;

  if (view.refused) {
    io.stderr(`devweft onboard: issue import refused (${sanitize(view.refused.reason)}); the read-issues scope is required (ADR-028)\n`);
    return EXIT_FAILURE;
  }

  if (options.json) {
    io.stdout(`${jsonLine(view)}\n`);
    return EXIT_OK;
  }
  io.stdout(`onboard ${sanitize(view.choice)}  project ${sanitize(view.projectId)}\n`);
  if (view.sync) {
    io.stdout(`  sync: added ${view.sync.added}, updated ${view.sync.updated}, removed ${view.sync.removed}, skipped ${view.sync.skipped}\n`);
  }
  for (const item of view.imported ?? []) {
    io.stdout(`  ${item.created ? 'imported' : 'already present'} [${sanitize(item.source)}] ${sanitize(item.sourceRef)} -> ${sanitize(item.taskId)} (draft)\n`);
  }
  for (const taskId of view.tasks ?? []) {
    if (!(view.imported ?? []).some((i) => i.taskId === taskId)) {
      io.stdout(`  task ${sanitize(taskId)} (draft)\n`);
    }
  }
  return EXIT_OK;
}
