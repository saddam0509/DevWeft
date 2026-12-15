// `devweft recipe list|show <id>|plan <id>|apply <id>
// [--confirm-overlay]|import <file>|export --out <file>` (M9-05,
// ADR-041 decision 4; DW-005): a loopback client only. The running
// controller owns recipes, plans, config and the overlay file; these
// commands go through `LoopbackClient` and render the replies — the
// store is never opened from here, so with no controller running they
// fail with the standard "controller unreachable" outcome. `apply`
// plans first and carries the returned `planId`; overlay entries are
// written only with `--confirm-overlay`. Export composes roles and
// overlay rows through the API plus the user config file read (the
// `devweft config` precedent, file read — never the store) and writes
// a secret-free recipe file.
import { parseArgs } from 'node:util';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_FAILURE, EXIT_OK, EXIT_USAGE, pageQuery, parsePageArgs, requestAllPages, showingLine } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';
import { KEY_SPECS, loadConfig } from '../config/index.ts';
import { buildExportRecipe, validateRecipe } from '../recipes/index.ts';
import type { Recipe, RecipePlan, RecipeSummary } from '../recipes/index.ts';
import type { RolesConfig } from '../roles/index.ts';

/** Structural slice of LoopbackClient the recipe command needs (test seam). */
export interface RecipeApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

/** Response envelopes of the recipe routes (UX-API-CONTRACTS). */
export interface RecipeListResponse {
  rows: RecipeSummary[];
  total: number;
}

export interface RecipeGetResponse {
  recipe: Recipe;
}

export interface RecipePlanResponse {
  plan: RecipePlan;
}

export interface RecipeApplyResponse {
  applied: RecipePlan;
}

export interface RecipeImportResponse {
  recipe: RecipeSummary;
}

/** One stored overlay row as `GET /v1/overlay` serves it (store shape). */
export interface OverlayRowView {
  provider: string;
  model: string | null;
  access: string;
  trainsOnPrompts?: boolean;
  tosSummary?: string;
  tosSource?: string;
  lastVerified?: string;
  source: string;
  verifiedBy?: string;
}

export interface OverlayListResponse {
  rows: OverlayRowView[];
  total: number;
}

export interface RolesResponseView {
  roles: RolesConfig;
}

export interface RecipeCommandOptions {
  roots: DataRoots;
  /** Full `recipe …` argv after the command word (subcommand first). */
  args: string[];
  json: boolean;
  /** Endpoint override; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: RecipeApiClient | undefined;
}

const RECIPE_USAGE =
  'Usage: devweft recipe list|show <id>|plan <id>|apply <id> [--confirm-overlay]|import <file>|export --out <file>\n' +
  '  list [--json] [--limit <1-100>] [--offset <n>]  bundled + imported recipe summaries\n' +
  '  show <id> [--json]                           one full recipe\n' +
  '  plan <id> [--json]                           dry run: changes, missing requirements, unverified free models\n' +
  '  apply <id> [--confirm-overlay] [--json]      plan, then apply (overlay entries only with --confirm-overlay)\n' +
  '  import <file> [--json]                       validate and register a recipe file\n' +
  '  export --out <file> [--json]                 write the current setup as a secret-free recipe\n';

function fail(io: CliIo, sub: string, outcome: Extract<ClientOutcome<unknown>, { ok: false }>): number {
  io.stderr(`devweft recipe ${sub}: ${sanitize(outcome.message)}\n`);
  return outcome.exitCode;
}

function usageError(io: CliIo, message: string): number {
  io.stderr(`devweft recipe: ${sanitize(message)}\n\n${RECIPE_USAGE}`);
  return EXIT_USAGE;
}

function printSummaries(io: CliIo, recipes: RecipeSummary[], json: boolean): void {
  if (json) {
    for (const recipe of recipes) io.stdout(`${jsonLine(recipe)}\n`);
    return;
  }
  for (const r of recipes) {
    io.stdout(
      `${sanitize(r.id)}  ${sanitize(r.name)}  [${sanitize(r.audience)}, ${sanitize(r.costClass)}, evidence ${sanitize(r.evidenceDate)}] ${sanitize(r.tagline)}\n`,
    );
  }
}

function printRecipe(io: CliIo, recipe: Recipe, json: boolean): void {
  if (json) {
    io.stdout(`${jsonLine(recipe)}\n`);
    return;
  }
  io.stdout(`${sanitize(recipe.id)} — ${sanitize(recipe.name)}\n`);
  io.stdout(`${sanitize(recipe.tagline)}\n`);
  io.stdout(`${sanitize(recipe.description)}\n`);
  io.stdout(`audience ${sanitize(recipe.audience)}, cost class ${sanitize(recipe.costClass)}, evidence ${sanitize(recipe.evidenceDate)}\n`);
  if (recipe.requires.length > 0) {
    io.stdout(`requires: ${recipe.requires.map((r) => `${sanitize(r.kind)}:${sanitize(r.id)}${r.optional ? ' (optional)' : ''}`).join(', ')}\n`);
  }
  const configKeys = Object.keys(recipe.config);
  if (configKeys.length > 0) {
    io.stdout(`config: ${configKeys.map((k) => `${sanitize(k)}=${sanitize(JSON.stringify(recipe.config[k]))}`).join(', ')}\n`);
  }
  if (recipe.overlayEntries.length > 0) {
    io.stdout(`overlay entries:\n`);
    for (const e of recipe.overlayEntries) {
      io.stdout(`  ${sanitize(e.provider)}/${sanitize(e.model)} (${sanitize(e.access)}, claimedFree=${e.claimedFree}) — ${sanitize(e.evidence)}\n`);
    }
  }
}

function renderValue(value: unknown): string {
  if (value === null || value === undefined) return '(unset)';
  if (typeof value === 'string') return value === '' ? '(unset)' : value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

/**
 * Human plan rendering (CORRECTION 1): one line per change instead of
 * the whole roles JSON. Roles expand per assignment — only roles that
 * differ from the current ones are shown. Overlay lines stay on
 * separate lines naming the model, access, cost and confirmation.
 * `--json` keeps the full structure (handled by the caller).
 */
function printPlan(io: CliIo, plan: RecipePlan, json: boolean, verb: string): void {
  if (json) {
    io.stdout(`${jsonLine(plan)}\n`);
    return;
  }
  io.stdout(`${verb} plan for ${sanitize(plan.recipeId)} (${sanitize(plan.planId)})\n`);
  if (plan.changes.length === 0) {
    io.stdout('  changes: (none — already configured)\n');
  } else {
    io.stdout('  changes:\n');
    for (const c of plan.changes) {
      if (c.kind === 'roles') {
        const from = c.from as RolesConfig | null;
        const to = c.to as RolesConfig;
        const fromByRole = new Map((from?.assignments ?? []).map((a) => [a.role, a]));
        for (const assignment of to.assignments) {
          const before = fromByRole.get(assignment.role);
          const same = JSON.stringify(before) === JSON.stringify(assignment);
          if (same) continue;
          const chain = assignment.chain.length > 0 ? assignment.chain.join(', ') : 'ranked default';
          const rules: string[] = [];
          if (assignment.rules.freeOnly) rules.push('free-only');
          if (assignment.rules.requireToolCalls) rules.push('tools required');
          if (assignment.rules.budgetCeiling !== null) rules.push(`budget ≤ ${assignment.rules.budgetCeiling}`);
          const suffix = rules.length > 0 ? ` · ${rules.join(', ')}` : '';
          io.stdout(`    role    ${sanitize(assignment.role)}  ${sanitize(chain)}${sanitize(suffix)}\n`);
        }
        continue;
      }
      if (c.kind === 'overlay') {
        const to = c.to as { provider: string; model: string; access: string; cost?: { input?: number; output?: number } } | null;
        const subject = sanitize(c.key);
        if (to && typeof to === 'object') {
          const costText = to.cost && typeof to.cost.input === 'number' && typeof to.cost.output === 'number'
            ? (to.cost.input === 0 && to.cost.output === 0 ? 'free' : `cost ${to.cost.input}/${to.cost.output}`)
            : 'unknown cost';
          io.stdout(`    overlay ${subject}  new · ${sanitize(to.access)} · ${sanitize(costText)} · needs --confirm-overlay\n`);
        } else {
          io.stdout(`    overlay ${subject}  ${sanitize(renderValue(c.from))} → ${sanitize(renderValue(c.to))}\n`);
        }
        continue;
      }
      io.stdout(`    config  ${sanitize(c.key)}  ${sanitize(renderValue(c.from))} → ${sanitize(renderValue(c.to))}\n`);
    }
  }
  if (plan.missing.length === 0) {
    io.stdout('  missing: (none)\n');
  } else {
    io.stdout('  missing:\n');
    for (const m of plan.missing) {
      io.stdout(`    ${sanitize(m.kind)}:${sanitize(m.id)} — fix: ${sanitize(m.fix)}\n`);
    }
  }
  if (plan.hints && plan.hints.length > 0) {
    for (const hint of plan.hints) {
      io.stdout(`  hint: ${sanitize(hint)}\n`);
    }
  }
  if (plan.unverifiedFree.length > 0) {
    io.stdout(`  unverified free (written with unknown cost): ${plan.unverifiedFree.map((m) => sanitize(m)).join(', ')}\n`);
  }
}

export async function runRecipeCommand(options: RecipeCommandOptions, io: CliIo): Promise<number> {
  const sub = options.args[0] ?? '';
  const rest = options.args.slice(1);
  if (sub !== 'list' && sub !== 'show' && sub !== 'plan' && sub !== 'apply' && sub !== 'import' && sub !== 'export') {
    io.stderr(RECIPE_USAGE);
    return EXIT_USAGE;
  }

  // Argument parsing/validation before any dial (usage errors exit 2).
  let values: Record<string, string | boolean>;
  let positionals: string[];
  try {
    const parsed = parseArgs({
      args: rest,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        limit: { type: 'string' },
        offset: { type: 'string' },
        'confirm-overlay': { type: 'boolean' },
        out: { type: 'string' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
    values = parsed.values as Record<string, string | boolean>;
    positionals = parsed.positionals;
  } catch (err) {
    return usageError(io, err instanceof Error ? err.message : String(err));
  }

  const needsId = sub === 'show' || sub === 'plan' || sub === 'apply';
  const needsFile = sub === 'import';
  let id = '';
  if (needsId) {
    id = positionals[0] ?? '';
    if (id === '' || positionals.length !== 1) {
      return usageError(io, `recipe ${sub} requires exactly one <id>`);
    }
  } else if (needsFile) {
    if (positionals.length !== 1) {
      return usageError(io, 'recipe import requires exactly one <file>');
    }
  } else if (positionals.length > 0) {
    return usageError(io, `recipe ${sub} takes no positional arguments`);
  }

  let importText: string | undefined;
  if (sub === 'import') {
    try {
      importText = readFileSync(positionals[0] as string, 'utf8');
    } catch (err) {
      io.stderr(`devweft recipe import: cannot read ${sanitize(positionals[0] as string)}: ${sanitize(err instanceof Error ? err.message : String(err))}\n`);
      return EXIT_FAILURE;
    }
  }
  const outPath = values.out as string | undefined;
  if (sub === 'export' && (outPath === undefined || outPath === '')) {
    return usageError(io, 'recipe export requires --out <file>');
  }
  if (sub !== 'export' && outPath !== undefined) {
    return usageError(io, '--out is only valid for recipe export');
  }

  const confirmOverlay = values['confirm-overlay'] === true;
  if (confirmOverlay && sub !== 'apply') {
    return usageError(io, '--confirm-overlay is only valid for recipe apply');
  }

  // Connect (or use the injected seam). With no live controller this is
  // the standard unreachable outcome (exit 4) — never a store fallback.
  let client: RecipeApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft recipe ${sub}: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  if (sub === 'list') {
    const pageArgs = parsePageArgs(values);
    if ('error' in pageArgs) return usageError(io, `recipe list: ${pageArgs.error}`);
    const explicit = pageArgs.limit !== undefined || pageArgs.offset !== undefined;
    const res = explicit
      ? await client.request<RecipeListResponse>('GET', `/v1/recipes?${pageQuery(pageArgs).slice(1)}`)
      : await requestAllPages<RecipeSummary>(client, (offset, limit) => `/v1/recipes?limit=${limit}&offset=${offset}`);
    if (!res.ok) return fail(io, sub, res);
    printSummaries(io, res.value.rows ?? [], options.json);
    if (!options.json) io.stdout(`${showingLine((res.value.rows ?? []).length, res.value.total)}\n`);
    return EXIT_OK;
  }

  if (sub === 'show') {
    const res = await client.request<RecipeGetResponse>('GET', `/v1/recipes/${encodeURIComponent(id)}`);
    if (!res.ok) return fail(io, sub, res);
    printRecipe(io, res.value.recipe, options.json);
    return EXIT_OK;
  }

  if (sub === 'plan') {
    const res = await client.request<RecipePlanResponse>('POST', `/v1/recipes/${encodeURIComponent(id)}/plan`, {});
    if (!res.ok) return fail(io, sub, res);
    printPlan(io, res.value.plan, options.json, 'plan');
    return EXIT_OK;
  }

  if (sub === 'apply') {
    // Plan first, show it, then apply with the returned planId so the
    // applied writes are exactly the planned ones (server-side, the
    // plan is single-use with a 10-minute expiry).
    const planned = await client.request<RecipePlanResponse>('POST', `/v1/recipes/${encodeURIComponent(id)}/plan`, {});
    if (!planned.ok) return fail(io, sub, planned);
    printPlan(io, planned.value.plan, options.json, 'applying');
    const applied = await client.request<RecipeApplyResponse>('POST', `/v1/recipes/${encodeURIComponent(id)}/apply`, {
      planId: planned.value.plan.planId,
      confirmOverlay,
    });
    if (!applied.ok) return fail(io, sub, applied);
    if (!options.json) {
      io.stdout(
        confirmOverlay
          ? 'applied (overlay entries written under your confirmation)\n'
          : 'applied (no overlay entries written; pass --confirm-overlay to write them)\n',
      );
    } else {
      io.stdout(`${jsonLine(applied.value.applied)}\n`);
    }
    return EXIT_OK;
  }

  if (sub === 'import') {
    let recipe: unknown;
    try {
      recipe = JSON.parse(importText as string) as unknown;
    } catch (err) {
      io.stderr(`devweft recipe import: invalid recipe file: ${sanitize(err instanceof Error ? err.message : String(err))}\n`);
      return EXIT_FAILURE;
    }
    const issues = validateRecipe(recipe);
    if (issues.length > 0) {
      io.stderr(`devweft recipe import: invalid recipe: ${issues.map((i) => sanitize(i)).join('; ')}\n`);
      return EXIT_FAILURE;
    }
    const res = await client.request<RecipeImportResponse>('POST', '/v1/recipes/import', { recipe });
    if (!res.ok) return fail(io, sub, res);
    if (options.json) {
      io.stdout(`${jsonLine(res.value.recipe)}\n`);
    } else {
      io.stdout(`imported recipe ${sanitize(res.value.recipe.id)}\n`);
    }
    return EXIT_OK;
  }

  // export: current effective setup — config (user file read, the
  // `devweft config` precedent), roles and overlay rows (API reads).
  // No secret exists in any of them; the export builder additionally
  // allowlists config keys. Overlay rows carry no cost/evidence of
  // their own, so they are exported with `claimedFree: false` and the
  // stored review text where present — never a fabricated zero cost.
  let config: ReturnType<typeof loadConfig>;
  try {
    config = loadConfig({ userFile: join(options.roots.config, 'config.json') });
  } catch (err) {
    io.stderr(`devweft recipe export: cannot read config: ${sanitize(err instanceof Error ? err.message : String(err))}\n`);
    return EXIT_FAILURE;
  }
  const rolesRes = await client.request<RolesResponseView>('GET', '/v1/roles');
  if (!rolesRes.ok) return fail(io, sub, rolesRes);
  const overlayRes = await client.request<OverlayListResponse>('GET', '/v1/overlay');
  if (!overlayRes.ok) return fail(io, sub, overlayRes);

  const effective: Record<string, unknown> = {};
  for (const spec of KEY_SPECS) {
    if (spec.key === 'roles') continue;
    effective[spec.key] = config.get(spec.key);
  }

  const exported = buildExportRecipe({
    config: effective,
    roles: rolesRes.value.roles,
    // Per-provider rows (model null) cannot be recipe entries — a
    // recipe entry names one provider/model — so they are skipped;
    // everything exported keeps unknown cost, never a fabricated zero.
    overlayEntries: (overlayRes.value.rows ?? [])
      .filter((row) => row.model !== null && row.model !== '')
      .map((row) => ({
        provider: row.provider,
        model: row.model as string,
        access: row.access,
        // Store rows hold no cost; unknown cost is never exported as zero.
        cost: undefined,
        limit: undefined,
        toolCall: false,
        trainsOnPrompts: row.trainsOnPrompts,
        reviewedBy: row.verifiedBy ?? 'unknown',
        reviewedAt: row.lastVerified ?? '',
        evidence: row.tosSummary ?? row.tosSource ?? 'stored overlay row (no review text stored)',
      })),
  });

  try {
    writeFileSync(outPath as string, JSON.stringify(exported, null, 2) + '\n', 'utf8');
  } catch (err) {
    io.stderr(`devweft recipe export: cannot write ${sanitize(outPath as string)}: ${sanitize(err instanceof Error ? err.message : String(err))}\n`);
    return EXIT_FAILURE;
  }
  if (options.json) {
    io.stdout(`${jsonLine(exported)}\n`);
  } else {
    io.stdout(`exported current setup to ${sanitize(outPath as string)} (no secrets)\n`);
  }
  return EXIT_OK;
}
