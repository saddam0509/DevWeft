// `devweft roles show|set|enable|disable|preview` (M9-04, DW-011;
// ADR-017 single writer, ADR-018): a loopback client only. The running
// controller (`devweft serve`) owns the store and the config file; these
// commands go through `LoopbackClient` and render the replies — the store
// is never opened from here, so with no controller running they fail with
// the standard "controller unreachable" outcome. Writes are gated
// server-side by the human-principal check on the admitted Principal;
// this command never supplies credentials.
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_USAGE } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';
import { ROLE_IDS } from '../roles/index.ts';
import type { RoleAssignment, RoleId, RolesConfig, RolesPreview } from '../roles/index.ts';

/** Structural slice of LoopbackClient the roles command needs (test seam). */
export interface RolesApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

/** Response envelopes of the roles routes (UX-API-CONTRACTS). */
export interface RolesResponse {
  roles: RolesConfig;
}

export interface RolesPreviewResponse {
  preview: RolesPreview;
}

export interface RolesCommandOptions {
  roots: DataRoots;
  /** Full `roles …` argv after the command word (subcommand first). */
  args: string[];
  json: boolean;
  /** Endpoint override; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: RolesApiClient | undefined;
}

const ROLES_USAGE =
  'Usage: devweft roles show|set|enable|disable|preview [args]\n' +
  '  show [--json]                                   (effective roles configuration)\n' +
  '  set <role> <model…> [--free-only] [--budget n] [--tools]\n' +
  '  enable|disable <role>\n' +
  '  preview [--json]                                (who would run now)\n' +
  `  roles: ${ROLE_IDS.join(', ')}\n`;

function isRoleId(value: string): value is RoleId {
  return (ROLE_IDS as readonly string[]).includes(value);
}

function assignmentFor(config: RolesConfig, role: RoleId): RoleAssignment | undefined {
  return config.assignments.find((a) => a.role === role);
}

function printConfig(io: CliIo, config: RolesConfig, json: boolean): void {
  if (json) {
    io.stdout(`${jsonLine(config)}\n`);
    return;
  }
  for (const role of ROLE_IDS) {
    const a = assignmentFor(config, role);
    const label = sanitize(role);
    if (!a) {
      io.stdout(`${label}: (default)\n`);
      continue;
    }
    const state = a.enabled ? 'enabled' : 'disabled';
    const chain = a.chain.length === 0 ? '(ranked default)' : a.chain.map((m) => sanitize(m)).join(', ');
    const rules: string[] = [];
    if (a.rules.freeOnly) rules.push('free-only');
    if (a.rules.budgetCeiling !== null) rules.push(`budget<=${a.rules.budgetCeiling}`);
    if (a.rules.requireToolCalls) rules.push('tools-required');
    if (a.rules.egmReview === 'before-start') rules.push('egmReview:before-start');
    io.stdout(`${label} [${state}] ${chain}${rules.length > 0 ? ` (${rules.join(', ')})` : ''}\n`);
  }
}

function printPreview(io: CliIo, preview: RolesPreview, json: boolean, reviewerEgmReview?: 'off' | 'before-start'): void {
  if (json) {
    io.stdout(`${jsonLine(preview)}\n`);
    return;
  }
  for (const row of preview.roles) {
    const active = row.active !== null ? sanitize(row.active) : '(none)';
    io.stdout(`${sanitize(row.role)}: ${active} — ${sanitize(row.reason)}\n`);
    if (row.role === 'reviewer' && reviewerEgmReview !== undefined) {
      // M10-02 (ADR-042): surface the EGM review rule next to the
      // reviewer row; eligibility itself is unchanged by the rule.
      io.stdout(`  egmReview: ${reviewerEgmReview}\n`);
    }
    for (const fb of row.fallbacks) {
      if (fb.eligible) continue;
      io.stdout(`  ${sanitize(fb.model)}: ineligible (${fb.reasons.map((r) => sanitize(r)).join(', ')})\n`);
    }
  }
}

function fail(io: CliIo, sub: string, outcome: Extract<ClientOutcome<unknown>, { ok: false }>): number {
  io.stderr(`devweft roles ${sub}: ${sanitize(outcome.message)}\n`);
  return outcome.exitCode;
}

export async function runRolesCommand(options: RolesCommandOptions, io: CliIo): Promise<number> {
  const sub = options.args[0] ?? '';
  const rest = options.args.slice(1);
  if (sub !== 'show' && sub !== 'set' && sub !== 'enable' && sub !== 'disable' && sub !== 'preview') {
    io.stderr(ROLES_USAGE);
    return EXIT_USAGE;
  }

  let values: Record<string, string | boolean>;
  let positionals: string[];
  try {
    const parsed = parseArgs({
      args: rest,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        'free-only': { type: 'boolean' },
        budget: { type: 'string' },
        tools: { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
    values = parsed.values as Record<string, string | boolean>;
    positionals = parsed.positionals;
  } catch (err) {
    io.stderr(`devweft roles ${sub}: ${err instanceof Error ? err.message : String(err)}\n\n${ROLES_USAGE}`);
    return EXIT_USAGE;
  }

  const budgetRaw = values.budget as string | undefined;
  let budget: number | null = null;
  if (budgetRaw !== undefined) {
    budget = Number(budgetRaw);
    if (!Number.isFinite(budget) || budget < 0) {
      io.stderr(`devweft roles set: --budget must be a finite number >= 0\n\n${ROLES_USAGE}`);
      return EXIT_USAGE;
    }
  }

  // Role/positional validation per subcommand (usage errors before any dial).
  let role: RoleId | undefined;
  if (sub === 'set' || sub === 'enable' || sub === 'disable') {
    const candidate = positionals[0] ?? '';
    if (!isRoleId(candidate)) {
      io.stderr(`devweft roles ${sub}: role must be one of ${ROLE_IDS.join(', ')}\n\n${ROLES_USAGE}`);
      return EXIT_USAGE;
    }
    role = candidate;
  }
  if (sub === 'set') {
    const models = positionals.slice(1);
    if (models.length === 0) {
      io.stderr(`devweft roles set: at least one provider/model id is required\n\n${ROLES_USAGE}`);
      return EXIT_USAGE;
    }
    if (models.some((m) => !isProviderModel(m))) {
      io.stderr(`devweft roles set: every model must be a provider/model id\n\n${ROLES_USAGE}`);
      return EXIT_USAGE;
    }
    if (new Set(models).size !== models.length) {
      io.stderr(`devweft roles set: model ids must be unique\n\n${ROLES_USAGE}`);
      return EXIT_USAGE;
    }
  } else if (sub === 'enable' || sub === 'disable') {
    if (positionals.length !== 1) {
      io.stderr(`devweft roles ${sub}: exactly one role is required\n\n${ROLES_USAGE}`);
      return EXIT_USAGE;
    }
  } else if (positionals.length > 0) {
    io.stderr(`devweft roles ${sub}: unexpected argument "${sanitize(positionals[0] as string)}"\n\n${ROLES_USAGE}`);
    return EXIT_USAGE;
  }

  // Connect (or use the injected seam). With no live controller this is
  // the standard unreachable outcome (exit 4) — never a store fallback.
  let client: RolesApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft roles ${sub}: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  if (sub === 'show') {
    const res = await client.request<RolesResponse>('GET', '/v1/roles');
    if (!res.ok) return fail(io, sub, res);
    printConfig(io, res.value.roles, options.json);
    return EXIT_OK;
  }
  if (sub === 'preview') {
    const res = await client.request<RolesPreviewResponse>('GET', '/v1/roles/preview');
    if (!res.ok) return fail(io, sub, res);
    // M10-02 (ADR-042): the reviewer egmReview rule rides the roles
    // read; a failed read simply omits the line (preview unchanged).
    let reviewerEgmReview: 'off' | 'before-start' | undefined;
    const rolesRes = await client.request<RolesResponse>('GET', '/v1/roles');
    if (rolesRes.ok) {
      const reviewer = assignmentFor(rolesRes.value.roles, 'reviewer');
      reviewerEgmReview = reviewer?.rules.egmReview === 'before-start' ? 'before-start' : 'off';
    }
    printPreview(io, res.value.preview, options.json, reviewerEgmReview);
    return EXIT_OK;
  }

  // set | enable | disable: read current, mutate one assignment, PUT whole.
  const current = await client.request<RolesResponse>('GET', '/v1/roles');
  if (!current.ok) return fail(io, sub, current);
  const config: RolesConfig = {
    version: 1,
    assignments: current.value.roles.assignments.map((a) => ({ ...a, chain: [...a.chain], rules: { ...a.rules } })),
  };
  const targetRole = role as RoleId;
  let target = assignmentFor(config, targetRole);
  if (!target) {
    target = {
      role: targetRole,
      enabled: true,
      chain: [],
      rules: { freeOnly: false, budgetCeiling: null, requireToolCalls: false, egmReview: 'off' },
    };
    config.assignments.push(target);
  }
  if (sub === 'set') {
    target.chain = positionals.slice(1);
    target.enabled = true;
    if (values['free-only'] === true) target.rules.freeOnly = true;
    if (budget !== null) target.rules.budgetCeiling = budget;
    if (values.tools === true) target.rules.requireToolCalls = true;
  } else {
    target.enabled = sub === 'enable';
  }

  const res = await client.request<RolesResponse>('PUT', '/v1/roles', { roles: config });
  if (!res.ok) return fail(io, sub, res);
  printConfig(io, res.value.roles, options.json);
  return EXIT_OK;
}

function isProviderModel(value: string): boolean {
  const slash = value.indexOf('/');
  return slash > 0 && slash < value.length - 1 && !/\s/.test(value);
}
