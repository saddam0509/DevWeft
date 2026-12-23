// `devweft pack` CLI (R-Q02): list/storage (read-only through the loopback
// controller), install --from <folder>, remove, clean (dry-run default,
// --apply deletes), enable/disable. The CLI never opens the store or the
// filesystem: every verb goes through the controller API.
import type { DataRoots } from '../platform/index.ts';
import { EXIT_FAILURE, EXIT_OK, EXIT_USAGE, LoopbackClient } from './client.ts';
import type { ClientConfig, ClientOutcome } from './client.ts';
import { sanitize } from './render.ts';
import type { CliIo } from './index.ts';

export interface PackCliOptions {
  roots: DataRoots;
  args: string[];
  json: boolean;
  host?: string | undefined;
  port?: number | undefined;
  connect?: ((config: ClientConfig) => Promise<ClientOutcome<LoopbackClient>>) | undefined;
}

interface PackViewJson {
  id: string;
  version: string;
  digest: string;
  state: string;
  visibleState: string;
  measuredBytes: number;
  tier: string;
  referenceCount: number;
  pinned: boolean;
  capabilityPrompts?: Array<{ packId: string; version: string; digest: string; capability: string; effect: string; via: string }>;
}

interface PacksListJson {
  packs: PackViewJson[];
  totals: { packs: number; installedBytes: number; stagingBytes: number | null; cacheBytes: number | null };
}

interface InstallPlanJson {
  manifest?: { id: string; version: string; name?: string };
  digest: string;
  measuredBytes: number;
  reusedBytes: number;
  netNewBytes: number;
  peakStagingBytes: number;
  freeBytes: number | null;
  alreadyInstalled: boolean;
  unmeasured?: Array<{ label: string; size: string }>;
}

interface RemovePlanJson {
  id: string;
  version: string;
  digest: string;
  measuredBytes: number | null;
  blockers: string[];
  ok: boolean;
}

interface CleanPlanJson {
  candidates: Array<{ kind: string; id?: string; path: string; measuredBytes: number | null }>;
  reclaimableBytes: number;
  unknownSizes: number;
}

const USAGE = [
  'Usage: devweft pack list [--json]',
  '       devweft pack storage [--json]',
  '       devweft pack install --from <folder> [--yes] [--json]',
  '       devweft pack remove <id> [--yes] [--json]',
  '       devweft pack clean [--dry-run] [--apply] [--yes] [--json]',
  '       devweft pack enable <id> | disable <id> [--json]',
].join('\n');

function fmtBytes(n: number | null): string {
  if (n === null) return 'unknown';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KiB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MiB`;
}

function flagValue(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const v = args[i + 1];
  return v !== undefined && !v.startsWith('--') ? v : undefined;
}

async function connectPacks(options: PackCliOptions): Promise<ClientOutcome<LoopbackClient>> {
  const connect = options.connect ?? ((config: ClientConfig) => LoopbackClient.connect(config));
  return connect({ roots: options.roots, host: options.host, port: options.port });
}

function confirm(io: CliIo, question: string): Promise<boolean> {
  return io.prompt(question).then((answer) => /^y(es)?$/i.test(answer.trim()));
}

/** Request and narrow: returns the value or an exit code after printing the error. */
async function call<T>(
  client: LoopbackClient,
  io: CliIo,
  what: string,
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
): Promise<{ ok: true; value: T } | { ok: false; code: number }> {
  const res = await client.request<T>(method, path, body);
  if (!res.ok) {
    io.stderr(`devweft pack ${what}: ${res.message}\n`);
    return { ok: false, code: res.exitCode };
  }
  return { ok: true, value: res.value };
}

export async function runPackCommand(options: PackCliOptions, io: CliIo): Promise<number> {
  const sub = options.args[0];
  const rest = options.args.slice(1);
  if (sub === undefined || sub === '--help' || sub === '-h') {
    io.stderr(`${USAGE}\n`);
    return EXIT_USAGE;
  }
  if (!['list', 'storage', 'install', 'remove', 'clean', 'enable', 'disable'].includes(sub)) {
    io.stderr(`devweft pack: unknown subcommand "${sub}"\n${USAGE}\n`);
    return EXIT_USAGE;
  }
  const connected = await connectPacks(options);
  if (!connected.ok) {
    io.stderr(`devweft pack: ${connected.message}\n`);
    return connected.exitCode;
  }
  const client = connected.value;
  const yes = rest.includes('--yes');

  if (sub === 'list' || sub === 'storage') {
    const listed = await call<PacksListJson>(client, io, sub, 'GET', '/v1/packs');
    if (!listed.ok) return listed.code;
    const body = listed.value;
    if (options.json) {
      io.stdout(`${JSON.stringify(sub === 'storage' ? body.totals : body)}\n`);
      return EXIT_OK;
    }
    if (sub === 'list') {
      if (body.packs.length === 0) {
        io.stdout('No packs are installed. Learning path packs ship with DevWeft (install them under Learn); import others with `devweft pack install --from <folder>`.\n');
      }
      for (const p of body.packs) {
        io.stdout(`${sanitize(p.id)}@${sanitize(p.version)}  ${sanitize(p.visibleState)}  ${fmtBytes(p.measuredBytes)}  digest ${sanitize(p.digest.slice(0, 12))}  tier ${sanitize(p.tier)}  refs ${p.referenceCount}${p.pinned ? ' (pinned)' : ''}\n`);
      }
    }
    const t = body.totals;
    io.stdout(`packs: ${t.packs}  installed: ${fmtBytes(t.installedBytes)}  staging: ${fmtBytes(t.stagingBytes)}  cache: ${fmtBytes(t.cacheBytes)}\n`);
    return EXIT_OK;
  }

  if (sub === 'install') {
    const from = flagValue(rest, '--from');
    if (!from) {
      io.stderr(`devweft pack install: --from <folder> is required\n${USAGE}\n`);
      return EXIT_USAGE;
    }
    const planned = await call<{ plan: InstallPlanJson }>(client, io, 'install', 'POST', '/v1/packs/install', { sourceDir: from, apply: false });
    if (!planned.ok) return planned.code;
    const plan = planned.value.plan;
    if (options.json && yes) {
      const done = await call<unknown>(client, io, 'install', 'POST', '/v1/packs/install', { sourceDir: from, apply: true });
      if (!done.ok) return done.code;
      io.stdout(`${JSON.stringify(done.value)}\n`);
      return EXIT_OK;
    }
    if (options.json) {
      io.stdout(`${JSON.stringify(plan)}\n`);
      return EXIT_OK;
    }
    io.stdout(`plan: ${sanitize(plan.manifest?.id ?? '')}@${sanitize(plan.manifest?.version ?? '')}  digest ${plan.digest.slice(0, 12)}\n`);
    io.stdout(`  measured ${fmtBytes(plan.measuredBytes)}  reused ${fmtBytes(plan.reusedBytes)}  new ${fmtBytes(plan.netNewBytes)}  peak staging ${fmtBytes(plan.peakStagingBytes)}  free ${fmtBytes(plan.freeBytes)}\n`);
    for (const u of plan.unmeasured ?? []) io.stdout(`  ${sanitize(u.label)}: ${u.size}\n`);
    if (plan.alreadyInstalled) {
      io.stdout('already installed; nothing to copy\n');
      return EXIT_OK;
    }
    if (!yes && !(await confirm(io, 'Install this pack? [y/N] '))) {
      io.stdout('not installed\n');
      return EXIT_OK;
    }
    const done = await call<{ result: { directory: string; netNewBytes: number } }>(client, io, 'install', 'POST', '/v1/packs/install', { sourceDir: from, apply: true });
    if (!done.ok) return done.code;
    io.stdout(`installed: ${sanitize(done.value.result.directory)} (new ${fmtBytes(done.value.result.netNewBytes)})\n`);
    return EXIT_OK;
  }

  if (sub === 'remove') {
    const id = rest.find((a) => !a.startsWith('--'));
    if (!id) {
      io.stderr(`devweft pack remove: <id> is required\n${USAGE}\n`);
      return EXIT_USAGE;
    }
    const planned = await call<{ plan: RemovePlanJson }>(client, io, 'remove', 'POST', '/v1/packs/remove', { id, apply: false });
    if (!planned.ok) return planned.code;
    const plan = planned.value.plan;
    if (options.json && !yes) {
      io.stdout(`${JSON.stringify(plan)}\n`);
      return plan.ok ? EXIT_OK : EXIT_FAILURE;
    }
    if (!plan.ok) {
      for (const b of plan.blockers) io.stderr(`devweft pack remove: blocked: ${sanitize(b)}\n`);
      return EXIT_FAILURE;
    }
    if (!options.json) io.stdout(`remove ${sanitize(plan.id)}@${sanitize(plan.version)}: deletes ${fmtBytes(plan.measuredBytes)} (pack copy only)\n`);
    if (!yes && !(await confirm(io, 'Remove this pack copy? [y/N] '))) {
      io.stdout('not removed\n');
      return EXIT_OK;
    }
    const done = await call<unknown>(client, io, 'remove', 'POST', '/v1/packs/remove', { id, apply: true });
    if (!done.ok) return done.code;
    if (options.json) io.stdout(`${JSON.stringify(done.value)}\n`);
    else io.stdout(`removed ${sanitize(plan.id)}@${sanitize(plan.version)}\n`);
    return EXIT_OK;
  }

  if (sub === 'clean') {
    const applyFlag = rest.includes('--apply');
    if (rest.includes('--dry-run') && applyFlag) {
      io.stderr('devweft pack clean: --dry-run and --apply cannot be combined\n');
      return EXIT_USAGE;
    }
    const planned = await call<{ plan: CleanPlanJson }>(client, io, 'clean', 'POST', '/v1/packs/clean', { apply: false });
    if (!planned.ok) return planned.code;
    const plan = planned.value.plan;
    if (options.json && !applyFlag) {
      io.stdout(`${JSON.stringify(plan)}\n`);
      return EXIT_OK;
    }
    if (!options.json) {
      for (const c of plan.candidates) {
        io.stdout(`  ${sanitize(c.kind)}${c.id ? ` ${sanitize(c.id)}` : ''}  ${fmtBytes(c.measuredBytes)}  ${sanitize(c.path)}\n`);
      }
      io.stdout(`reclaimable: ${fmtBytes(plan.reclaimableBytes)}${plan.unknownSizes > 0 ? ` (${plan.unknownSizes} unknown)` : ''}\n`);
    }
    if (!applyFlag) {
      if (options.json) io.stdout(`${JSON.stringify(plan)}\n`);
      else io.stdout('dry run: nothing deleted (pass --apply to delete)\n');
      return EXIT_OK;
    }
    if (!yes && !(await confirm(io, `Delete ${plan.candidates.length} candidate(s) (${fmtBytes(plan.reclaimableBytes)})? [y/N] `))) {
      io.stdout('nothing deleted\n');
      return EXIT_OK;
    }
    const done = await call<{ result: { reclaimedBytes: number; deleted: unknown[] } }>(client, io, 'clean', 'POST', '/v1/packs/clean', { apply: true });
    if (!done.ok) return done.code;
    if (options.json) io.stdout(`${JSON.stringify(done.value)}\n`);
    else io.stdout(`cleaned: ${done.value.result.deleted.length} item(s), reclaimed ${fmtBytes(done.value.result.reclaimedBytes)}\n`);
    return EXIT_OK;
  }

  // enable | disable
  const id = rest.find((a) => !a.startsWith('--'));
  if (!id) {
    io.stderr(`devweft pack ${sub}: <id> is required\n${USAGE}\n`);
    return EXIT_USAGE;
  }
  if (sub === 'enable') {
    // R-Q03: each declared capability is prompted separately with its plain
    // effect; unanswered/non-interactive prompts default to denied.
    const listed = await call<PacksListJson>(client, io, 'enable', 'GET', '/v1/packs');
    if (!listed.ok) return listed.code;
    const view = listed.value.packs.find((p) => p.id === id);
    const prompts = view?.capabilityPrompts ?? [];
    for (const prompt of prompts) {
      const question = `Grant ${sanitize(prompt.capability)} for ${sanitize(prompt.packId)}@${sanitize(prompt.version)} (${sanitize(prompt.via)}): ${prompt.effect}? [y/N] `;
      const granted = await confirm(io, question);
      const recorded = await call<unknown>(client, io, 'grant', 'POST', '/v1/packs/grant', {
        id: prompt.packId,
        version: prompt.version,
        digest: prompt.digest,
        capability: prompt.capability,
        decision: granted ? 'granted' : 'denied',
        decidedVia: granted ? 'cli-prompt' : 'cli-prompt-declined-or-default',
      });
      if (!recorded.ok) return recorded.code;
    }
  }
  const res = await call<unknown>(client, io, sub, 'POST', '/v1/packs/state', { id, action: sub });
  if (!res.ok) return res.code;
  if (options.json) io.stdout(`${JSON.stringify(res.value)}\n`);
  else io.stdout(`pack ${sanitize(id)} ${sub === 'enable' ? 'enabled' : 'disabled'}\n`);
  return EXIT_OK;
}
