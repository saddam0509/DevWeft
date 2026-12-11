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
        projects: [
          { id: 'alpha', repositoryPath: '/tmp/alpha', targetBranch: 'main', createdAt: '2026-12-11T00:00:00Z' },
          { id: 'beta', repositoryPath: null, targetBranch: null, createdAt: null },
        ],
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

test('an empty registry is a valid empty list, not a failure', async () => {
  const mod = await import('../src/projects.ts');
  await withFetch(() => ({ status: 200, body: { projects: [] } }), async () => {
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
