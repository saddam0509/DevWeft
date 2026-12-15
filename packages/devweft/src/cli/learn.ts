// `devweft learn` (M6-04, DW-021; ADR-017/018/020): a loopback client only.
// The running controller owns the config, the knowledge index, the store and
// the explanation model; this command goes through `LoopbackClient` and
// renders the same labelled aids the web UI shows — with no controller
// running it fails with the standard "controller unreachable" outcome. The
// store and the config are never opened from here.

import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_USAGE, requestAllPages } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the learn command needs (test seam). */
export interface LearnApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

export interface LearnAidsBody {
  projectId: string;
  learningOn: boolean;
  state: 'indexed' | 'not-indexed';
  entries: Array<{ path: string; kind: string }>;
  git: Array<{ action: string; command: string; effect: string }>;
  checklistEntryPoint: { id: string; label: string } | null;
}

export interface LearnExplanationBody {
  taskId: string;
  status: 'generated' | 'skipped';
  reason?: string;
  detail?: string;
  explanation?: {
    taskId: string;
    diffRef: string;
    model: string;
    generatedAt: number;
    text: string;
    label: 'generated';
  };
}

export interface LearnExplanationsBody {
  taskId: string;
  label: string;
  rows: Array<Record<string, unknown>>;
  total: number;
}

export interface LearnCommandOptions {
  roots: DataRoots;
  action: 'status' | 'explanation' | 'explain' | 'structure' | 'aids';
  args: string[];
  json: boolean;
  /** Endpoint override; the CLI defaults to livedata.json discovery. */
  host?: string;
  port?: number;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: LearnApiClient;
}

const LEARN_USAGE =
  'Usage: devweft learn status|explanation|explain|structure|aids [--project <id>] [--task <id>] [--json]\n';

function printAids(io: CliIo, body: LearnAidsBody, json: boolean, what: string): void {
  if (json) {
    io.stdout(`${jsonLine(body)}\n`);
    return;
  }
  io.stdout(`devweft learn ${what}\n\n`);
  io.stdout(`  learning layer: ${body.learningOn ? 'on' : 'off'}\n`);
  io.stdout(`  project: ${sanitize(body.projectId)}\n`);
  io.stdout('\nStructure:\n');
  if (body.state === 'not-indexed') {
    io.stdout('  not yet indexed (sync the project to see its structure)\n');
  } else if (body.entries.length === 0) {
    io.stdout('  (empty)\n');
  } else {
    for (const e of body.entries) io.stdout(`  ${sanitize(e.path)} (${sanitize(e.kind)})\n`);
  }
  if (body.git.length > 0) {
    io.stdout('\nGit command equivalents:\n');
    for (const g of body.git) {
      io.stdout(`  ${sanitize(g.command)} — ${sanitize(g.effect)}\n`);
    }
  }
  if (body.checklistEntryPoint) {
    io.stdout(`\nChecklist: ${sanitize(body.checklistEntryPoint.label)} (id ${sanitize(body.checklistEntryPoint.id)})\n`);
  }
}

function printExplanations(io: CliIo, body: LearnExplanationsBody, json: boolean): void {
  if (json) {
    io.stdout(`${jsonLine(body)}\n`);
    return;
  }
  io.stdout(`devweft learn explanation\n\n`);
  if (body.rows.length === 0) {
    io.stdout('  (no explanation stored for this task)\n');
    return;
  }
  for (const e of body.rows) {
    io.stdout(`  [generated] task ${sanitize(String(e.taskId ?? ''))} (${sanitize(String(e.diffRef ?? ''))}) by ${sanitize(String(e.model ?? ''))}\n`);
    io.stdout(`  ${sanitize(String(e.text ?? ''))}\n`);
  }
}

function printExplain(io: CliIo, body: LearnExplanationBody, json: boolean): void {
  if (json) {
    io.stdout(`${jsonLine(body)}\n`);
    return;
  }
  if (body.status === 'skipped') {
    io.stdout(`devweft learn explain\n\n  explanation skipped: ${sanitize(body.detail ?? body.reason ?? 'unknown reason')}\n`);
    return;
  }
  const e = body.explanation;
  io.stdout(`devweft learn explain\n\n`);
  if (e) {
    io.stdout(`  [generated] task ${sanitize(e.taskId)} (${sanitize(e.diffRef)}) by ${sanitize(e.model)}\n`);
    io.stdout(`  ${sanitize(e.text)}\n`);
  }
}

export async function runLearnCommand(options: LearnCommandOptions, io: CliIo): Promise<number> {
  const args = options.args.filter((a) => a !== '--json');
  const flag = (name: string): string | undefined => {
    const idx = args.indexOf(name);
    return idx >= 0 ? args[idx + 1] : undefined;
  };
  const projectId = flag('--project') ?? '';
  const taskId = flag('--task') ?? '';
  const unknown = args.filter((a) => !a.startsWith('--') && a !== projectId && a !== taskId && a !== '--project' && a !== '--task');
  if (unknown.length > 0 || (options.action !== 'status' && options.action !== 'explanation' && options.action !== 'explain' && options.action !== 'structure' && options.action !== 'aids')) {
    io.stderr(`${LEARN_USAGE}devweft learn: unknown option "${sanitize(unknown[0] ?? '')}"\n`);
    return EXIT_USAGE;
  }
  if ((options.action === 'structure' || options.action === 'aids') && projectId === '') {
    io.stderr(`${LEARN_USAGE}devweft learn ${options.action}: --project <id> is required\n`);
    return EXIT_USAGE;
  }
  if ((options.action === 'explanation' || options.action === 'explain') && taskId === '') {
    io.stderr(`${LEARN_USAGE}devweft learn ${options.action}: --task <id> is required\n`);
    return EXIT_USAGE;
  }

  // Connect (or use the injected seam). With no live controller this is the
  // standard unreachable outcome (exit 4) — never a store fallback.
  let client: LearnApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft learn: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  if (options.action === 'status' || options.action === 'structure' || options.action === 'aids') {
    const pid = projectId === '' ? 'default' : projectId;
    const res = await client.request<LearnAidsBody>('GET', `/v1/learning/project/${encodeURIComponent(pid)}/aids`);
    if (!res.ok) {
      io.stderr(`devweft learn: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    if (options.action === 'status') {
      if (options.json) io.stdout(`${jsonLine(res.value)}\n`);
      else io.stdout(`learning layer: ${res.value.learningOn ? 'on' : 'off'} (project ${sanitize(res.value.projectId)}, structure ${res.value.state})\n`);
      return EXIT_OK;
    }
    printAids(io, res.value, options.json, options.action);
    return EXIT_OK;
  }

  if (options.action === 'explanation') {
    // Page through (bounded) so a task with >25 explanations prints all
    // of them, never a silent first page (opus review fix 2).
    const res = await requestAllPages<Record<string, unknown>>(
      client,
      (offset, limit) => `/v1/learning/explanations?taskId=${encodeURIComponent(taskId)}&limit=${limit}&offset=${offset}`,
    );
    if (!res.ok) {
      io.stderr(`devweft learn: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    printExplanations(io, { taskId, label: 'generated', rows: res.value.rows, total: res.value.total }, options.json);
    return EXIT_OK;
  }

  // explain: a write; the handler gates it with the human-principal check.
  const res = await client.request<LearnExplanationBody>(
    'POST',
    `/v1/learning/tasks/${encodeURIComponent(taskId)}/explain`,
    { projectId },
  );
  if (!res.ok) {
    io.stderr(`devweft learn: ${sanitize(res.message)}\n`);
    return res.exitCode;
  }
  printExplain(io, res.value, options.json);
  return EXIT_OK;
}
