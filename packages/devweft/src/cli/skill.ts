// `devweft skill add|list|show|approve|override|reject` (ADR-024, ADR-020;
// DW-012, DW-022; M3-04/M3-08): a loopback client only. The running controller
// (`devweft serve`) is the single store writer (ADR-017); this command sends
// requests through `LoopbackClient` and renders the replies — it never opens
// the store and never runs migrations. Reads use read scope; decisions are
// local-scope writes gated server-side by the human-principal check
// (ADR-018/024) — a remote, agent, or architect principal is refused before
// any write. Verdicts render the stored wording verbatim ("no findings by
// … on …"); nothing here labels a skill safe.
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_USAGE, pageQuery, parsePageArgs, requestAllPages, showingLine } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';
import type { ApprovalResult } from '../skills/index.ts';

/** Structural slice of LoopbackClient the skill command needs (test seam). */
export interface SkillApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

export interface SkillCommandOptions {
  roots: DataRoots;
  /** Full `skill …` argv after the command word (subcommand first). */
  args: string[];
  json: boolean;
  /** Endpoint override for tests; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: SkillApiClient | undefined;
}

const SKILL_USAGE =
  'Usage: devweft skill add|list|show|approve|override|reject|registry … [options]\n' +
  '  add                        <skill-dir>\n' +
  '  list                       [--status <status>] [--limit <1-100>] [--offset <n>]\n' +
  '  show                       --id <intake-id>\n' +
  '  approve                    --id <intake-id>\n' +
  '  override                   --id <intake-id> --reason <text>\n' +
  '  reject                     --id <intake-id>\n' +
  '  registry list|show|promote|approve-promote|revoke|rollback|verify|activate|paths [options]\n';

const SUBCOMMANDS = new Set(['add', 'list', 'show', 'approve', 'override', 'reject', 'registry']);

// --- M3-05 skill registry subcommands (ADR-024; DW-012/DW-013/DW-022/DW-023) ---
// `devweft skill registry …` is a loopback client only (ADR-017 single
// writer): reads are read-scope; writes are local-scope and gated
// server-side by the human-principal check. Registry writes never touch
// the store from the CLI.

const REGISTRY_USAGE =
  'Usage: devweft skill registry list|show|promote|approve-promote|revoke|rollback|verify|activate|paths [options]\n' +
  '  list                      [--limit <1-100>] [--offset <n>]\n' +
  '  show                      --name <skill> [--digest <digest>]\n' +
  '  promote                   --id <intake-id>\n' +
  '  approve-promote           --id <intake-id>\n' +
  '  revoke                    --name <skill> [--digest <digest>]\n' +
  '  rollback                  --name <skill> --digest <digest>\n' +
  '  verify                    --name <skill> [--digest <digest>]\n' +
  '  activate                  --task <task-id> --checkout <path> --skill <name>… [--agent <agent-id>]\n' +
  '  paths                     [--agent <agent-id>] [--platform <linux|darwin|win32>] [--limit <1-100>] [--offset <n>]\n' +
  '  mark-path-verified        --agent <agent-id> --platform <linux|darwin|win32>\n';

const REGISTRY_SUBCOMMANDS = new Set([
  'list', 'show', 'promote', 'approve-promote', 'revoke', 'rollback',
  'verify', 'activate', 'paths', 'mark-path-verified',
]);

interface RegistrySummary {
  name: string;
  digest: string;
  status: string;
  active?: boolean;
  licence: string | null;
  approver?: string;
  [key: string]: unknown;
}

function printRegistrySummary(io: CliIo, row: RegistrySummary, json: boolean): void {
  if (json) {
    const out: Record<string, unknown> = { ...(row as Record<string, unknown>) };
    for (const key of Object.keys(out)) {
      if (out[key] === undefined) delete out[key];
    }
    io.stdout(`${jsonLine(out)}\n`);
    return;
  }
  const licence = row.licence === null || row.licence === undefined ? 'unknown' : String(row.licence);
  const active = row.active === true ? ' (active)' : '';
  io.stdout(`${sanitize(row.name)}  digest: ${sanitize(String(row.digest))}  status: ${sanitize(String(row.status))}${sanitize(active)}  licence: ${sanitize(licence)}\n`);
}

async function runRegistryCommand(options: SkillCommandOptions, io: CliIo): Promise<number> {
  const sub = options.args[1] ?? '';
  const rest = options.args.slice(2);
  if (!REGISTRY_SUBCOMMANDS.has(sub)) {
    io.stderr(REGISTRY_USAGE);
    return EXIT_USAGE;
  }

  let values: Record<string, string | boolean>;
  let positionals: string[];
  try {
    const parsed = parseArgs({
      args: rest,
      allowPositionals: true,
      options: {
        id: { type: 'string' },
        name: { type: 'string' },
        limit: { type: 'string' },
        offset: { type: 'string' },
        digest: { type: 'string' },
        task: { type: 'string' },
        checkout: { type: 'string' },
        skill: { type: 'string', multiple: true },
        agent: { type: 'string' },
        platform: { type: 'string' },
        json: { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
    values = parsed.values as Record<string, string | boolean>;
    positionals = parsed.positionals;
  } catch (err) {
    io.stderr(`devweft skill registry ${sub}: ${err instanceof Error ? err.message : String(err)}\n\n${REGISTRY_USAGE}`);
    return EXIT_USAGE;
  }
  if (positionals.length > 0) {
    io.stderr(`devweft skill registry ${sub}: unexpected argument "${sanitize(positionals[0] as string)}"\n\n${REGISTRY_USAGE}`);
    return EXIT_USAGE;
  }

  const name = values.name as string | undefined;
  const needsName = sub === 'show' || sub === 'revoke' || sub === 'rollback' || sub === 'verify';
  if (needsName && !name) {
    io.stderr(`devweft skill registry ${sub}: --name <skill> is required\n\n${REGISTRY_USAGE}`);
    return EXIT_USAGE;
  }
  if ((sub === 'promote' || sub === 'approve-promote') && !values.id) {
    io.stderr(`devweft skill registry ${sub}: --id <intake-id> is required\n\n${REGISTRY_USAGE}`);
    return EXIT_USAGE;
  }
  if (sub === 'rollback' && !values.digest) {
    io.stderr('devweft skill registry rollback: --digest <digest> is required\n\n' + REGISTRY_USAGE);
    return EXIT_USAGE;
  }
  if (sub === 'activate') {
    const skills = values.skill as unknown as string[] | undefined;
    if (!values.task || !values.checkout || !skills || skills.length === 0) {
      io.stderr('devweft skill registry activate: --task <task-id> --checkout <path> --skill <name>… are required\n\n' + REGISTRY_USAGE);
      return EXIT_USAGE;
    }
  }
  if (sub === 'mark-path-verified' && !values.platform) {
    io.stderr('devweft skill registry mark-path-verified: --platform <linux|darwin|win32> is required\n\n' + REGISTRY_USAGE);
    return EXIT_USAGE;
  }

  let client: SkillApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft skill registry ${sub}: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  const failRegistry = (outcome: Extract<ClientOutcome<unknown>, { ok: false }>): number => {
    io.stderr(`devweft skill registry ${sub}: ${sanitize(outcome.message)}\n`);
    return outcome.exitCode;
  };

  switch (sub) {
    case 'list': {
      const pageArgs = parsePageArgs(values);
      if ('error' in pageArgs) {
        io.stderr(`devweft skill registry list: ${pageArgs.error}\n\n${REGISTRY_USAGE}`);
        return EXIT_USAGE;
      }
      const explicit = pageArgs.limit !== undefined || pageArgs.offset !== undefined;
      const res = explicit
        ? await client.request<{ rows: RegistrySummary[]; total: number }>(
            'GET',
            `/v1/skills/registry?${pageQuery(pageArgs).slice(1)}`,
          )
        : await requestAllPages<RegistrySummary>(client, (offset, limit) => `/v1/skills/registry?limit=${limit}&offset=${offset}`);
      if (!res.ok) return failRegistry(res);
      for (const row of res.value.rows ?? []) printRegistrySummary(io, row, options.json);
      if (!options.json) io.stdout(`${showingLine((res.value.rows ?? []).length, res.value.total)}\n`);
      return EXIT_OK;
    }
    case 'show': {
      const digest = values.digest as string | undefined;
      const query = digest ? `?digest=${encodeURIComponent(digest)}` : '';
      const res = await client.request<{ skill: RegistrySummary }>('GET', `/v1/skills/registry/${encodeURIComponent(name as string)}${query}`);
      if (!res.ok) return failRegistry(res);
      printRegistrySummary(io, res.value.skill, options.json);
      return EXIT_OK;
    }
    case 'promote':
    case 'approve-promote': {
      const intakeId = values.id as string;
      // The registry write route is keyed by skill name; promotion resolves
      // the name from the intake server-side, so any valid name placeholder
      // routes there — read the name from the body the server recorded.
      const body = sub === 'promote' ? { command: 'promote', intakeId } : { command: 'approve-promote', intakeId };
      const res = await client.request<{ skill: RegistrySummary }>('POST', `/v1/skills/registry/${encodeURIComponent(name ?? 'promote')}/commands`, body);
      if (!res.ok) return failRegistry(res);
      printRegistrySummary(io, res.value.skill, options.json);
      return EXIT_OK;
    }
    case 'revoke': {
      const digest = values.digest as string | undefined;
      const res = await client.request<{ skill: RegistrySummary }>('POST', `/v1/skills/registry/${encodeURIComponent(name as string)}/commands`, {
        command: 'revoke',
        ...(digest ? { digest } : {}),
      });
      if (!res.ok) return failRegistry(res);
      printRegistrySummary(io, res.value.skill, options.json);
      return EXIT_OK;
    }
    case 'rollback': {
      const res = await client.request<{ skill: RegistrySummary }>('POST', `/v1/skills/registry/${encodeURIComponent(name as string)}/commands`, {
        command: 'rollback',
        digest: values.digest as string,
      });
      if (!res.ok) return failRegistry(res);
      printRegistrySummary(io, res.value.skill, options.json);
      return EXIT_OK;
    }
    case 'verify': {
      const digest = values.digest as string | undefined;
      const res = await client.request<{ verification: { ok: boolean; digest?: string; reason?: string } }>(
        'POST',
        `/v1/skills/registry/${encodeURIComponent(name as string)}/commands`,
        { command: 'verify', ...(digest ? { digest } : {}) },
      );
      if (!res.ok) return failRegistry(res);
      const v = res.value.verification;
      if (options.json) {
        io.stdout(`${jsonLine({ name, ...(v as Record<string, unknown>) })}\n`);
      } else if (v.ok) {
        io.stdout(`verified ${sanitize(name as string)}@${sanitize(String(v.digest ?? ''))}\n`);
      } else {
        io.stdout(`not verified ${sanitize(name as string)}: ${sanitize(String(v.reason ?? ''))}\n`);
      }
      return EXIT_OK;
    }
    case 'activate': {
      const skills = values.skill as unknown as string[];
      const res = await client.request<{ activation: { activated: Array<{ name: string; digest: string; path: string }>; refused: Array<{ name: string; reason: string }>; agentPath: string; pathVerified: boolean } }>(
        'POST',
        `/v1/skills/registry/${encodeURIComponent(skills[0] as string)}/commands`,
        {
          command: 'activate',
          taskId: values.task as string,
          checkoutPath: values.checkout as string,
          skillIds: skills,
          ...(values.agent ? { agentId: values.agent as string } : {}),
        },
      );
      if (!res.ok) return failRegistry(res);
      const act = res.value.activation;
      if (options.json) {
        io.stdout(`${jsonLine({ ...(act as unknown as Record<string, unknown>) })}\n`);
      } else {
        for (const a of act.activated) {
          io.stdout(`activated ${sanitize(a.name)}@${sanitize(a.digest)} -> ${sanitize(a.path)} (${act.pathVerified ? 'verified' : 'unverified'} path ${sanitize(act.agentPath)})\n`);
        }
        for (const r of act.refused) {
          io.stdout(`refused ${sanitize(r.name)}: ${sanitize(r.reason)}\n`);
        }
      }
      return EXIT_OK;
    }
    case 'paths': {
      const agent = values.agent as string | undefined;
      const platform = values.platform as string | undefined;
      const pageArgs = parsePageArgs(values);
      if ('error' in pageArgs) {
        io.stderr(`devweft skill registry paths: ${pageArgs.error}\n\n${REGISTRY_USAGE}`);
        return EXIT_USAGE;
      }
      const explicit = pageArgs.limit !== undefined || pageArgs.offset !== undefined;
      const pageFor = (offset: number, limit: number): string => {
        const qs = new URLSearchParams();
        if (agent) qs.set('agent', agent);
        if (platform) qs.set('platform', platform);
        qs.set('limit', String(limit));
        qs.set('offset', String(offset));
        return `/v1/skills/paths?${qs.toString()}`;
      };
      const res = explicit
        ? await client.request<{ rows: Array<{ agentId: string; platform: string; path: string; verified: boolean }>; total: number }>(
            'GET',
            (() => {
              const qs = new URLSearchParams();
              if (agent) qs.set('agent', agent);
              if (platform) qs.set('platform', platform);
              const base = qs.toString();
              return `/v1/skills/paths?${base === '' ? pageQuery(pageArgs).slice(1) : `${base}${pageQuery(pageArgs)}`}`;
            })(),
          )
        : await requestAllPages<{ agentId: string; platform: string; path: string; verified: boolean }>(client, pageFor);
      if (!res.ok) return failRegistry(res);
      for (const p of res.value.rows ?? []) {
        if (options.json) {
          io.stdout(`${jsonLine({ agentId: p.agentId, platform: p.platform, path: p.path, verified: p.verified })}\n`);
        } else {
          io.stdout(`${sanitize(p.agentId)} ${sanitize(p.platform)} ${sanitize(p.path)} ${p.verified ? 'verified' : 'unverified'}\n`);
        }
      }
      if (!options.json) io.stdout(`${showingLine((res.value.rows ?? []).length, res.value.total)}\n`);
      return EXIT_OK;
    }
    case 'mark-path-verified': {
      const res = await client.request<{ path: { agentId: string; platform: string; path: string; verified: boolean } }>(
        'POST',
        '/v1/skills/registry/opencode/commands',
        {
          command: 'mark-path-verified',
          agentId: (values.agent as string | undefined) ?? 'opencode',
          platform: values.platform as string,
        },
      );
      if (!res.ok) return failRegistry(res);
      const p = res.value.path;
      if (options.json) {
        io.stdout(`${jsonLine({ agentId: p.agentId, platform: p.platform, path: p.path, verified: p.verified })}\n`);
      } else {
        io.stdout(`${sanitize(p.agentId)} ${sanitize(p.platform)} ${sanitize(p.path)} verified\n`);
      }
      return EXIT_OK;
    }
    default:
      return EXIT_USAGE;
  }
}

interface SkillSummary {
  id: string;
  sourceName: string;
  status: string;
  licence: string | null;
  treeDigest: string | null;
  risk?: string;
  verdict?: string;
}

/** `rejectSkill` wire result (decisions.ts): no approval row is ever written. */
interface SkillRejection {
  intakeId: string;
  status: string;
  approved: boolean;
}

function printApproval(io: CliIo, result: ApprovalResult, json: boolean): void {
  if (json) {
    io.stdout(`${jsonLine(result)}\n`);
    return;
  }
  io.stdout(
    `${sanitize(result.intakeId)}  status: ${sanitize(result.status)}  kind: ${sanitize(result.kind)}  digest: ${sanitize(result.treeDigest)}  approver: ${sanitize(result.approver)}\n`,
  );
}

function printRejection(io: CliIo, result: SkillRejection, json: boolean): void {
  if (json) {
    io.stdout(`${jsonLine(result)}\n`);
    return;
  }
  io.stdout(
    `${sanitize(result.intakeId)}  status: ${sanitize(result.status)}  approved: ${result.approved ? 'true' : 'false'}\n`,
  );
}

function printSummary(io: CliIo, skill: SkillSummary, json: boolean): void {
  if (json) {
    const row: Record<string, unknown> = { ...(skill as unknown as Record<string, unknown>) };
    for (const key of Object.keys(row)) {
      if (row[key] === undefined) delete row[key];
    }
    io.stdout(`${jsonLine(row)}\n`);
    return;
  }
  const licence = skill.licence === null ? 'unknown' : skill.licence;
  io.stdout(`${sanitize(skill.id)}  ${sanitize(skill.sourceName)}  status: ${sanitize(skill.status)}  licence: ${sanitize(licence)}\n`);
  if (skill.risk) io.stdout(`  risk: ${sanitize(skill.risk)}\n`);
  if (skill.verdict) io.stdout(`  verdict: ${sanitize(skill.verdict)}\n`);
}

function printDetail(io: CliIo, skill: SkillSummary & { findings?: unknown[] }, json: boolean): void {
  printSummary(io, skill, json);
  if (json) return;
  const findings = Array.isArray(skill.findings) ? skill.findings : [];
  for (const f of findings) {
    const row = f as Record<string, unknown>;
    const where = typeof row.filePath === 'string' ? ` ${sanitize(row.filePath)}` : '';
    io.stdout(`  [${sanitize(String(row.severity ?? ''))}]${where} ${sanitize(String(row.message ?? ''))}\n`);
  }
}

function fail(io: CliIo, sub: string, outcome: Extract<ClientOutcome<unknown>, { ok: false }>): number {
  io.stderr(`devweft skill ${sub}: ${sanitize(outcome.message)}\n`);
  return outcome.exitCode;
}

export async function runSkillCommand(options: SkillCommandOptions, io: CliIo): Promise<number> {
  const sub = options.args[0] ?? '';
  const rest = options.args.slice(1);
  if (!SUBCOMMANDS.has(sub)) {
    io.stderr(SKILL_USAGE);
    return EXIT_USAGE;
  }
  if (sub === 'registry') {
    return runRegistryCommand(options, io);
  }

  let values: Record<string, string | boolean>;
  let positionals: string[];
  try {
    const parsed = parseArgs({
      args: rest,
      allowPositionals: true,
      options: {
        id: { type: 'string' },
        status: { type: 'string' },
        limit: { type: 'string' },
        offset: { type: 'string' },
        reason: { type: 'string' },
        json: { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
    values = parsed.values as Record<string, string | boolean>;
    positionals = parsed.positionals;
  } catch (err) {
    io.stderr(`devweft skill ${sub}: ${err instanceof Error ? err.message : String(err)}\n\n${SKILL_USAGE}`);
    return EXIT_USAGE;
  }
  // `add` takes its one positional (<skill-dir>); every other subcommand
  // takes none, as before.
  if (sub !== 'add' && positionals.length > 0) {
    io.stderr(`devweft skill ${sub}: unexpected argument "${sanitize(positionals[0] as string)}"\n\n${SKILL_USAGE}`);
    return EXIT_USAGE;
  }
  if (sub === 'add' && positionals.length !== 1) {
    io.stderr(`devweft skill add: exactly one <skill-dir> argument is required\n\n${SKILL_USAGE}`);
    return EXIT_USAGE;
  }

  const id = values.id as string | undefined;
  if (sub !== 'list' && sub !== 'add' && !id) {
    io.stderr(`devweft skill ${sub}: --id <intake-id> is required\n\n${SKILL_USAGE}`);
    return EXIT_USAGE;
  }
  if (sub === 'override' && !(values.reason as string | undefined)) {
    io.stderr('devweft skill override: --reason <text> is required\n\n' + SKILL_USAGE);
    return EXIT_USAGE;
  }

  // Connect (or use the injected seam). With no live controller this is the
  // standard unreachable outcome (exit 4) — never a store fallback.
  let client: SkillApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft skill ${sub}: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  switch (sub) {
    case 'add': {
      // Resolve client-side so the controller gets an absolute path even
      // when the owner passes a relative folder; the server refuses empty
      // or relative paths as defence in depth.
      const sourceDir = resolve(positionals[0] as string);
      const res = await client.request<{ intakeId: string; risk: string; status: string; label: string }>('POST', '/v1/skills', { sourceDir });
      if (!res.ok) return fail(io, sub, res);
      if (options.json) {
        io.stdout(`${jsonLine({ intakeId: res.value.intakeId, risk: res.value.risk, status: res.value.status, label: res.value.label })}\n`);
      } else {
        io.stdout(`intake: ${sanitize(res.value.intakeId)}\n  risk: ${sanitize(res.value.risk)}\n  status: ${sanitize(res.value.status)}\n  verdict: ${sanitize(res.value.label)}\n`);
      }
      return EXIT_OK;
    }
    case 'list': {
      const status = values.status as string | undefined;
      const pageArgs = parsePageArgs(values);
      if ('error' in pageArgs) {
        io.stderr(`devweft skill list: ${pageArgs.error}\n\n${SKILL_USAGE}`);
        return EXIT_USAGE;
      }
      const explicit = pageArgs.limit !== undefined || pageArgs.offset !== undefined;
      const pageFor = (offset: number, limit: number): string => {
        const qs = new URLSearchParams();
        if (status) qs.set('status', status);
        qs.set('limit', String(limit));
        qs.set('offset', String(offset));
        return `/v1/skills?${qs.toString()}`;
      };
      const res = explicit
        ? await client.request<{ rows: SkillSummary[]; total: number }>(
            'GET',
            `/v1/skills?${[status ? `status=${encodeURIComponent(status)}` : '', pageQuery(pageArgs).slice(1)].filter((s) => s !== '').join('&')}`,
          )
        : await requestAllPages<SkillSummary>(client, pageFor);
      if (!res.ok) return fail(io, sub, res);
      for (const skill of res.value.rows ?? []) printSummary(io, skill, options.json);
      // M8-04 (DW-012): an empty list is printed, never silence (human only).
      if (!options.json) {
        if ((res.value.rows ?? []).length === 0) io.stdout(explicit ? '(no skills on this page)\n' : '(no skills)\n');
        io.stdout(`${showingLine((res.value.rows ?? []).length, res.value.total)}\n`);
      }
      return EXIT_OK;
    }
    case 'show': {
      const res = await client.request<{ skill: SkillSummary & { findings?: unknown[] } }>('GET', `/v1/skills/${encodeURIComponent(id as string)}`);
      if (!res.ok) return fail(io, sub, res);
      printDetail(io, res.value.skill, options.json);
      return EXIT_OK;
    }
    case 'approve': {
      const res = await client.request<{ skill: ApprovalResult }>('POST', `/v1/skills/${encodeURIComponent(id as string)}/commands`, { command: 'approve' });
      if (!res.ok) return fail(io, sub, res);
      printApproval(io, res.value.skill, options.json);
      return EXIT_OK;
    }
    case 'override': {
      const res = await client.request<{ skill: ApprovalResult }>('POST', `/v1/skills/${encodeURIComponent(id as string)}/commands`, {
        command: 'override',
        reason: values.reason as string,
      });
      if (!res.ok) return fail(io, sub, res);
      printApproval(io, res.value.skill, options.json);
      return EXIT_OK;
    }
    case 'reject': {
      const res = await client.request<{ skill: SkillRejection }>('POST', `/v1/skills/${encodeURIComponent(id as string)}/commands`, { command: 'reject' });
      if (!res.ok) return fail(io, sub, res);
      printRejection(io, res.value.skill, options.json);
      return EXIT_OK;
    }
    default:
      return EXIT_USAGE;
  }
}
