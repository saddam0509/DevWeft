// `devweft remote-access pair|status|revoke` (M7-03, ADR-027; DW-019):
// a loopback client only (ADR-017 single writer). The running controller
// (`devweft serve`) owns the store and the admission gate; this command
// goes through `LoopbackClient` — the store is never opened here, so with
// no controller running it fails with the standard unreachable outcome.
// Pairing issuance is local-scope server-side (the bearer token admits);
// the printed code is the one secret deliberately shown to the user, and
// it is never stored by this command. Revocation targets sessions by their
// stored hash (as shown by `status`), never a plaintext id.
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_USAGE } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the remote-access command needs (test seam). */
export interface RemoteAccessApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

/** One active remote session as reported by `GET /v1/remote/access` (hashes only). */
export interface RemoteSessionView {
  idHash: string;
  createdAt: number;
  expiresAt: number;
}

/** The remote-access status body (M7-03). */
export interface RemoteAccessBody {
  enabled: boolean;
  allowedHosts: string[];
  sessions: RemoteSessionView[];
}

export interface RemoteAccessCommandOptions {
  roots: DataRoots;
  /** Full `remote-access …` argv after the command word. */
  args: string[];
  json: boolean;
  /** Endpoint override; the CLI defaults to livedata.json discovery. */
  host?: string;
  port?: number;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: RemoteAccessApiClient;
}

const REMOTE_ACCESS_USAGE =
  'Usage: devweft remote-access pair|status|revoke [--json]\n' +
  '  pair                 issue a single-use pairing code (5 min)\n' +
  '  status               show remote mode, allowed hosts and active sessions\n' +
  '  revoke <idHash>|--all   revoke one remote session, or every session\n';

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

function printStatus(io: CliIo, body: RemoteAccessBody, json: boolean): void {
  if (json) {
    io.stdout(`${jsonLine(body)}\n`);
    return;
  }
  io.stdout(`remote mode: ${body.enabled ? 'on' : 'off'}\n`);
  if (body.enabled) {
    io.stdout(`allowed hosts: ${body.allowedHosts.map((h) => sanitize(h)).join(', ') || '(none)'}\n`);
  }
  if (body.sessions.length === 0) {
    io.stdout('sessions: (none)\n');
    return;
  }
  io.stdout('sessions:\n');
  for (const s of body.sessions) {
    io.stdout(`  ${sanitize(s.idHash)}  created ${iso(s.createdAt)}  expires ${iso(s.expiresAt)}\n`);
  }
}

export async function runRemoteAccessCommand(options: RemoteAccessCommandOptions, io: CliIo): Promise<number> {
  let parsed: ReturnType<typeof parseArgs>;
  try {
    parsed = parseArgs({
      args: options.args,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        all: { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
  } catch (err) {
    io.stderr(`devweft remote-access: ${err instanceof Error ? err.message : String(err)}\n\n${REMOTE_ACCESS_USAGE}`);
    return EXIT_USAGE;
  }
  if (parsed.values.help === true || parsed.values.h === true) {
    io.stdout(REMOTE_ACCESS_USAGE);
    return EXIT_OK;
  }
  const sub = parsed.positionals[0] ?? '';
  if (sub !== 'pair' && sub !== 'status' && sub !== 'revoke') {
    io.stderr(`devweft remote-access: unknown subcommand "${sanitize(sub)}"\n\n${REMOTE_ACCESS_USAGE}`);
    return EXIT_USAGE;
  }
  if (parsed.positionals.length > (sub === 'revoke' ? 2 : 1)) {
    io.stderr(`devweft remote-access: unexpected argument "${sanitize(parsed.positionals[parsed.positionals.length - 1] as string)}"\n\n${REMOTE_ACCESS_USAGE}`);
    return EXIT_USAGE;
  }
  let revokeTarget: string | null = null;
  let revokeAll = false;
  if (sub === 'revoke') {
    revokeAll = parsed.values.all === true;
    const target = parsed.positionals[1];
    if (revokeAll && target !== undefined) {
      io.stderr(`devweft remote-access: revoke takes either <idHash> or --all, not both\n\n${REMOTE_ACCESS_USAGE}`);
      return EXIT_USAGE;
    }
    if (!revokeAll && (target === undefined || target === '')) {
      io.stderr(`devweft remote-access: revoke requires <idHash> or --all\n\n${REMOTE_ACCESS_USAGE}`);
      return EXIT_USAGE;
    }
    revokeTarget = revokeAll ? null : (target as string);
  }

  // Connect (or use the injected seam). With no live controller this is the
  // standard unreachable outcome (exit 4) — never a store fallback.
  let client: RemoteAccessApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({
      roots: options.roots,
      ...(options.host !== undefined ? { host: options.host } : {}),
      ...(options.port !== undefined ? { port: options.port } : {}),
    });
    if (!connected.ok) {
      io.stderr(`devweft remote-access: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  if (sub === 'pair') {
    const res = await client.request<{ code: string; expiresAt: number }>('POST', '/v1/remote/pairing', {});
    if (!res.ok) {
      io.stderr(`devweft remote-access: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    if (options.json) {
      io.stdout(`${jsonLine(res.value)}\n`);
    } else {
      // The code is shown raw on purpose: it is meant for the user to type
      // into the remote device within 5 minutes. It matches
      // [A-Za-z0-9_-]+ by construction (server-minted).
      io.stdout(`pairing code: ${res.value.code}\n`);
      io.stdout(`enter it on the remote device by ${iso(res.value.expiresAt)} (5 minutes; single-use)\n`);
    }
    return EXIT_OK;
  }

  if (sub === 'status') {
    const res = await client.request<RemoteAccessBody>('GET', '/v1/remote/access');
    if (!res.ok) {
      io.stderr(`devweft remote-access: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    printStatus(io, {
      enabled: res.value.enabled === true,
      allowedHosts: Array.isArray(res.value.allowedHosts) ? res.value.allowedHosts : [],
      sessions: Array.isArray(res.value.sessions) ? res.value.sessions : [],
    }, options.json);
    return EXIT_OK;
  }

  // revoke
  const body = revokeAll ? { all: true } : { idHash: revokeTarget as string };
  const res = await client.request<{ revoked: number }>('POST', '/v1/remote/revoke', body);
  if (!res.ok) {
    io.stderr(`devweft remote-access: ${sanitize(res.message)}\n`);
    return res.exitCode;
  }
  if (options.json) {
    io.stdout(`${jsonLine(res.value)}\n`);
  } else if (revokeAll) {
    io.stdout(`revoked ${res.value.revoked} remote session(s)\n`);
  } else {
    io.stdout(res.value.revoked > 0
      ? `revoked remote session ${sanitize(revokeTarget as string)}\n`
      : `no remote session ${sanitize(revokeTarget as string)} (already revoked or expired)\n`);
  }
  return EXIT_OK;
}
