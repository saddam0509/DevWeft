// `devweft knowledge search` (M3-02, DW-013/004/023; ADR-017/018/025): a
// loopback client only. The running controller (`devweft serve`) owns the
// KnowledgeIndex; this command goes through `LoopbackClient` and renders
// the labelled rows as data — the store and the index are never opened
// from here, so with no controller running it fails with the standard
// "controller unreachable" outcome. Results carry `source: 'data'` and
// are rendered sanitised, never interpreted (ADR-020).
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_USAGE } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the knowledge command needs (test seam). */
export interface KnowledgeApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

/** One search row as the API returns it (knowledge-search spec). */
export interface KnowledgeResultRow {
  path: string;
  kind: string;
  snippet: string;
  score: number;
}

/** The search response body (M3-02; web-ui-consistency 3.15 adds the
 *  shared `{rows, total}` contract alongside `results`). */
export interface KnowledgeSearchBody {
  projectId: string;
  source: string;
  results: KnowledgeResultRow[];
  rows?: KnowledgeResultRow[];
  total?: number;
}

export interface KnowledgeCommandOptions {
  roots: DataRoots;
  /** Full `knowledge …` argv after the command word (subcommand first). */
  args: string[];
  json: boolean;
  /** Endpoint override; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: KnowledgeApiClient | undefined;
}

const KNOWLEDGE_USAGE =
  'Usage: devweft knowledge search --project <id> [--kind <k>] [--limit <n>] [--offset <n>] <query…>\n' +
  '  search  --project <id> <query…>   (project-scoped knowledge search; results are data)\n';

function printResults(io: CliIo, body: KnowledgeSearchBody, json: boolean): void {
  // Prefer the shared `{rows, total}` contract; `results` is the legacy key.
  const rows = Array.isArray(body.rows) ? body.rows : (Array.isArray(body.results) ? body.results : []);
  if (json) {
    for (const row of rows) {
      io.stdout(`${jsonLine({
        projectId: body.projectId,
        source: 'data',
        path: row.path,
        kind: row.kind,
        snippet: row.snippet,
        score: row.score,
      })}\n`);
    }
    return;
  }
  if (rows.length === 0) {
    io.stdout('(no results)\n');
    return;
  }
  for (const row of rows) {
    io.stdout(`${sanitize(row.path)}  ${sanitize(row.kind)}  ${row.score}\n`);
    io.stdout(`  ${sanitize(row.snippet)}\n`);
  }
}

export async function runKnowledgeCommand(options: KnowledgeCommandOptions, io: CliIo): Promise<number> {
  const sub = options.args[0] ?? '';
  const rest = options.args.slice(1);
  if (sub !== 'search') {
    io.stderr(KNOWLEDGE_USAGE);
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
        kind: { type: 'string' },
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
    io.stderr(`devweft knowledge search: ${err instanceof Error ? err.message : String(err)}\n\n${KNOWLEDGE_USAGE}`);
    return EXIT_USAGE;
  }

  const project = values.project as string | undefined;
  if (!project) {
    io.stderr(`devweft knowledge search: --project <id> is required\n\n${KNOWLEDGE_USAGE}`);
    return EXIT_USAGE;
  }
  const query = positionals.join(' ').trim();
  if (query === '') {
    io.stderr(`devweft knowledge search: a query is required\n\n${KNOWLEDGE_USAGE}`);
    return EXIT_USAGE;
  }
  const kind = values.kind as string | undefined;
  if (kind !== undefined && kind !== 'doc' && kind !== 'spec' && kind !== 'adr' && kind !== 'task' && kind !== 'code') {
    io.stderr(`devweft knowledge search: invalid kind "${sanitize(kind)}" (one of doc, spec, adr, task, code)\n\n${KNOWLEDGE_USAGE}`);
    return EXIT_USAGE;
  }
  const limitRaw = values.limit as string | undefined;
  let limit: number | undefined;
  if (limitRaw !== undefined) {
    const parsed = Number(limitRaw);
    if (!Number.isFinite(parsed)) {
      io.stderr(`devweft knowledge search: --limit must be a number, got "${sanitize(limitRaw)}"\n\n${KNOWLEDGE_USAGE}`);
      return EXIT_USAGE;
    }
    limit = parsed;
  }
  const offsetRaw = values.offset as string | undefined;
  let offset: number | undefined;
  if (offsetRaw !== undefined) {
    const parsed = Number(offsetRaw);
    if (!Number.isFinite(parsed) || parsed < 0 || !Number.isInteger(parsed)) {
      io.stderr(`devweft knowledge search: --offset must be a non-negative integer, got "${sanitize(offsetRaw)}"\n\n${KNOWLEDGE_USAGE}`);
      return EXIT_USAGE;
    }
    offset = parsed;
  }

  // Connect (or use the injected seam). With no live controller this is
  // the standard unreachable outcome (exit 4) — never a store fallback.
  let client: KnowledgeApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft knowledge search: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  const params = new URLSearchParams({ q: query });
  if (kind !== undefined) params.set('kind', kind);
  if (limit !== undefined) params.set('limit', String(limit));
  if (offset !== undefined) params.set('offset', String(offset));
  const path = `/v1/projects/${encodeURIComponent(project)}/knowledge/search?${params.toString()}`;
  const res = await client.request<KnowledgeSearchBody>('GET', path);
  if (!res.ok) {
    io.stderr(`devweft knowledge search: ${sanitize(res.message)}\n`);
    return res.exitCode;
  }
  printResults(io, res.value, options.json);
  return EXIT_OK;
}
