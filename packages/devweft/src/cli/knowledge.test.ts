import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createKnowledgeIndex } from '../knowledge/index.ts';
import type { KnowledgeIndex } from '../knowledge/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import type { ApiServer } from '../api/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { EXIT_OK, EXIT_FAILURE, EXIT_USAGE, EXIT_NOT_ADMITTED, EXIT_UNREACHABLE } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { runKnowledgeCommand } from './knowledge.ts';
import type { KnowledgeApiClient } from './knowledge.ts';
import type { CliIo } from './index.ts';

// M3-02 (knowledge-search spec, ADR-017/018/025): `devweft knowledge search`
// is a loopback client only — it never opens the store or an index — returns
// the same rows as the API/MCP surfaces, and renders them as labelled data.

interface RespBody {
  projectId: string;
  source: string;
  results: Array<{ path: string; kind: string; snippet: string; score: number }>;
  rows?: Array<{ path: string; kind: string; snippet: string; score: number }>;
  total?: number;
}

function ioFor(home: string): { io: CliIo; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (t) => { out.push(t); },
    stderr: (t) => { err.push(t); },
    prompt: async () => '',
    cwd: home,
    env: { DEVWEFT_HOME: home },
  };
  return { io, out, err };
}

function stubClient(body: RespBody | { fail: ClientOutcome<never> }): { client: KnowledgeApiClient; calls: string[] } {
  const calls: string[] = [];
  const client: KnowledgeApiClient = {
    async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
      calls.push(`${method} ${path}`);
      if ('fail' in body) return body.fail as ClientOutcome<T>;
      return { ok: true, value: body as T };
    },
  };
  return { client, calls };
}

function rootsFor(home: string): DataRoots {
  return Platform.paths({ home, env: {}, cwd: home });
}

const sampleBody: RespBody = {
  projectId: 'proj-a',
  source: 'data',
  results: [
    { path: 'README.md', kind: 'doc', snippet: 'The [quokka] routing guide.', score: 2.5 },
    { path: 'src/router.ts', kind: 'code', snippet: 'export const quokka = "helper";', score: 1.25 },
  ],
};

test('human rendering shows each row as data (sanitised)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-knowledge-cli-'));
  try {
    const { io, out, err } = ioFor(home);
    const { client, calls } = stubClient(sampleBody);
    const code = await runKnowledgeCommand(
      { roots: rootsFor(home), args: ['search', '--project', 'proj-a', 'quokka', 'routing'], json: false, client },
      io,
    );
    assert.equal(code, EXIT_OK);
    assert.deepEqual(err, []);
    assert.equal(calls.length, 1);
    assert.match(calls[0] as string, /^GET \/v1\/projects\/proj-a\/knowledge\/search\?/);
    assert.match(calls[0] as string, /q=quokka\+routing/);
    assert.match(out.join(''), /README\.md/);
    assert.match(out.join(''), /src\/router\.ts/);
    assert.match(out.join(''), /doc/);
    assert.match(out.join(''), /code/);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('--json emits one labelled object per line', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-knowledge-cli-'));
  try {
    const { io, out } = ioFor(home);
    const { client } = stubClient(sampleBody);
    const code = await runKnowledgeCommand(
      { roots: rootsFor(home), args: ['search', '--project', 'proj-a', '--kind', 'doc', '--limit', '5', 'quokka'], json: true, client },
      io,
    );
    assert.equal(code, EXIT_OK);
    const lines = out.join('').trim().split('\n').filter(Boolean);
    assert.equal(lines.length, 2);
    const first = JSON.parse(lines[0] as string) as Record<string, unknown>;
    assert.equal(first.source, 'data');
    assert.equal(first.projectId, 'proj-a');
    assert.equal(first.path, 'README.md');
    assert.equal(first.kind, 'doc');
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('kind and limit ride along in the request path', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-knowledge-cli-'));
  try {
    const { io } = ioFor(home);
    const { client, calls } = stubClient(sampleBody);
    const code = await runKnowledgeCommand(
      { roots: rootsFor(home), args: ['search', '--project', 'proj-a', '--kind', 'code', '--limit', '3', 'quokka'], json: false, client },
      io,
    );
    assert.equal(code, EXIT_OK);
    assert.match(calls[0] as string, /kind=code/);
    assert.match(calls[0] as string, /limit=3/);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('--offset rides along in the request path and rows/total are consumed (web-ui-consistency 3.15)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-knowledge-cli-'));
  try {
    const { io, out } = ioFor(home);
    const body: RespBody = {
      projectId: 'proj-a',
      source: 'data',
      results: [],
      rows: [
        { path: 'src/a.ts', kind: 'code', snippet: 'quokka', score: 2 },
        { path: 'src/b.ts', kind: 'code', snippet: 'quokka', score: 1 },
      ],
      total: 5,
    } as RespBody;
    const { client, calls } = stubClient(body);
    const code = await runKnowledgeCommand(
      { roots: rootsFor(home), args: ['search', '--project', 'proj-a', '--limit', '2', '--offset', '2', 'quokka'], json: false, client },
      io,
    );
    assert.equal(code, EXIT_OK);
    assert.match(calls[0] as string, /offset=2/);
    assert.match(out.join(''), /src\/a\.ts/);
    // Bad offset is a usage error before any connection.
    const { io: io2, err } = ioFor(home);
    const { client: client2, calls: calls2 } = stubClient(body);
    const bad = await runKnowledgeCommand(
      { roots: rootsFor(home), args: ['search', '--project', 'proj-a', '--offset', '-1', 'quokka'], json: false, client: client2 },
      io2,
    );
    assert.equal(bad, EXIT_USAGE);
    assert.equal(calls2.length, 0);
    assert.match(err.join(''), /Usage: devweft knowledge search/);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('usage errors exit 2 before any connection', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-knowledge-cli-'));
  try {
    const cases: string[][] = [
      ['search', 'quokka'],                                     // missing --project
      ['search', '--project', 'proj-a'],                        // missing query
      ['search', '--project', 'proj-a', '--limit', 'abc', 'x'], // bad limit
      ['search', '--project', 'proj-a', '--bogus', 'quokka'],   // unknown flag
      ['frobnicate', '--project', 'proj-a', 'quokka'],          // unknown subcommand
    ];
    for (const args of cases) {
      const { io, err } = ioFor(home);
      const { client, calls } = stubClient(sampleBody);
      const code = await runKnowledgeCommand({ roots: rootsFor(home), args, json: false, client }, io);
      assert.equal(code, EXIT_USAGE, args.join(' '));
      assert.equal(calls.length, 0, args.join(' '));
      assert.match(err.join(''), /Usage: devweft knowledge search/);
    }
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('no matches prints (no results) in human mode and nothing in json mode', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-knowledge-cli-'));
  try {
    const empty: RespBody = { projectId: 'proj-a', source: 'data', results: [] };
    const h = ioFor(home);
    const c1 = stubClient(empty);
    assert.equal(
      await runKnowledgeCommand({ roots: rootsFor(home), args: ['search', '--project', 'proj-a', 'zzz'], json: false, client: c1.client }, h.io),
      EXIT_OK,
    );
    assert.match(h.out.join(''), /\(no results\)/);
    const j = ioFor(home);
    const c2 = stubClient(empty);
    assert.equal(
      await runKnowledgeCommand({ roots: rootsFor(home), args: ['search', '--project', 'proj-a', 'zzz'], json: true, client: c2.client }, j.io),
      EXIT_OK,
    );
    assert.equal(j.out.join(''), '');
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('client failures pass through their exit codes', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-knowledge-cli-'));
  try {
    const cases: Array<{ outcome: ClientOutcome<never>; code: number }> = [
      { outcome: { ok: false, exitCode: EXIT_NOT_ADMITTED, message: 'not admitted' }, code: EXIT_NOT_ADMITTED },
      { outcome: { ok: false, exitCode: EXIT_UNREACHABLE, message: 'controller unreachable' }, code: EXIT_UNREACHABLE },
      { outcome: { ok: false, exitCode: EXIT_FAILURE, message: 'boom' }, code: EXIT_FAILURE },
    ];
    for (const c of cases) {
      const { io, err } = ioFor(home);
      const { client } = stubClient({ fail: c.outcome });
      const code = await runKnowledgeCommand(
        { roots: rootsFor(home), args: ['search', '--project', 'proj-a', 'quokka'], json: false, client },
        io,
      );
      assert.equal(code, c.code);
      assert.match(err.join(''), /devweft knowledge search:/);
    }
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('with no controller running the real client reports unreachable (exit 4)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-knowledge-cli-'));
  try {
    const { io, err } = ioFor(home);
    const code = await runKnowledgeCommand(
      { roots: rootsFor(home), args: ['search', '--project', 'proj-a', 'quokka'], json: false },
      io,
    );
    assert.equal(code, EXIT_UNREACHABLE);
    assert.match(err.join(''), /controller unreachable/);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

// ---------------------------------------------------------------------------
// End-to-end: CLI against the real API server returns the same paths as the
// MCP tool for the same project and term (knowledge-search spec).
// ---------------------------------------------------------------------------

function writeProject(root: string, files: Record<string, string>): void {
  mkdirSync(root, { recursive: true });
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(join(abs, '..'), { recursive: true });
    writeFileSync(abs, content);
  }
}

interface E2eFixture {
  home: string;
  roots: DataRoots;
  store: Store;
  index: KnowledgeIndex;
  server: ApiServer;
  cleanup(): Promise<void>;
}

async function setupE2e(): Promise<E2eFixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-knowledge-e2e-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  const projectRoot = join(home, 'project');
  writeProject(projectRoot, {
    'README.md': '# Alpha\n\nThe quokka routing guide.\n',
    'src/router.ts': 'export const quokka = "router dispatch helper";\n',
  });
  const index = createKnowledgeIndex({ dataRoot: roots.data, projectRoot: () => projectRoot });
  index.sync('proj-a');
  const store = openStore(join(roots.data, 'devweft.db'));
  const server = createApiServer({
    store,
    tokenFile: join(roots.config, 'api-token'),
    knowledge: index,
  });
  await server.listen();
  // Discovery files so LoopbackClient.connect finds the running controller.
  const { port } = server.address();
  writeFileSync(join(roots.data, 'livedata.json'), JSON.stringify({ port, pid: process.pid }) + '\n', { mode: 0o600 });
  const token = requireBearerToken(join(roots.config, 'api-token'));
  writeFileSync(join(roots.config, 'api-token'), `${token}\n`);
  return {
    home, roots, store, index, server,
    async cleanup() {
      await server.close();
      index.close();
      store.close();
      rmSync(home, { recursive: true, force: true });
    },
  };
}

test('CLI through the real API returns the same paths as the index port (scenario: Search via CLI and UI returns the same rows)', async () => {
  const f = await setupE2e();
  try {
    const { io, out } = ioFor(f.home);
    const code = await runKnowledgeCommand(
      { roots: f.roots, args: ['search', '--project', 'proj-a', 'quokka'], json: true },
      io,
    );
    assert.equal(code, EXIT_OK);
    const cliPaths = out.join('').trim().split('\n').filter(Boolean)
      .map((l) => (JSON.parse(l) as { path: string }).path);
    const portPaths = f.index.search({ projectId: 'proj-a', query: 'quokka' }).map((r) => r.path);
    assert.deepEqual(cliPaths, portPaths);
    assert.ok(cliPaths.includes('README.md'));
  } finally { await f.cleanup(); }
});
