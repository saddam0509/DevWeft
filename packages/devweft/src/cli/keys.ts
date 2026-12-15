// `devweft key add|list|verify|rotate|remove|export|import` (M9-02,
// ADR-041 decision 2; ADR-017/020; DW-006): a loopback client only — the
// CLI never opens the store (single writer is the running controller).
// The secret comes from a hidden prompt or stdin, never argv, and is sent
// only in the POST body; it is never printed, logged or echoed.
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import type { VaultKey } from '../vault/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_FAILURE, EXIT_OK, EXIT_USAGE, pageQuery, parsePageArgs, requestAllPages, showingLine } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the key command needs (test seam). */
export interface KeyApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

export interface KeyCommandOptions {
  roots: DataRoots;
  /** Full `key …` argv after the command word (subcommand first). */
  args: string[];
  json: boolean;
  /** Endpoint override for tests; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: KeyApiClient | undefined;
  /** Read all remaining stdin as the secret (piped-input fallback). */
  readStdinSecret?: (() => Promise<string>) | undefined;
}

const KEY_USAGE =
  'Usage: devweft key add|list|verify|rotate|remove|export|import [options]\n' +
  '  add      <provider> --label <l> [--account <a>] [--expires <date>]\n' +
  '           (the secret is read from a hidden prompt or stdin, never argv)\n' +
  '  list                       [--limit <1-100>] [--offset <n>]\n' +
  '  verify   <id>\n' +
  '  rotate   <id>   (the new secret is read from a hidden prompt or stdin)\n' +
  '  remove   <id>\n' +
  '  export   --out <file> [--passphrase-env <VAR>]\n' +
  '  import   <file> [--passphrase-env <VAR>]\n';

const SUBCOMMANDS = new Set(['add', 'list', 'verify', 'rotate', 'remove', 'export', 'import']);

/** Parse an ISO date or epoch-ms into epoch ms; throws on anything else. */
function parseWhen(raw: string, flag: string): number {
  if (/^\d+$/.test(raw)) {
    const n = Number(raw);
    if (Number.isSafeInteger(n)) return n;
  }
  const parsed = Date.parse(raw);
  if (!Number.isNaN(parsed)) return parsed;
  throw new Error(`${flag} must be an ISO date or epoch-ms, got "${raw}"`);
}

function printKey(io: CliIo, key: VaultKey, json: boolean): void {
  if (json) {
    io.stdout(`${jsonLine(key)}\n`);
    return;
  }
  io.stdout(
    `${sanitize(key.id)}  ${sanitize(key.provider)}  ${sanitize(key.label)}  ` +
      `${sanitize(key.fingerprint)}  account: ${key.account === null ? '-' : sanitize(key.account)}\n`,
  );
}

function fail(io: CliIo, sub: string, outcome: Extract<ClientOutcome<unknown>, { ok: false }>): number {
  io.stderr(`devweft key ${sub}: ${sanitize(outcome.message)}\n`);
  return outcome.exitCode;
}

/** Read a secret from the hidden prompt, or piped stdin when there is none. */
async function readSecret(
  io: CliIo,
  options: KeyCommandOptions,
  question: string,
): Promise<string | null> {
  if (io.promptSecret) return io.promptSecret(question);
  if (options.readStdinSecret) return options.readStdinSecret();
  if (io.isTTY === true) return null;
  // Non-TTY without a hidden prompt: the secret is on stdin (piped) —
  // `io.prompt` reads one line; use it as the stdin fallback.
  return io.prompt(question);
}

/** Read the export/import passphrase from the named env var or a prompt. */
async function readPassphrase(
  io: CliIo,
  envVar: string | undefined,
  question: string,
): Promise<string> {
  if (envVar !== undefined && envVar !== '') {
    const value = io.env[envVar];
    if (value !== undefined && value !== '') return value;
  }
  if (io.promptSecret) return io.promptSecret(question);
  return io.prompt(question);
}

export async function runKeyCommand(options: KeyCommandOptions, io: CliIo): Promise<number> {
  const sub = options.args[0] ?? '';
  const rest = options.args.slice(1);
  if (!SUBCOMMANDS.has(sub)) {
    io.stderr(KEY_USAGE);
    return EXIT_USAGE;
  }

  let values: Record<string, string | boolean>;
  let positionals: string[];
  try {
    const parsed = parseArgs({
      args: rest,
      allowPositionals: true,
      options: {
        label: { type: 'string' },
        limit: { type: 'string' },
        offset: { type: 'string' },
        account: { type: 'string' },
        expires: { type: 'string' },
        out: { type: 'string' },
        'passphrase-env': { type: 'string' },
        json: { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
    values = parsed.values as Record<string, string | boolean>;
    positionals = parsed.positionals;
  } catch (err) {
    io.stderr(`devweft key ${sub}: ${err instanceof Error ? err.message : String(err)}\n\n${KEY_USAGE}`);
    return EXIT_USAGE;
  }

  const label = values.label as string | undefined;
  const account = values.account as string | undefined;
  const expiresRaw = values.expires as string | undefined;
  const outFile = values.out as string | undefined;
  const passphraseEnv = values['passphrase-env'] as string | undefined;
  const json = options.json || values.json === true;

  const usage = (msg: string): number => {
    io.stderr(`devweft key ${sub}: ${msg}\n\n${KEY_USAGE}`);
    return EXIT_USAGE;
  };

  if (sub === 'add') {
    if (positionals.length !== 1) return usage('add needs exactly one <provider> argument');
    if (!label) return usage('--label <l> is required');
  }
  if ((sub === 'verify' || sub === 'rotate' || sub === 'remove') && positionals.length !== 1) {
    return usage(`${sub} needs exactly one <id> argument`);
  }
  if (sub === 'export' && !outFile) return usage('--out <file> is required');
  if (sub === 'import' && positionals.length !== 1) return usage('import needs exactly one <file> argument');
  if (sub === 'list' && positionals.length > 0) return usage('list takes no arguments');

  let expiresAt: number | undefined;
  if (expiresRaw !== undefined) {
    try {
      expiresAt = parseWhen(expiresRaw, '--expires');
    } catch (err) {
      return usage(err instanceof Error ? err.message : String(err));
    }
  }

  // Connect first (or use the injected seam): with no live controller this
  // is the standard unreachable outcome (exit 4) — never a store fallback,
  // and the secret is never asked for when no controller is listening.
  let client: KeyApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft key ${sub}: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  switch (sub) {
    case 'add': {
      const secret = await readSecret(io, options, 'Secret: ');
      if (secret === null || secret.trim() === '') {
        io.stderr(`devweft key add: no secret was provided (hidden prompt or stdin only — never argv)\n\n${KEY_USAGE}`);
        return EXIT_USAGE;
      }
      const body: Record<string, unknown> = {
        provider: positionals[0],
        label,
        secret: secret.trimEnd(),
        ...(account !== undefined ? { account } : {}),
        ...(expiresAt !== undefined ? { expiresAt: new Date(expiresAt).toISOString() } : {}),
      };
      const res = await client.request<{ key: VaultKey }>('POST', '/v1/vault/keys', body);
      if (!res.ok) return fail(io, sub, res);
      printKey(io, res.value.key, json);
      return EXIT_OK;
    }
    case 'list': {
      const pageArgs = parsePageArgs(values);
      if ('error' in pageArgs) return usage(pageArgs.error);
      const explicit = pageArgs.limit !== undefined || pageArgs.offset !== undefined;
      if (explicit) {
        const res = await client.request<{ rows: VaultKey[]; total: number }>(
          'GET',
          `/v1/vault/keys?${pageQuery(pageArgs).slice(1)}`,
        );
        if (!res.ok) return fail(io, sub, res);
        const keys = res.value.rows ?? [];
        for (const key of keys) printKey(io, key, json);
        if (!json) {
          if (keys.length === 0) io.stdout('(no vault keys on this page)\n');
          io.stdout(`${showingLine(keys.length, res.value.total)}\n`);
        }
        return EXIT_OK;
      }
      // Full list: page through until `total` (bounded) — never a silent
      // first page of 25 (opus review fix 2).
      const res = await requestAllPages<VaultKey>(client, (offset, limit) => `/v1/vault/keys?limit=${limit}&offset=${offset}`);
      if (!res.ok) return fail(io, sub, res);
      for (const key of res.value.rows) printKey(io, key, json);
      if (!json) {
        if (res.value.rows.length === 0) io.stdout('(no vault keys)\n');
        io.stdout(`${showingLine(res.value.rows.length, res.value.total)}\n`);
      }
      return EXIT_OK;
    }
    case 'verify': {
      const id = positionals[0] as string;
      const res = await client.request<{ key: VaultKey; result?: { ok: boolean | null; detail: string } }>(
        'POST',
        `/v1/vault/keys/${encodeURIComponent(id)}/commands`,
        { command: 'verify' },
      );
      if (!res.ok) return fail(io, sub, res);
      printKey(io, res.value.key, json);
      const result = res.value.result;
      if (result !== undefined) {
        io.stdout(`  verify: ${result.ok === null ? 'unknown' : result.ok ? 'ok' : 'failed'} — ${sanitize(result.detail)}\n`);
      }
      return EXIT_OK;
    }
    case 'rotate': {
      const id = positionals[0] as string;
      const secret = await readSecret(io, options, 'New secret: ');
      if (secret === null || secret.trim() === '') {
        io.stderr(`devweft key rotate: no secret was provided (hidden prompt or stdin only — never argv)\n\n${KEY_USAGE}`);
        return EXIT_USAGE;
      }
      const res = await client.request<{ key: VaultKey }>(
        'POST',
        `/v1/vault/keys/${encodeURIComponent(id)}/commands`,
        { command: 'rotate', secret: secret.trimEnd() },
      );
      if (!res.ok) return fail(io, sub, res);
      printKey(io, res.value.key, json);
      return EXIT_OK;
    }
    case 'remove': {
      const id = positionals[0] as string;
      const res = await client.request<{ removed: boolean }>('DELETE', `/v1/vault/keys/${encodeURIComponent(id)}`);
      if (!res.ok) return fail(io, sub, res);
      io.stdout(`removed ${sanitize(id)}\n`);
      return EXIT_OK;
    }
    case 'export': {
      const passphrase = await readPassphrase(io, passphraseEnv, 'Export passphrase: ');
      if (passphrase.trim() === '') {
        io.stderr(`devweft key export: a passphrase is required\n\n${KEY_USAGE}`);
        return EXIT_USAGE;
      }
      const res = await client.request<{ file: string }>('POST', '/v1/vault/export', { passphrase });
      if (!res.ok) return fail(io, sub, res);
      writeFileSync(outFile as string, res.value.file, { mode: 0o600 });
      io.stdout(`exported encrypted vault bundle to ${sanitize(outFile as string)}\n`);
      return EXIT_OK;
    }
    case 'import': {
      const { readFileSync } = await import('node:fs');
      let bundle: string;
      try {
        bundle = readFileSync(positionals[0] as string, 'utf8').trim();
      } catch {
        io.stderr(`devweft key import: cannot read bundle file "${sanitize(positionals[0] as string)}"\n`);
        return EXIT_FAILURE;
      }
      const passphrase = await readPassphrase(io, passphraseEnv, 'Import passphrase: ');
      if (passphrase.trim() === '') {
        io.stderr(`devweft key import: a passphrase is required\n\n${KEY_USAGE}`);
        return EXIT_USAGE;
      }
      const res = await client.request<{ imported: number; skipped: number }>('POST', '/v1/vault/import', {
        file: bundle,
        passphrase,
      });
      if (!res.ok) return fail(io, sub, res);
      io.stdout(`imported ${res.value.imported} key(s), skipped ${res.value.skipped}\n`);
      return EXIT_OK;
    }
    default:
      return EXIT_USAGE;
  }
}
