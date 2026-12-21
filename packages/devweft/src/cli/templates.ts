// `devweft templates` (custom-task-templates; DW-009, DW-021; ADR-018,
// ADR-020): a loopback client for the task-template routes. `list` and
// `show` read the bundled and user templates; `add`, `update` and `remove`
// change the user's own. The controller applies every rule (slug id, bundled
// ids read-only, field limits); a refusal prints verbatim. No store access.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { EXIT_OK, EXIT_USAGE, LoopbackClient, requestAllPages, showingLine } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { jsonLine, sanitize } from './render.ts';
import type { CliIo } from './index.ts';

export interface TemplatesApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

interface TemplateRecord {
  id: string;
  title: string;
  description: string;
  objective: string;
  acceptanceCriteria: string;
  scopeIn?: string;
  scopeOut?: string;
  version: number;
  source?: string;
}

export interface TemplatesCommandOptions {
  roots: DataRoots;
  args: string[];
  json: boolean;
  host?: string | undefined;
  port?: number | undefined;
  client?: TemplatesApiClient | undefined;
}

export const TEMPLATES_USAGE =
  'Usage: devweft templates list|show|add|update|remove ... [--json]\n' +
  '  list                       bundled and your own templates\n' +
  '  show <id>                  one template, all fields\n' +
  '  add <id> --title <t> --description <d> --objective <o> --acceptance <a> [--scope-in <s>] [--scope-out <s>]\n' +
  '  add <id> --file <template.json>   fields from a JSON file (flags win over the file)\n' +
  '  update <id> [same fields]  replace your template (version goes up by one)\n' +
  '  remove <id>                delete your template (bundled ones are read-only)\n';

const FIELD_FLAGS: Array<[flag: string, key: string]> = [
  ['title', 'title'], ['description', 'description'], ['objective', 'objective'],
  ['acceptance', 'acceptanceCriteria'], ['scope-in', 'scopeIn'], ['scope-out', 'scopeOut'],
];

export async function runTemplatesCommand(options: TemplatesCommandOptions, io: CliIo): Promise<number> {
  let parsed: ReturnType<typeof parseArgs>;
  try {
    parsed = parseArgs({
      args: options.args,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        file: { type: 'string' },
        title: { type: 'string' },
        description: { type: 'string' },
        objective: { type: 'string' },
        acceptance: { type: 'string' },
        'scope-in': { type: 'string' },
        'scope-out': { type: 'string' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
  } catch (err) {
    io.stderr(`${TEMPLATES_USAGE}devweft templates: ${(err as Error).message}\n`);
    return EXIT_USAGE;
  }
  const [sub, id] = parsed.positionals;
  const n = parsed.positionals.length;
  const ok =
    (sub === 'list' && n === 1) ||
    ((sub === 'show' || sub === 'add' || sub === 'update' || sub === 'remove') && id !== undefined && id !== '' && n === 2);
  if (!ok) {
    io.stderr(`${TEMPLATES_USAGE}devweft templates: expected "templates list", or "templates show|add|update|remove <id>"\n`);
    return EXIT_USAGE;
  }
  const json = options.json || parsed.values.json === true;

  // Build the body before any connection: a bad file is a usage error.
  let body: Record<string, unknown> | undefined;
  if (sub === 'add' || sub === 'update') {
    body = {};
    if (typeof parsed.values.file === 'string') {
      try {
        const fromFile = JSON.parse(readFileSync(parsed.values.file, 'utf8')) as unknown;
        if (typeof fromFile !== 'object' || fromFile === null || Array.isArray(fromFile)) throw new Error('the file must hold a JSON object');
        body = { ...(fromFile as Record<string, unknown>) };
      } catch (err) {
        io.stderr(`devweft templates: cannot read ${sanitize(parsed.values.file)}: ${sanitize((err as Error).message)}\n`);
        return EXIT_USAGE;
      }
    }
    for (const [flag, key] of FIELD_FLAGS) {
      const v = parsed.values[flag];
      if (typeof v === 'string') body[key] = v;
    }
    body.id = id;
    if (sub === 'add') delete body.version; // the controller starts at 1
  }

  let client: TemplatesApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft templates: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  const fail = (message: string, exitCode: number): number => {
    io.stderr(`devweft templates: ${sanitize(message)}\n`);
    return exitCode;
  };

  if (sub === 'list') {
    const res = await requestAllPages<TemplateRecord>(client, (offset, limit) => `/v1/task-templates?limit=${limit}&offset=${offset}`);
    if (!res.ok) return fail(res.message, res.exitCode);
    const rows = res.value.rows;
    if (json) io.stdout(`${jsonLine({ templates: rows })}\n`);
    else {
      for (const t of rows) io.stdout(`${sanitize(t.id)}  ${sanitize(t.source ?? 'bundled')}  v${t.version}  ${sanitize(t.title)}\n`);
      io.stdout(`${showingLine(rows.length, res.value.total)}\n`);
    }
    return EXIT_OK;
  }

  const path = `/v1/task-templates/${encodeURIComponent(id as string)}`;
  if (sub === 'show') {
    const res = await client.request<{ template: TemplateRecord }>('GET', path);
    if (!res.ok) return fail(res.message, res.exitCode);
    const t = res.value.template;
    if (json) io.stdout(`${jsonLine(t)}\n`);
    else {
      io.stdout(`${sanitize(t.id)}  ${sanitize(t.source ?? 'bundled')}  v${t.version}\n`);
      io.stdout(`title: ${sanitize(t.title)}\ndescription: ${sanitize(t.description)}\nobjective: ${sanitize(t.objective)}\nacceptance: ${sanitize(t.acceptanceCriteria)}\n`);
      if (t.scopeIn !== undefined) io.stdout(`scope in: ${sanitize(t.scopeIn)}\n`);
      if (t.scopeOut !== undefined) io.stdout(`scope out: ${sanitize(t.scopeOut)}\n`);
    }
    return EXIT_OK;
  }

  if (sub === 'remove') {
    const res = await client.request<{ removed: string }>('DELETE', path);
    if (!res.ok) return fail(res.message, res.exitCode);
    if (json) io.stdout(`${jsonLine({ removed: id })}\n`);
    else io.stdout(`removed ${sanitize(id as string)}\n`);
    return EXIT_OK;
  }

  const res = sub === 'add'
    ? await client.request<{ template: TemplateRecord }>('POST', '/v1/task-templates', body)
    : await client.request<{ template: TemplateRecord }>('PUT', path, body);
  if (!res.ok) return fail(res.message, res.exitCode);
  const t = res.value.template;
  if (json) io.stdout(`${jsonLine(t)}\n`);
  else {
    io.stdout(`${sub === 'add' ? 'added' : 'updated'} ${sanitize(t.id)}  v${t.version}\n`);
    io.stdout(`use it: devweft task plan --project <p> --id <task> --template ${sanitize(t.id)}\n`);
  }
  return EXIT_OK;
}
