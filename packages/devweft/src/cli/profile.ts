// `devweft profile` CLI (R-Q05): list, show <id>, apply <id>, edit custom.
// Read verbs are read-only through the controller API and work offline.
// apply/edit preview first and require explicit confirmation before any
// store or pack mutation. Distinct from config presets: no config key is set.
import type { DataRoots } from '../platform/index.ts';
import { EXIT_FAILURE, EXIT_OK, EXIT_USAGE, LoopbackClient } from './client.ts';
import type { ClientConfig, ClientOutcome } from './client.ts';
import { sanitize } from './render.ts';
import type { CliIo } from './index.ts';

export interface ProfileCliOptions {
  roots: DataRoots;
  args: string[];
  json: boolean;
  host?: string | undefined;
  port?: number | undefined;
  connect?: ((config: ClientConfig) => Promise<ClientOutcome<LoopbackClient>>) | undefined;
}

interface ProfileJson {
  id: string;
  name: string;
  description: string;
  packIds: string[];
  requiresLearningRuntime: boolean;
  builtIn: boolean;
  edited: boolean;
}

interface PlanPackJson {
  id: string;
  installed: boolean;
  versions: string[];
  measuredBytes: number | null;
  permissions: { network: boolean; shell: boolean; externalWrite: boolean; modelUse: string };
  cost: string;
  sharedWith: string[];
  dependencies: string[];
}

interface PlanJson {
  profileId: string;
  profileName: string;
  toKeep: PlanPackJson[];
  toAdd: PlanPackJson[];
  missing: Array<{ id: string; reason: string }>;
  shared: string[];
  toRemove: Array<{ id: string; version: string; digest: string; measuredBytes: number | null; pinned: boolean; blockers: string[] }>;
  staging: { peakStagingBytes: number; reusedBytes: number };
  freeBytes: number | null;
  blockers: string[];
  requiresLearningRuntime: boolean;
  runtime: { required: boolean; present: boolean; status: string; note: string };
  networkDownloads: number;
  budget: { set: boolean; note: string };
  grants: string[];
  spendWidened: boolean;
  presetsChanged: boolean;
}

const USAGE = [
  'Usage: devweft profile list [--json]',
  '       devweft profile show <id> [--json]',
  '       devweft profile apply <id> [--yes] [--free-bytes <n>] [--policy free-only|standard] [--json]',
  '       devweft profile edit custom --add <packId> | --remove <packId> | --set <a,b> [--yes] [--json]',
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
    io.stderr(`devweft profile ${what}: ${res.message}\n`);
    return { ok: false, code: res.exitCode };
  }
  return { ok: true, value: res.value };
}

function confirm(io: CliIo, question: string): Promise<boolean> {
  return io.prompt(question).then((a) => /^y(es)?$/i.test(a.trim()));
}

function printPlan(io: CliIo, plan: PlanJson): void {
  io.stdout(`profile ${sanitize(plan.profileId)} (${sanitize(plan.profileName)})\n`);
  for (const p of plan.toAdd) {
    io.stdout(`  + add ${sanitize(p.id)}@${sanitize(p.versions.join(','))}  ${fmtBytes(p.measuredBytes)}  modelUse=${sanitize(p.permissions.modelUse)}\n`);
  }
  for (const p of plan.toKeep) {
    io.stdout(`  = keep ${sanitize(p.id)}@${sanitize(p.versions.join(','))}${p.sharedWith.length > 0 ? ` (shared with ${sanitize(p.sharedWith.join(', '))})` : ''}  ${fmtBytes(p.measuredBytes)}\n`);
  }
  for (const m of plan.missing) io.stdout(`  ? missing ${sanitize(m.id)}: ${sanitize(m.reason)}\n`);
  for (const r of plan.toRemove) {
    io.stdout(`  - remove ${sanitize(r.id)}@${sanitize(r.version)}  ${fmtBytes(r.measuredBytes)}${r.blockers.length > 0 ? `  BLOCKED: ${sanitize(r.blockers.join('; '))}` : ''}\n`);
  }
  if (plan.runtime.required) io.stdout(`  runtime: ${sanitize(plan.runtime.status)} — ${sanitize(plan.runtime.note)}\n`);
  io.stdout(`  peak staging ${fmtBytes(plan.staging.peakStagingBytes)}  reused ${fmtBytes(plan.staging.reusedBytes)}  free ${fmtBytes(plan.freeBytes)}  downloads ${plan.networkDownloads}\n`);
  io.stdout(`  ${sanitize(plan.budget.note)}\n`);
  io.stdout('  permissions: profile records no grants; pack capabilities stay ungranted pending the pack prompt path\n');
  for (const b of plan.blockers) io.stdout(`  BLOCKER: ${sanitize(b)}\n`);
}

export async function runProfileCommand(options: ProfileCliOptions, io: CliIo): Promise<number> {
  const sub = options.args[0];
  const rest = options.args.slice(1);
  if (sub === undefined || sub === '--help' || sub === '-h') {
    io.stderr(`${USAGE}\n`);
    return EXIT_USAGE;
  }
  if (!['list', 'show', 'apply', 'edit'].includes(sub)) {
    io.stderr(`devweft profile: unknown subcommand "${sub}"\n${USAGE}\n`);
    return EXIT_USAGE;
  }
  const connect = options.connect ?? ((config: ClientConfig) => LoopbackClient.connect(config));
  const connected = await connect({ roots: options.roots, host: options.host, port: options.port });
  if (!connected.ok) {
    io.stderr(`devweft profile: ${connected.message}\n`);
    return connected.exitCode;
  }
  const client = connected.value;

  if (sub === 'list') {
    const res = await call<{ profiles: ProfileJson[]; appliedProfileId: string }>(client, io, 'list', 'GET', '/v1/packs/profiles');
    if (!res.ok) return res.code;
    if (options.json) {
      io.stdout(`${JSON.stringify(res.value)}\n`);
      return EXIT_OK;
    }
    for (const p of res.value.profiles) {
      io.stdout(`${p.id === res.value.appliedProfileId ? '*' : ' '} ${sanitize(p.id)}  ${sanitize(p.name)}${p.edited ? ' (edited)' : ''}  packs: ${p.packIds.length === 0 ? 'none' : sanitize(p.packIds.join(', '))}${p.requiresLearningRuntime ? '  + learning runtime' : ''}\n`);
    }
    io.stdout('* = applied profile. Profiles are not config presets; applying one sets no config key. No learning content is bundled by default.\n');
    return EXIT_OK;
  }

  if (sub === 'show') {
    const id = rest.find((a) => !a.startsWith('--'));
    if (!id) {
      io.stderr(`devweft profile show: <id> is required\n${USAGE}\n`);
      return EXIT_USAGE;
    }
    const profileRes = await call<{ profile: ProfileJson }>(client, io, 'show', 'GET', `/v1/packs/profiles/${encodeURIComponent(id)}`);
    if (!profileRes.ok) return profileRes.code;
    const planRes = await call<{ plan: PlanJson }>(client, io, 'show', 'POST', '/v1/packs/profiles/plan', { id });
    if (!planRes.ok) return planRes.code;
    if (options.json) {
      io.stdout(`${JSON.stringify({ profile: profileRes.value.profile, plan: planRes.value.plan })}\n`);
      return EXIT_OK;
    }
    io.stdout(`${sanitize(profileRes.value.profile.id)} — ${sanitize(profileRes.value.profile.name)}${profileRes.value.profile.edited ? ' (edited)' : ''}\n  ${sanitize(profileRes.value.profile.description)}\n  packs: ${profileRes.value.profile.packIds.length === 0 ? 'none' : sanitize(profileRes.value.profile.packIds.join(', '))}\n`);
    printPlan(io, planRes.value.plan);
    return EXIT_OK;
  }

  if (sub === 'apply') {
    const id = rest.find((a) => !a.startsWith('--'));
    if (!id) {
      io.stderr(`devweft profile apply: <id> is required\n${USAGE}\n`);
      return EXIT_USAGE;
    }
    const body: Record<string, unknown> = { id };
    const free = flagValue(rest, '--free-bytes');
    if (free !== undefined) {
      const n = Number(free);
      if (!Number.isFinite(n) || n < 0) {
        io.stderr('devweft profile apply: --free-bytes must be a non-negative number\n');
        return EXIT_USAGE;
      }
      body.freeBytes = n;
    }
    const policy = flagValue(rest, '--policy');
    if (policy === 'free-only' || policy === 'standard') body.policy = policy;
    const planned = await call<{ plan: PlanJson }>(client, io, 'apply', 'POST', '/v1/packs/profiles/plan', body);
    if (!planned.ok) return planned.code;
    const plan = planned.value.plan;
    if (options.json && !rest.includes('--yes')) {
      io.stdout(`${JSON.stringify(plan)}\n`);
      return plan.blockers.length > 0 ? EXIT_FAILURE : EXIT_OK;
    }
    if (!options.json) printPlan(io, plan);
    if (plan.blockers.length > 0) return EXIT_FAILURE;
    if (!rest.includes('--yes') && !(await confirm(io, `Apply profile ${id}? [y/N] `))) {
      io.stdout('not applied; nothing changed\n');
      return EXIT_OK;
    }
    const applied = await call<unknown>(client, io, 'apply', 'POST', '/v1/packs/profiles/apply', { ...body, approved: true });
    if (!applied.ok) return applied.code;
    if (options.json) io.stdout(`${JSON.stringify(applied.value)}\n`);
    else io.stdout(`applied profile ${sanitize(id)}\n`);
    return EXIT_OK;
  }

  // edit custom
  const target = rest.find((a) => !a.startsWith('--'));
  if (target !== 'custom') {
    io.stderr(`devweft profile edit: only "custom" can be edited\n${USAGE}\n`);
    return EXIT_USAGE;
  }
  const currentRes = await call<{ profile: ProfileJson }>(client, io, 'edit', 'GET', '/v1/packs/profiles/custom');
  if (!currentRes.ok) return currentRes.code;
  let ids = [...currentRes.value.profile.packIds];
  const add = flagValue(rest, '--add');
  const remove = flagValue(rest, '--remove');
  const set = flagValue(rest, '--set');
  if (add !== undefined) {
    if (!ids.includes(add)) ids.push(add);
  } else if (remove !== undefined) {
    ids = ids.filter((x) => x !== remove);
  } else if (set !== undefined) {
    ids = set.split(',').map((s) => s.trim()).filter((s) => s !== '');
  } else {
    io.stderr(`devweft profile edit custom: one of --add, --remove or --set is required\n${USAGE}\n`);
    return EXIT_USAGE;
  }
  const preview = await call<{ draft: { packIds: string[] }; plan: PlanJson }>(client, io, 'edit', 'POST', '/v1/packs/profiles/preview', { packIds: ids });
  if (!preview.ok) return preview.code;
  if (options.json && !rest.includes('--yes')) {
    io.stdout(`${JSON.stringify(preview.value)}\n`);
    return EXIT_OK;
  }
  if (!options.json) {
    io.stdout(`custom draft: ${ids.length === 0 ? 'none' : sanitize(ids.join(', '))}\n`);
    printPlan(io, preview.value.plan);
  }
  if (!rest.includes('--yes') && !(await confirm(io, 'Save Custom profile? [y/N] '))) {
    io.stdout('not saved; custom profile unchanged\n');
    return EXIT_OK;
  }
  const saved = await call<{ profile: ProfileJson }>(client, io, 'edit', 'POST', '/v1/packs/profiles/edit', { id: 'custom', draft: { packIds: ids } });
  if (!saved.ok) return saved.code;
  if (options.json) io.stdout(`${JSON.stringify(saved.value)}\n`);
  else io.stdout('custom profile saved (no pack installed or removed by the edit)\n');
  return EXIT_OK;
}
