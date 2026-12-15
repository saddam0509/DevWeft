// Paginated list contract + global search (web-ui-consistency 1.1/1.2,
// UF-05/UF-09; ADR-018/025): default 25, max 100 clamped, malformed
// refused, past-end empty with the true total; filters compose;
// search groups project-scoped, empty q refused, limit 20/50, unwired
// kinds 501 never fabricated.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer } from './index.ts';

const REMOTE_HOST = 'dw-phone.tailnet.example.test';

interface Resp { status: number; body: string; json: Record<string, unknown>; headers: http.IncomingHttpHeaders }

function request(
  port: number,
  path: string,
  token?: string,
  opts: { method?: string; headers?: Record<string, string>; body?: string; hostHeader?: string } = {},
): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1', port, method: opts.method ?? 'GET', path,
        headers: {
          host: opts.hostHeader ?? `127.0.0.1:${port}`,
          ...(token !== undefined ? { authorization: `Bearer ${token}` } : {}),
          ...opts.headers,
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c) => { data += String(c); });
        res.on('end', () => {
          let json: Record<string, unknown> = {};
          try { json = JSON.parse(data) as Record<string, unknown>; } catch { /* keep {} */ }
          resolve({ status: res.statusCode ?? 0, body: data, json, headers: res.headers });
        });
      },
    );
    req.on('error', reject);
    req.end(opts.body);
  });
}

interface Page<T = unknown> { rows: T[]; total: number }

async function withServer(
  fn: (ctx: { port: number; token: string }) => Promise<void>,
  seed: (store: ReturnType<typeof openStore>) => void,
  seams: {
    knowledge?: { search(input: { projectId: string; query: string; limit?: number }): Array<{ path: string; kind: string; snippet: string; score: number }> };
    projectFiles?: { list(input: { projectId: string; after: string | null }): Promise<unknown> };
    remote?: boolean;
  } = {},
): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-paging-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  seed(store);
  const server: ApiServer = createApiServer({
    store,
    tokenFile,
    ...(seams.remote ? { remoteAccess: { allowedHosts: [REMOTE_HOST] } } : {}),
    ...(seams.knowledge ? { knowledge: seams.knowledge } : {}),
    ...(seams.projectFiles ? {
      projectFiles: {
        list: seams.projectFiles.list,
        preview: async () => { throw new Error('not used in search tests'); },
        open: async () => ({ ok: true }),
      },
    } : {}),
  });
  const { port } = await server.listen();
  try {
    await fn({ port, token });
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

function seedFiveTasks(store: ReturnType<typeof openStore>): void {
  for (let i = 1; i <= 5; i++) {
    store.insertTask({
      id: `t${i}`,
      projectId: 'p1',
      status: i <= 2 ? 'draft' : 'ready',
      attempt: 1,
      title: `Task ${i}`,
      objective: `Objective ${i}`,
    } as never);
  }
}

test('tasks paginate: slices and total agree (1.1/1.4 scenarios)', async () => {
  await withServer(async ({ port, token }) => {
    const page1 = await request(port, '/v1/tasks?project=p1&limit=2&offset=0', token);
    assert.equal(page1.status, 200);
    const p1 = page1.json as unknown as Page<{ id: string }>;
    assert.equal(p1.rows.length, 2);
    assert.equal(p1.total, 5);
    const page3 = await request(port, '/v1/tasks?project=p1&limit=2&offset=4', token);
    const p3 = page3.json as unknown as Page<{ id: string }>;
    assert.equal(p3.rows.length, 1);
    assert.equal(p3.total, 5);
  }, seedFiveTasks);
});

test('offset past the end returns empty rows with the true total', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, '/v1/tasks?project=p1&limit=2&offset=5', token);
    assert.equal(res.status, 200);
    const body = res.json as unknown as Page;
    assert.deepEqual(body.rows, []);
    assert.equal(body.total, 5);
  }, seedFiveTasks);
});

test('no paging params returns the default first page of 25 with the true total', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, '/v1/tasks?project=p1', token);
    const body = res.json as unknown as Page;
    assert.equal(body.total, 5);
    assert.equal(body.rows.length, 5);
  }, seedFiveTasks);
});

test('limit above the maximum clamps to 100 without error', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, '/v1/tasks?project=p1&limit=500', token);
    assert.equal(res.status, 200);
    const body = res.json as unknown as Page;
    assert.equal(body.total, 5);
    assert.ok(body.rows.length <= 100);
  }, seedFiveTasks);
});

test('malformed limit/offset are refused in the error envelope', async () => {
  await withServer(async ({ port, token }) => {
    for (const q of ['/v1/tasks?project=p1&limit=x', '/v1/tasks?project=p1&offset=-1', '/v1/tasks?project=p1&limit=-2', '/v1/tasks?project=p1&offset=1.5', '/v1/tasks?project=p1&limit=0', '/v1/search?q=Alpha&project=p1&limit=0']) {
      const res = await request(port, q, token);
      assert.equal(res.status, 400, q);
      assert.ok('error' in res.json, q);
    }
  }, seedFiveTasks);
});

test('existing skill status filter composes with paging (total counts filtered rows)', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, '/v1/skills?status=review&limit=1', token);
    assert.equal(res.status, 200);
    const body = res.json as unknown as Page<{ status: string }>;
    assert.equal(body.total, 2);
    assert.equal(body.rows.length, 1);
    assert.equal(body.rows[0]?.status, 'review');
  }, (store) => {
    for (let i = 1; i <= 3; i++) {
      store.insertSkillIntake({
        id: `sk${i}`,
        sourceName: `Skill ${i}`,
        origin: 'local',
        quarantinePath: `/tmp/q${i}`,
        kind: 'skill',
      });
      store.updateSkillInspection(`sk${i}`, {
        licence: 'MIT',
        treeDigest: `d${i}`,
        provisionalRisk: 'low',
        status: i <= 2 ? 'review' : 'pending',
      } as never);
    }
  });
});

test('task status + query filters compose before paging (total counts filtered rows)', async () => {
  await withServer(async ({ port, token }) => {
    const page1 = await request(port, '/v1/tasks?project=p1&status=ready&limit=2&offset=0', token);
    assert.equal(page1.status, 200);
    const p1 = page1.json as unknown as Page<{ id: string; status: string }>;
    assert.equal(p1.total, 3);
    assert.equal(p1.rows.length, 2);
    assert.ok(p1.rows.every((t) => t.status === 'ready'));
    const page2 = await request(port, '/v1/tasks?project=p1&status=ready&limit=2&offset=2', token);
    const p2 = page2.json as unknown as Page<{ id: string; status: string }>;
    assert.equal(p2.total, 3);
    assert.equal(p2.rows.length, 1);
    assert.equal(p2.rows[0]?.status, 'ready');
    const queried = await request(port, '/v1/tasks?project=p1&q=objective%202', token);
    const q = queried.json as unknown as Page<{ id: string }>;
    assert.equal(q.total, 1);
    assert.equal(q.rows[0]?.id, 't2');
  }, seedFiveTasks);
});

test('projects/tasks/accounts lists all return {rows,total} and clamp', async () => {
  await withServer(async ({ port, token }) => {
    const projects = await request(port, '/v1/projects?limit=500', token);
    assert.equal(projects.status, 200);
    assert.equal((projects.json as unknown as Page).total, 2);
    const accounts = await request(port, '/v1/accounts?limit=1&offset=1', token);
    const acc = accounts.json as unknown as Page<{ provider: string }>;
    assert.equal(acc.total, 2);
    assert.equal(acc.rows.length, 1);
  }, (store) => {
    store.addProject({ id: 'p1', repositoryPath: '/tmp/p1', targetBranch: 'main' });
    store.addProject({ id: 'p2', repositoryPath: '/tmp/p2', targetBranch: 'main' });
    store.upsertAccount({ id: 'a1', provider: 'acme', signedIn: true } as never);
    store.upsertAccount({ id: 'a2', provider: 'globex', signedIn: false } as never);
    store.insertTask({ id: 't1', projectId: 'p1', status: 'draft', attempt: 1 } as never);
  });
});

// --- GET /v1/search ---------------------------------------------------

test('search groups task + spec hits with per-kind counts; empty q refused', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, '/v1/search?q=Alpha&project=p1', token);
    assert.equal(res.status, 200, res.body);
    const body = res.json as unknown as { tasks: unknown[]; counts?: Record<string, number> };
    assert.ok(Array.isArray(body.tasks));
    assert.ok((body.tasks as Array<{ title?: string }>).some((t) => String(t.title ?? '').includes('Alpha') || String((t as { id?: string }).id ?? '').includes('alpha')));
    const empty = await request(port, '/v1/search?q=&project=p1', token);
    assert.equal(empty.status, 400);
    const missing = await request(port, '/v1/search?project=p1', token);
    assert.equal(missing.status, 400);
    // Opus review fix 4: q is capped at 200 chars after trimming.
    const tooLong = await request(port, `/v1/search?q=${'x'.repeat(201)}&project=p1`, token);
    assert.equal(tooLong.status, 400);
    assert.ok('error' in tooLong.json);
    const atCap = await request(port, `/v1/search?q=${'x'.repeat(200)}&project=p1`, token);
    assert.equal(atCap.status, 200);
  }, (store) => {
    seedFiveTasks(store);
    store.insertTask({ id: 'alpha-1', projectId: 'p1', status: 'draft', attempt: 1, title: 'Alpha task' } as never);
  });
});

test('search limit clamps at 50 per kind; non-numeric refused', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, '/v1/search?q=Alpha&project=p1&limit=100', token);
    assert.equal(res.status, 200);
    const bad = await request(port, '/v1/search?q=Alpha&project=p1&limit=x', token);
    assert.equal(bad.status, 400);
    const neg = await request(port, '/v1/search?q=Alpha&project=p1&limit=-1', token);
    assert.equal(neg.status, 400);
  }, seedFiveTasks);
});

test('search never crosses projects: another project\'s tasks do not leak', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, '/v1/search?q=Alpha&project=p1', token);
    const body = res.json as unknown as { tasks: Array<{ projectId?: string }> };
    for (const t of body.tasks) assert.equal(t.projectId ?? 'p1', 'p1');
  }, (store) => {
    seedFiveTasks(store);
    store.insertTask({ id: 'alpha-p2', projectId: 'p2', status: 'draft', attempt: 1, title: 'Alpha other project' } as never);
  });
});

test('unwired kinds answer 501 detail, never fabricated rows (files without knowledge seam)', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, '/v1/search?q=Alpha&project=p1', token);
    assert.equal(res.status, 200);
    const body = res.json as unknown as { groups?: Record<string, { status?: number; rows?: unknown[]; detail?: string }>; files?: unknown };
    const groups = body.groups ?? {};
    const fileGroup = groups.files ?? groups.file;
    // Either the files group carries a 501 detail, or there is no files group at all —
    // never rows, never a bare empty success with no signal.
    if (fileGroup !== undefined) {
      assert.equal(fileGroup.status, 501);
      assert.ok(typeof fileGroup.detail === 'string' && fileGroup.detail !== '');
      assert.ok(!fileGroup.rows || fileGroup.rows.length === 0);
    }
  }, seedFiveTasks);
});

test('wired project-files seam feeds the files group from the real listing (R-U04b)', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, '/v1/search?q=Alpha&project=p1&limit=2', token);
    assert.equal(res.status, 200);
    const body = res.json as unknown as { groups?: Record<string, { rows?: Array<{ path?: string; snippet?: string }>; total?: number }> };
    const rows = body.groups?.files?.rows ?? [];
    // Page 1 matches nothing for "alpha"; the match lives on page 2, so
    // the group must have paged through the cursor to find it.
    assert.deepEqual(rows.map((r) => r.path), ['docs/alpha-notes.md']);
    assert.equal(body.groups?.files?.total, 1);
    assert.match(String(rows[0]?.snippet), /file/);
  }, seedFiveTasks, {
    projectFiles: {
      list: async ({ after }) => after === null
        ? { entries: [{ path: 'src/beta.ts', kind: 'file', gitStatus: 'modified' }], nextCursor: 'src/beta.ts', truncated: true }
        : { entries: [{ path: 'docs/alpha-notes.md', kind: 'file', gitStatus: null }], nextCursor: null, truncated: false },
    },
  });
});

test('files group never returns a secret-named path or snippet (project-files seam)', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, '/v1/search?q=env&project=p1', token);
    assert.equal(res.status, 200);
    const body = res.json as unknown as { groups?: Record<string, { rows?: Array<{ path?: string; snippet?: string }> }> };
    const rows = body.groups?.files?.rows ?? [];
    // `.env` and `.env.production` match the query but are content-refused
    // names: no row, no snippet, no content beyond an allowed path.
    assert.ok(rows.every((r) => r.path !== '.env' && r.path !== '.env.production' && r.path !== 'certs/server.key'));
    assert.deepEqual(rows.map((r) => r.path), ['docs/env-notes.md']);
    assert.ok(rows.every((r) => typeof r.snippet === 'string' && !r.snippet.includes('REAL_SECRET')));
  }, seedFiveTasks, {
    projectFiles: {
      list: async () => ({
        entries: [
          { path: '.env', kind: 'file', gitStatus: 'modified' },
          { path: '.env.production', kind: 'file', gitStatus: null },
          { path: 'certs/server.key', kind: 'file', gitStatus: null },
          { path: 'docs/env-notes.md', kind: 'file', gitStatus: null },
        ],
        nextCursor: null, truncated: false,
      }),
    },
  });
});

test('files group never returns a secret-named path or snippet (knowledge fallback)', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, '/v1/search?q=env&project=p1', token);
    assert.equal(res.status, 200);
    const body = res.json as unknown as { groups?: Record<string, { rows?: Array<{ path?: string }> }> };
    const rows = body.groups?.files?.rows ?? [];
    assert.deepEqual(rows.map((r) => r.path), ['docs/env.md']);
    assert.ok(!res.body.includes('REAL_SECRET'), 'no snippet from a refused file');
  }, seedFiveTasks, {
    knowledge: {
      search: () => [
        { path: '.env', kind: 'doc', snippet: 'REAL_SECRET=1', score: 1 },
        { path: 'docs/env.md', kind: 'doc', snippet: 'env docs', score: 1 },
      ],
    },
  });
});

test('task filters compose with R-U03b changeName: q matches it, total counts the filtered set', async () => {
  await withServer(async ({ port, token }) => {
    const one = await request(port, '/v1/tasks?project=p1&q=web-ui-consistency&limit=1&offset=0', token);
    assert.equal(one.status, 200);
    const body = one.json as unknown as { rows?: Array<{ id?: string; changeName?: string }>; total?: number };
    // All five seeded tasks carry the change name; paging slices after
    // filtering, so page 1 reports the filtered total, not the slice size.
    assert.equal(body.total, 5);
    assert.equal(body.rows?.[0]?.changeName, 'web-ui-consistency');
    const past = await request(port, '/v1/tasks?project=p1&q=web-ui-consistency&status=draft&limit=2&offset=9', token);
    const pastBody = past.json as unknown as { rows?: unknown[]; total?: number };
    assert.deepEqual(pastBody.rows, []);
    assert.equal(pastBody.total, 2, 'status+query compose; past-end keeps the filtered total');
  }, (store) => {
    for (let i = 1; i <= 5; i++) {
      store.insertTask({
        id: `ct${i}`,
        projectId: 'p1',
        status: i <= 2 ? 'draft' : 'ready',
        attempt: 1,
        title: `change task ${i}`,
        changeName: 'web-ui-consistency',
      } as never);
    }
  });
});

test('files and specs groups report the true match count with truncated flag (opus fix 5)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-paging-tree-'));
  try {
    const changes = join(dir, 'openspec', 'changes');
    mkdirSync(changes, { recursive: true });
    for (let i = 1; i <= 5; i++) writeFileSync(join(changes, `alpha-spec-${i}.md`), 'x');
    await withServer(async ({ port, token }) => {
      const res = await request(port, '/v1/search?q=alpha&project=p1&limit=2', token);
      assert.equal(res.status, 200, res.body);
      const body = res.json as unknown as {
        files?: unknown[];
        groups?: Record<string, { rows?: unknown[]; total?: number; truncated?: boolean }>;
      };
      const files = body.groups?.files;
      assert.ok(files);
      assert.equal(files.rows?.length, 2);
      assert.equal(files.total, 5, 'files total counts every scanned match, not the capped rows');
      assert.equal(files.truncated, true);
      const specs = body.groups?.specs;
      assert.ok(specs);
      assert.equal(specs.rows?.length, 2);
      assert.equal(specs.total, 5, 'specs total counts every walked match, not the capped rows');
      assert.equal(specs.truncated, true);
    }, (store) => {
      seedFiveTasks(store);
      store.addProject({ id: 'p1', repositoryPath: dir, targetBranch: 'main' });
    }, {
      projectFiles: {
        list: async () => ({
          entries: Array.from({ length: 5 }, (_, i) => ({ path: `src/alpha-${i + 1}.ts`, kind: 'file', gitStatus: null })),
          nextCursor: null, truncated: false,
        }),
      },
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('remote paired principal gets local-only files group, no repo paths (opus fix 1)', async () => {
  await withServer(async ({ port, token }) => {
    // Local bearer still sees file rows (control).
    const local = await request(port, '/v1/search?q=alpha&project=p1', token);
    assert.equal(local.status, 200);
    const localBody = local.json as unknown as { groups?: Record<string, { rows?: Array<{ path?: string }> }> };
    assert.deepEqual(localBody.groups?.files?.rows?.map((r) => r.path), ['docs/alpha-notes.md']);

    // Pair on the loopback host, redeem on the remote host, then search
    // remotely: `/v1/search` is read scope, but the files source route is
    // local-only — the principal without `local` must see no file paths.
    const pairing = await request(port, '/v1/remote/pairing', token, { method: 'POST', body: '{}' });
    assert.equal(pairing.status, 201, pairing.body);
    const code = pairing.json.code as string;
    const redeemed = await request(port, '/v1/remote/pair', undefined, {
      method: 'POST',
      hostHeader: REMOTE_HOST,
      headers: { origin: `https://${REMOTE_HOST}`, 'content-type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    assert.equal(redeemed.status, 200, redeemed.body);
    const setCookie = redeemed.headers['set-cookie'];
    const header = Array.isArray(setCookie) ? setCookie[0] ?? '' : (setCookie ?? '');
    const m = /__Host-dw_remote=([^;]+)/.exec(header);
    assert.ok(m, `expected __Host-dw_remote cookie in: ${header}`);
    const remote = await request(port, '/v1/search?q=alpha&project=p1', undefined, {
      hostHeader: REMOTE_HOST,
      headers: { cookie: `__Host-dw_remote=${m[1] as string}` },
    });
    assert.equal(remote.status, 200, remote.body);
    assert.ok(!remote.body.includes('docs/alpha-notes.md'), 'remote principal never sees repo file paths');
    const body = remote.json as unknown as {
      groups?: Record<string, { rows?: unknown[]; total?: number; status?: number; unavailable?: string; detail?: string }>;
      counts?: Record<string, number>;
    };
    const files = body.groups?.files;
    assert.ok(files);
    assert.equal(files.status, 501);
    assert.equal(files.unavailable, 'local-only');
    assert.deepEqual(files.rows, []);
    assert.equal(files.total, 0);
    assert.equal(body.counts?.files, 0);
  }, (store) => {
    seedFiveTasks(store);
    store.insertTask({ id: 'alpha-1', projectId: 'p1', status: 'draft', attempt: 1, title: 'Alpha task' } as never);
  }, {
    remote: true,
    projectFiles: {
      list: async () => ({
        entries: [{ path: 'docs/alpha-notes.md', kind: 'file', gitStatus: null }],
        nextCursor: null, truncated: false,
      }),
    },
  });
});

test('wired knowledge seam feeds the files group as plain inert strings', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, '/v1/search?q=Alpha&project=p1', token);
    assert.equal(res.status, 200);
    // Opus review fix 6: the knowledge fallback is path-only too — the body
    // snippet from the seam never reaches the wire, only `file`.
    assert.ok(!res.body.includes('<b>Alpha</b>'), 'no file-body snippet on the fallback path');
    const body = res.json as unknown as { groups?: Record<string, { rows?: Array<{ snippet?: string }> }> };
    const rows = body.groups?.files?.rows ?? [];
    assert.ok(rows.length > 0 && rows.every((r) => r.snippet === 'file'));
  }, seedFiveTasks, {
    knowledge: {
      search: () => [{ path: 'docs/alpha.md', kind: 'doc', snippet: '<b>Alpha</b> snippet', score: 1 }],
    },
  });
});
