// Project switcher data (M9-01 correction 1): `GET /v1/projects`
// parsing behind the header dropdown. Stubbed fetch — no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';

async function withFetch<T>(
  respond: () => { status: number; body: unknown },
  fn: () => Promise<T>,
): Promise<T> {
  const original = globalThis.fetch;
  globalThis.fetch = (async () => {
    const r = respond();
    return new Response(JSON.stringify(r.body), {
      status: r.status,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  try {
    return await fn();
  } finally {
    globalThis.fetch = original;
  }
}

test('a registry response parses to project summaries', async () => {
  const mod = await import('../src/projects.ts');
  await withFetch(
    () => ({
      status: 200,
      body: {
        rows: [
          { id: 'alpha', repositoryPath: '/tmp/alpha', targetBranch: 'main', createdAt: '2026-12-11T00:00:00Z' },
          { id: 'beta', repositoryPath: null, targetBranch: null, createdAt: null },
        ],
        total: 2,
      },
    }),
    async () => {
      const result = await mod.loadProjects();
      assert.equal(result.ok, true);
      if (result.ok) {
        assert.deepEqual(result.projects.map((p) => p.id), ['alpha', 'beta']);
        assert.equal(result.projects[0]?.targetBranch, 'main');
        assert.equal(result.projects[1]?.repositoryPath, null);
      }
    },
  );
});

test('loadProjects pages through until total (opus fix 2: no silent first page)', async () => {
  const mod = await import('../src/projects.ts');
  const all = Array.from({ length: 101 }, (_, i) => ({
    id: `p${i}`,
    repositoryPath: null,
    targetBranch: null,
    createdAt: null,
  }));
  const urls: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: unknown) => {
    const url = String(input);
    urls.push(url);
    const parsed = new URL(url, 'http://loopback.invalid');
    const limit = Number(parsed.searchParams.get('limit') ?? '25');
    const offset = Number(parsed.searchParams.get('offset') ?? '0');
    return new Response(
      JSON.stringify({ rows: all.slice(offset, offset + limit), total: all.length }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }) as typeof fetch;
  try {
    const result = await mod.loadProjects();
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.projects.length, 101, 'every page is accumulated, not just the first 25/100');
      assert.deepEqual(result.projects.map((p) => p.id), all.map((p) => p.id));
    }
    assert.deepEqual(urls.map((u) => new URL(u, 'http://loopback.invalid').search), [
      '?limit=100&offset=0',
      '?limit=100&offset=100',
    ]);
  } finally {
    globalThis.fetch = original;
  }
});

test('an empty registry is a valid empty list, not a failure', async () => {
  const mod = await import('../src/projects.ts');
  await withFetch(() => ({ status: 200, body: { rows: [], total: 0 } }), async () => {
    const result = await mod.loadProjects();
    assert.equal(result.ok, true);
    if (result.ok) assert.deepEqual(result.projects, []);
  });
});

test('a malformed body is an explicit failure (never a fabricated list)', async () => {
  const mod = await import('../src/projects.ts');
  await withFetch(() => ({ status: 200, body: { nope: true } }), async () => {
    const result = await mod.loadProjects();
    assert.equal(result.ok, false);
  });
});

test('selection: a remembered project still registered stays selected (correction 3)', async () => {
  const mod = await import('../src/projects.ts');
  const projects = [{ id: 'alpha' }, { id: 'beta' }] as never[];
  assert.equal(mod.resolveProjectSelection('beta', projects), 'beta');
  assert.equal(mod.resolveProjectSelection('alpha', projects), 'alpha');
});

test('selection: a remembered project no longer registered falls back to the first project', async () => {
  const mod = await import('../src/projects.ts');
  const projects = [{ id: 'demo' }] as never[];
  assert.equal(mod.resolveProjectSelection('gone-project', projects), 'demo');
  assert.equal(mod.resolveProjectSelection('default', projects), 'demo');
  assert.equal(mod.resolveProjectSelection(null, projects), 'demo');
  assert.equal(mod.resolveProjectSelection(undefined, projects), 'demo');
  assert.equal(mod.resolveProjectSelection('', projects), 'demo');
});

test('selection: with no registered projects there is no selection (never an unregistered id)', async () => {
  const mod = await import('../src/projects.ts');
  assert.equal(mod.resolveProjectSelection('demo', []), '');
  assert.equal(mod.resolveProjectSelection(null, []), '');
  assert.equal(mod.NO_PROJECT_LABEL, 'No projects yet');
});

// --- registration (m12-web-project-registration task 1.1): the form
// collects id/path/branch; the controller confirms or refuses.
// Exact row validation is the selection gate — a malformed success
// body selects nothing.

test('registration body trims and omits an empty target branch; the server defaults it', async () => {
  const mod = await import('../src/projects.ts');
  assert.deepEqual(
    mod.registrationBody({ id: ' alpha ', repositoryPath: ' /tmp/alpha ', targetBranch: '  ' }),
    { id: 'alpha', repositoryPath: '/tmp/alpha' },
  );
  assert.deepEqual(
    mod.registrationBody({ id: 'alpha', repositoryPath: '/tmp/alpha', targetBranch: 'develop' }),
    { id: 'alpha', repositoryPath: '/tmp/alpha', targetBranch: 'develop' },
  );
});

test('the create option reaches the body only when it is on', async () => {
  const mod = await import('../src/projects.ts');
  assert.deepEqual(
    mod.registrationBody({ id: 'new', repositoryPath: '/tmp/new', targetBranch: '', create: true }),
    { id: 'new', repositoryPath: '/tmp/new', create: true },
  );
  assert.deepEqual(
    mod.registrationBody({ id: 'new', repositoryPath: '/tmp/new', targetBranch: '', create: false }),
    { id: 'new', repositoryPath: '/tmp/new' },
  );
});

test('a confirmed registration parses to the canonical project summary', async () => {
  const mod = await import('../src/projects.ts');
  const parsed = mod.parseRegisteredProject({
    project: { id: 'alpha', repositoryPath: '/canonical/alpha', targetBranch: 'main', createdAt: 1765401600000 },
  });
  assert.deepEqual(parsed, {
    id: 'alpha',
    repositoryPath: '/canonical/alpha',
    targetBranch: 'main',
    createdAt: '2025-12-10T21:20:00.000Z',
  });
});

test('a malformed registration response is rejected (no selection from unconfirmed data)', async () => {
  const mod = await import('../src/projects.ts');
  const malformed: unknown[] = [
    null,
    {},
    { project: null },
    { project: { id: '', repositoryPath: '/tmp/a', targetBranch: 'main', createdAt: 1 } },
    { project: { id: 'alpha', repositoryPath: '', targetBranch: 'main', createdAt: 1 } },
    { project: { id: 'alpha', repositoryPath: '/tmp/a', targetBranch: '', createdAt: 1 } },
    { project: { id: 'alpha', repositoryPath: '/tmp/a', targetBranch: 'main', createdAt: '2026-12-11' } },
    { project: { id: 'alpha', repositoryPath: '/tmp/a', targetBranch: 'main', createdAt: 1e20 } },
    { project: { id: 'alpha', repositoryPath: '/tmp/a', targetBranch: 'main', createdAt: -1e20 } },
    { project: { id: 'alpha', repositoryPath: '/tmp/a', targetBranch: 'main', createdAt: Number.MAX_VALUE } },
    { project: { id: 'alpha', repositoryPath: '/tmp/a', targetBranch: 'main' } },
    { project: { id: 7, repositoryPath: '/tmp/a', targetBranch: 'main', createdAt: 1 } },
    { projects: [{ id: 'alpha', repositoryPath: '/tmp/a', targetBranch: 'main', createdAt: 1 }] },
  ];
  for (const body of malformed) {
    assert.equal(mod.parseRegisteredProject(body), null, `must reject: ${JSON.stringify(body)}`);
  }
});

test('an envelope error classifies as a failure', async () => {
  const mod = await import('../src/projects.ts');
  await withFetch(
    () => ({ status: 401, body: { error: { code: 'unauthenticated', message: 'no' } } }),
    async () => {
      const result = await mod.loadProjects();
      assert.equal(result.ok, false);
      if (!result.ok) assert.equal(result.failure.kind, 'not-admitted');
    },
  );
});

test('parseProjects keeps the epoch-ms createdAt the list route sends (R-H07)', async () => {
  const { parseProjects } = await import('../src/projects.ts');
  const list = parseProjects({ rows: [{ id: 'demo', repositoryPath: '/r', targetBranch: 'main', createdAt: 1765401600000 }] });
  assert.equal(list?.[0]?.createdAt, '2025-12-10T21:20:00.000Z');
});
