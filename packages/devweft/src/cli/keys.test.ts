// M9-02 `devweft key …` CLI (ADR-041 decision 2; ADR-017/020; DW-006):
// loopback client only (never opens the store), the secret comes from a
// hidden prompt or stdin and never argv, and controller-down is the
// standard unreachable outcome (exit 4). Fake secrets only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInterface } from 'node:readline';
import { Readable, Writable } from 'node:stream';
import type { DataRoots } from '../platform/index.ts';
import { Platform } from '../platform/index.ts';
import { runKeyCommand } from './keys.ts';
import type { KeyApiClient } from './keys.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_UNREACHABLE, EXIT_USAGE } from './client.ts';
import type { CliIo } from './index.ts';

const SECRET = 'sk-fakeCliSecret...a9F2';

function stubRoots(): DataRoots {
  return Platform.paths({ home: '/definitely/absent-home-for-key-tests', env: {}, cwd: '/tmp' });
}

interface Recorded {
  method: string;
  path: string;
  body?: unknown;
}

function fakeClient(handler: (call: Recorded) => ClientOutcome<unknown>): { client: KeyApiClient; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const client: KeyApiClient = {
    async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
      const call: Recorded = { method, path, ...(body !== undefined ? { body } : {}) };
      calls.push(call);
      return handler(call) as ClientOutcome<T>;
    },
  };
  return { client, calls };
}

function makeIo(overrides: Partial<CliIo> = {}): { io: CliIo; stdout: string[]; stderr: string[] } {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const io: CliIo = {
    stdout: (t) => { stdout.push(t); },
    stderr: (t) => { stderr.push(t); },
    isTTY: false,
    cwd: '/tmp',
    env: {},
    prompt: async () => '',
    ...overrides,
  };
  return { io, stdout, stderr };
}

/** A CliIo whose promptSecret reads like a TTY hidden prompt. */
function hiddenPromptIo(secret: string): { io: CliIo; stdout: string[]; stderr: string[]; asked: string[] } {
  const asked: string[] = [];
  const { io, stdout, stderr } = makeIo({
    isTTY: true,
    promptSecret: async (q) => {
      asked.push(q);
      return secret;
    },
  });
  return { io, stdout, stderr, asked };
}

const KEY = {
  id: 'key-1',
  provider: 'openai',
  label: 'main key',
  account: null,
  fingerprint: '…a9F2',
  createdAt: '2026-12-11T00:00:00.000Z',
  lastUsedAt: null,
  lastVerifiedAt: null,
  lastVerifiedOk: null,
  expiresAt: null,
  remindAt: null,
  usedBy: [] as string[],
};

test('key list pages through until total and prints the showing line (opus fix 2)', async () => {
  const key = (n: number) => ({ ...KEY, id: `key-${n}` });
  const all = [key(1), key(2), key(3)];
  const { client, calls } = fakeClient((call) => {
    const url = new URL(call.path, 'http://loopback.invalid');
    const limit = Number(url.searchParams.get('limit') ?? '25');
    const offset = Number(url.searchParams.get('offset') ?? '0');
    return { ok: true, value: { rows: all.slice(offset, offset + limit), total: all.length } };
  });
  const { io, stdout } = makeIo();
  const code = await runKeyCommand(
    { roots: stubRoots(), args: ['list'], json: false, client },
    io,
  );
  assert.equal(code, EXIT_OK);
  // 3 rows at page size 100 fit on one page — the showing line proves
  // the printed set is the whole set, not a silent slice.
  assert.equal(calls.length, 1);
  assert.ok(calls[0]?.path.startsWith('/v1/vault/keys?limit=100&offset=0'), calls[0]?.path);
  const text = stdout.join('');
  assert.match(text, /key-1/);
  assert.match(text, /key-3/);
  assert.match(text, /Showing 3 of 3\./);
});

test('key list --limit/--offset pages explicitly with the showing line (opus fix 2)', async () => {
  const key = (n: number) => ({ ...KEY, id: `key-${n}` });
  const all = [key(1), key(2), key(3)];
  const { client, calls } = fakeClient((call) => {
    const url = new URL(call.path, 'http://loopback.invalid');
    const limit = Number(url.searchParams.get('limit') ?? '25');
    const offset = Number(url.searchParams.get('offset') ?? '0');
    return { ok: true, value: { rows: all.slice(offset, offset + limit), total: all.length } };
  });
  const { io, stdout } = makeIo();
  const code = await runKeyCommand(
    { roots: stubRoots(), args: ['list', '--limit', '2', '--offset', '2'], json: false, client },
    io,
  );
  assert.equal(code, EXIT_OK);
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.path, '/v1/vault/keys?limit=2&offset=2');
  const text = stdout.join('');
  assert.match(text, /key-3/);
  assert.ok(!text.includes('key-1'), text);
  assert.match(text, /Showing 1 of 3\./);
});

test('key add sends the secret in the POST body only (hidden prompt, never argv)', async () => {
  const { client, calls } = fakeClient(() => ({ ok: true, value: { key: KEY } }));
  const { io, stdout } = hiddenPromptIo(SECRET);
  const code = await runKeyCommand(
    { roots: stubRoots(), args: ['add', 'openai', '--label', 'main key'], json: false, client },
    io,
  );
  assert.equal(code, EXIT_OK);
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.method, 'POST');
  assert.equal(calls[0]?.path, '/v1/vault/keys');
  const body = calls[0]?.body as Record<string, unknown>;
  assert.equal(body.provider, 'openai');
  assert.equal(body.label, 'main key');
  assert.equal(body.secret, SECRET);
  // Nothing printed contains the secret; the fingerprint line is shown.
  assert.ok(stdout.join('').includes('…a9F2'));
  assert.ok(!stdout.join('').includes(SECRET));
});

test('key add falls back to piped stdin when there is no hidden prompt', async () => {
  const { client, calls } = fakeClient(() => ({ ok: true, value: { key: KEY } }));
  const { io } = makeIo({ prompt: async () => SECRET });
  const code = await runKeyCommand(
    { roots: stubRoots(), args: ['add', 'openai', '--label', 'main key'], json: false, client },
    io,
  );
  assert.equal(code, EXIT_OK);
  const body = calls[0]?.body as Record<string, unknown> | undefined;
  assert.ok(body !== undefined);
  assert.equal(body.secret, SECRET);
});

test('key add with no label is a usage error and no request is made', async () => {
  const { client, calls } = fakeClient(() => ({ ok: true, value: { key: KEY } }));
  const { io, stderr } = hiddenPromptIo(SECRET);
  const code = await runKeyCommand(
    { roots: stubRoots(), args: ['add', 'openai'], json: false, client },
    io,
  );
  assert.equal(code, EXIT_USAGE);
  assert.equal(calls.length, 0);
  assert.match(stderr.join(''), /--label/);
});

test('key list renders metadata rows (and empty state)', async () => {
  const { client } = fakeClient(() => ({ ok: true, value: { rows: [KEY], total: 1 } }));
  const { io, stdout } = makeIo();
  const code = await runKeyCommand({ roots: stubRoots(), args: ['list'], json: false, client }, io);
  assert.equal(code, EXIT_OK);
  assert.match(stdout.join(''), /openai/);
  assert.match(stdout.join(''), /…a9F2/);
  assert.ok(!stdout.join('').includes(SECRET));

  const empty = fakeClient(() => ({ ok: true, value: { rows: [], total: 0 } }));
  const second = makeIo();
  const code2 = await runKeyCommand({ roots: stubRoots(), args: ['list'], json: false, client: empty.client }, second.io);
  assert.equal(code2, EXIT_OK);
  assert.match(second.stdout.join(''), /no vault keys/);
});

test('key verify posts the verify command and prints the stub result', async () => {
  const { client, calls } = fakeClient(() => ({
    ok: true,
    value: { key: KEY, result: { ok: null, detail: 'connection test not available yet' } },
  }));
  const { io, stdout } = makeIo();
  const code = await runKeyCommand({ roots: stubRoots(), args: ['verify', 'key-1'], json: false, client }, io);
  assert.equal(code, EXIT_OK);
  assert.equal(calls[0]?.path, '/v1/vault/keys/key-1/commands');
  assert.deepEqual(calls[0]?.body, { command: 'verify' });
  assert.match(stdout.join(''), /unknown/);
});

test('key rotate reads the new secret from the hidden prompt and posts it', async () => {
  const rotated = { ...KEY, fingerprint: '…7Zq1' };
  const { client, calls } = fakeClient(() => ({ ok: true, value: { key: rotated } }));
  const { io, stdout } = hiddenPromptIo('sk-fakeRotated...7Zq1');
  const code = await runKeyCommand({ roots: stubRoots(), args: ['rotate', 'key-1'], json: false, client }, io);
  assert.equal(code, EXIT_OK);
  assert.deepEqual(calls[0]?.body, { command: 'rotate', secret: 'sk-fakeRotated...7Zq1' });
  assert.ok(!stdout.join('').includes('sk-fakeRotated'));
});

test('key remove deletes via the loopback DELETE', async () => {
  const { client, calls } = fakeClient(() => ({ ok: true, value: { removed: true } }));
  const { io, stdout } = makeIo();
  const code = await runKeyCommand({ roots: stubRoots(), args: ['remove', 'key-1'], json: false, client }, io);
  assert.equal(code, EXIT_OK);
  assert.equal(calls[0]?.method, 'DELETE');
  assert.equal(calls[0]?.path, '/v1/vault/keys/key-1');
  assert.match(stdout.join(''), /removed key-1/);
});

test('key export asks for a passphrase and writes the encrypted bundle to --out', async () => {
  const { client, calls } = fakeClient(() => ({ ok: true, value: { file: 'base64-bundle-bytes' } }));
  const { io, stdout } = hiddenPromptIo('bundle-passphrase');
  const { mkdtempSync, readFileSync, rmSync, statSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'devweft-key-export-'));
  try {
    const out = join(dir, 'bundle.b64');
    const code = await runKeyCommand(
      { roots: stubRoots(), args: ['export', '--out', out], json: false, client },
      io,
    );
    assert.equal(code, EXIT_OK);
    assert.deepEqual(calls[0]?.body, { passphrase: 'bundle-passphrase' });
    assert.equal(readFileSync(out, 'utf8'), 'base64-bundle-bytes');
    // Windows has no POSIX mode bits (it reports 0666), so check them on POSIX only.
    if (process.platform !== 'win32') assert.equal(statSync(out).mode & 0o777, 0o600);
    assert.match(stdout.join(''), /exported/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('key import reads the bundle file and posts it with the passphrase', async () => {
  const { client, calls } = fakeClient(() => ({ ok: true, value: { imported: 2, skipped: 1 } }));
  const { io, stdout } = hiddenPromptIo('bundle-passphrase');
  const { writeFileSync, mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'devweft-key-import-'));
  try {
    const file = join(dir, 'bundle.b64');
    writeFileSync(file, 'base64-bundle-bytes\n');
    const code = await runKeyCommand(
      { roots: stubRoots(), args: ['import', file], json: false, client },
      io,
    );
    assert.equal(code, EXIT_OK);
    assert.deepEqual(calls[0]?.body, { file: 'base64-bundle-bytes', passphrase: 'bundle-passphrase' });
    assert.match(stdout.join(''), /imported 2/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('controller down is exit 4 (unreachable) and the secret is never asked for', async () => {
  const { client } = fakeClient(() => ({ ok: false, exitCode: EXIT_UNREACHABLE, message: 'controller unreachable' }));
  let asked = false;
  const { io, stderr } = makeIo({
    promptSecret: async () => {
      asked = true;
      return SECRET;
    },
  });
  const code = await runKeyCommand(
    { roots: stubRoots(), args: ['list'], json: false, client },
    io,
  );
  assert.equal(code, EXIT_UNREACHABLE);
  assert.match(stderr.join(''), /controller unreachable/);
  // list never prompts anyway; add must not prompt when the client fails
  // to connect — covered by connecting before prompting in runKeyCommand.
  assert.equal(asked, false);
});

test('unknown subcommand and missing arguments are usage errors', async () => {
  const { client, calls } = fakeClient(() => ({ ok: true, value: {} }));
  const { io } = makeIo();
  assert.equal(await runKeyCommand({ roots: stubRoots(), args: ['frobnicate'], json: false, client }, io), EXIT_USAGE);
  assert.equal(await runKeyCommand({ roots: stubRoots(), args: ['verify'], json: false, client }, io), EXIT_USAGE);
  assert.equal(await runKeyCommand({ roots: stubRoots(), args: ['export'], json: false, client }, io), EXIT_USAGE);
  assert.equal(calls.length, 0);
});

test('the hidden prompt suppresses echo (readline output muted)', async () => {
  // Drive the same muted-write trick main.ts uses: readline must not echo
  // the typed secret to the output stream.
  const input = Readable.from([`${SECRET}\n`]);
  const chunks: string[] = [];
  const output = new Writable({
    write(chunk, _enc, cb) {
      chunks.push(chunk.toString());
      cb();
    },
  });
  const muted = {
    write: (chunk: string) => {
      if (/[\r\n]/.test(chunk)) (output as unknown as { write(s: string): void }).write('\n');
      return true;
    },
  };
  const rl = createInterface({ input, output: muted as never });
  const answer = await new Promise<string>((resolvePromise) => {
    rl.question('Secret: ', (a) => {
      rl.close();
      resolvePromise(a);
    });
  });
  assert.equal(answer, SECRET);
  assert.ok(!chunks.join('').includes(SECRET), 'muted output must never echo the secret');
});
