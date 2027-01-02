// API client (M5-02): diff/skills/licences calls over a stubbed fetch —
// no network. Asserts request shape and envelope classification only.
import { test } from 'node:test';
import assert from 'node:assert/strict';

interface StubResponse {
  status: number;
  body: unknown;
}

function stubFetch(respond: (url: string, init?: RequestInit) => StubResponse, calls: Array<{ url: string; init?: RequestInit }>): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, init });
    const r = respond(url, init);
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}

async function withFetch<T>(respond: (url: string, init?: RequestInit) => StubResponse, fn: (calls: Array<{ url: string; init?: RequestInit }>) => Promise<T>): Promise<T> {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = stubFetch(respond, calls);
  try {
    return await fn(calls);
  } finally {
    globalThis.fetch = original;
  }
}

test('getTaskDiff returns the recorded diff text (scenario: Recorded diff is returned verbatim)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { taskId: 't1', diff: '+x\n-y' } }), async (calls) => {
    const result = await mod.getTaskDiff('t1');
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value, '+x\n-y');
    assert.equal(calls[0]?.url, '/v1/tasks/t1/diff');
  });
});

test('getTaskDiff maps an empty diff to the explicit empty state (scenario: No recorded diff is an explicit empty state)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { taskId: 't1', diff: '' } }), async () => {
    const result = await mod.getTaskDiff('t1');
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value, '');
  });
});

test('listReviewSkills queries review intakes (scenario: Scoped skill approval confirms before mutating)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { rows: [{ id: 's1', sourceName: 'x', origin: 'local', licence: 'MIT', status: 'review' }], total: 1 } }), async (calls) => {
    const result = await mod.listReviewSkills();
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.rows.length, 1);
      assert.equal(result.value.total, 1);
      assert.equal(result.value.rows[0]?.id, 's1');
    }
    assert.match(calls[0]?.url ?? '', /\/v1\/skills\?status=review/);
  });
});

test('postSkillDecision sends exactly one command POST (scenario: Scoped skill approval confirms before mutating)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { skill: { id: 's1' } } }), async (calls) => {
    const result = await mod.postSkillDecision('s1', 'approve');
    assert.equal(result.ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, '/v1/skills/s1/commands');
    assert.equal(calls[0]?.init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { command: 'approve' });
  });
});

test('listPlugins queries all plugin intakes (scenario: Plugin detail shows declared capabilities and findings)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { rows: [{ id: 'p1', sourceName: 'x', origin: 'local', licence: 'MIT', treeDigest: 'd1', provisionalRisk: 'low', status: 'review', createdAt: 1, updatedAt: 2 }], total: 1 } }), async (calls) => {
    const result = await mod.listPlugins();
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.rows.length, 1);
      assert.equal(result.value.total, 1);
      assert.equal(result.value.rows[0]?.id, 'p1');
      assert.equal(result.value.rows[0]?.treeDigest, 'd1');
    }
    assert.equal(calls[0]?.url, '/v1/plugins?limit=100&offset=0');
  });
});

test('getPlugin queries the plugin detail route (scenario: Plugin detail shows declared capabilities and findings)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { plugin: { id: 'p1', name: 'demo', port: 'KnowledgeIndex', fullNetwork: true, origins: ['https://example.com'], findings: [] } } }), async (calls) => {
    const result = await mod.getPlugin('p1');
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.fullNetwork, true);
      assert.deepEqual(result.value.origins, ['https://example.com']);
    }
    assert.equal(calls[0]?.url, '/v1/plugins/p1');
  });
});

test('postPluginCommand approve sends exactly one POST and carries the ack flag only when acknowledged (scenario: Acknowledged approval carries the flag)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { plugin: { intakeId: 'p1', status: 'approved' } } }), async (calls) => {
    const acked = await mod.postPluginCommand('p1', { command: 'approve', acknowledgeFullNetwork: true });
    assert.equal(acked.ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, '/v1/plugins/p1/commands');
    assert.equal(calls[0]?.init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { command: 'approve', acknowledgeFullNetwork: true });
  });
  await withFetch(() => ({ status: 200, body: { plugin: { intakeId: 'p1', status: 'approved' } } }), async (calls) => {
    const plain = await mod.postPluginCommand('p1', { command: 'approve', acknowledgeFullNetwork: false });
    assert.equal(plain.ok, true);
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { command: 'approve', acknowledgeFullNetwork: false });
  });
});

test('postPluginCommand reject/revoke carry no ack flag (scenario: Scoped plugin approval confirms before mutating)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { plugin: { intakeId: 'p1', status: 'inspected' } } }), async (calls) => {
    const result = await mod.postPluginCommand('p1', { command: 'reject' });
    assert.equal(result.ok, true);
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { command: 'reject' });
  });
  await withFetch(() => ({ status: 200, body: { revocation: { intakeId: 'p1', status: 'revoked' } } }), async (calls) => {
    const result = await mod.postPluginCommand('p1', { command: 'revoke' });
    assert.equal(result.ok, true);
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { command: 'revoke' });
  });
});

test('postPluginCommand surfaces the server full-network refusal via the envelope (scenario: No acknowledgement, no approve request)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 400, body: { error: { code: 'FULL_NETWORK_NOT_ACKNOWLEDGED', message: 'this plugin gets full network access; approval requires acknowledgeFullNetwork: true' } } }), async () => {
    const result = await mod.postPluginCommand('p1', { command: 'approve', acknowledgeFullNetwork: false });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.failure.kind, 'error');
  });
});

test('an empty task list is a valid result, not a failure (correction 3: views render contextual empty states)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { rows: [], total: 0 } }), async (calls) => {
    const result = await mod.listTasks('demo');
    assert.equal(result.ok, true);
    if (result.ok) assert.deepEqual(result.value, { rows: [], total: 0 });
    assert.equal(calls[0]?.url, '/v1/tasks?project=demo');
  });
  await withFetch(() => ({ status: 200, body: { rows: [], total: 0 } }), async () => {
    const result = await mod.listReviewSkills();
    assert.equal(result.ok, true);
    if (result.ok) assert.deepEqual(result.value, { rows: [], total: 0 });
  });
  await withFetch(() => ({ status: 200, body: { rows: [], total: 0 } }), async () => {
    const result = await mod.listPlugins();
    assert.equal(result.ok, true);
    if (result.ok) assert.deepEqual(result.value, { rows: [], total: 0 });
  });
});

test('listPlugins surfaces an API failure via the classified failure state (scenario: Plugin list failure is explicit, not blank)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 500, body: { error: { code: 'internal', message: 'boom' } } }), async () => {
    const result = await mod.listPlugins();
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.failure.kind, 'error');
  });
});

test('postSkillDecision surfaces a server refusal via the envelope (scenario: Unscoped skill approval sends nothing)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 403, body: { error: { code: 'insufficient-scope', message: 'principal lacks the required scope' } } }), async () => {
    const result = await mod.postSkillDecision('s1', 'approve');
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.failure.message, /devweft ui|Not admitted/);
  });
});

test('getLicences returns the notices entries (scenario: Web UI About view lists the notices entries)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { rows: [{ name: 'react', version: '19.3.1', license: 'MIT' }], total: 1 } }), async (calls) => {
    const result = await mod.getLicences();
    assert.equal(result.ok, true);
    if (result.ok) assert.deepEqual(result.value, { rows: [{ name: 'react', version: '19.3.1', license: 'MIT' }], total: 1 });
    assert.equal(calls[0]?.url, '/v1/about/licences?limit=100&offset=0');
  });
});

test('roles client hits the live routes with the exact bodies (M10-04)', async () => {
  const mod = await import('../src/api.ts');
  const config = { version: 1, assignments: [{ role: 'coder', enabled: true, chain: ['a/b'], rules: { freeOnly: true, budgetCeiling: null, requireToolCalls: true } }] };
  await withFetch((url) => {
    if (url === '/v1/roles') return { status: 200, body: { roles: config } };
    if (url === '/v1/roles/preview') return { status: 200, body: { preview: { computedAt: 'x', roles: [{ role: 'coder', active: 'a/b', reason: 'chain-primary', fallbacks: [] }] } } };
    if (url === '/v1/setup/discovery') return { status: 200, body: { agents: [{ models: ['a/b'] }], gateways: [], localServers: [] } };
    if (url.startsWith('/v1/overlay')) return { status: 200, body: { rows: [{ provider: 'a', model: 'b' }], total: 1 } };
    return { status: 200, body: { roles: config } };
  }, async (calls) => {
    const roles = await mod.getRoles();
    assert.equal(roles.ok, true);
    if (roles.ok) assert.deepEqual(roles.value, config);
    const preview = await mod.getRolesPreview();
    assert.equal(preview.ok, true);
    if (preview.ok) assert.equal(preview.value.roles[0]?.active, 'a/b');
    const models = await mod.getDiscoveryModels();
    assert.equal(models.ok, true);
    if (models.ok) assert.deepEqual(models.value.agents?.[0]?.models, ['a/b']);
    const overlay = await mod.getOverlayEntries();
    assert.equal(overlay.ok, true);
    if (overlay.ok) assert.equal(overlay.value[0]?.model, 'b');
    const put = await mod.putRoles({ roles: config });
    assert.equal(put.ok, true);
    const putCall = calls.find((c) => c.url === '/v1/roles' && c.init?.method === 'PUT');
    assert.deepEqual(JSON.parse(String(putCall?.init?.body)), { roles: config });
  });
});

test('putRoles surfaces the verbatim server refusal (scenario: Human-only refusal is shown, draft kept)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 403, body: { error: { code: 'insufficient-scope', message: 'principal "bot" (remote) may not change account or policy state' } } }), async () => {
    const result = await mod.putRoles({ roles: { version: 1, assignments: [] } });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.match(result.serverMessage ?? '', /may not change account or policy state/);
      assert.equal(result.failure.kind, 'not-admitted');
    }
  });
});

test('recipes client hits the routes with exact plan/apply/import bodies (M10-04)', async () => {
  const mod = await import('../src/api.ts');
  const plan = { planId: 'p1', recipeId: 'free-student', changes: [], missing: [], unverifiedFree: [] };
  await withFetch((url) => {
    if (url.startsWith('/v1/recipes?')) return { status: 200, body: { rows: [{ id: 'free-student', name: 'Free student', tagline: 't', audience: 'student', costClass: 'free', evidenceDate: '2026-12-11' }], total: 1 } };
    if (url === '/v1/recipes/free-student') return { status: 200, body: { recipe: { id: 'free-student', description: 'd', requires: [], config: {}, roles: {}, overlayEntries: [] } } };
    if (url.endsWith('/plan')) return { status: 200, body: { plan } };
    if (url.endsWith('/apply')) return { status: 200, body: { applied: plan } };
    if (url === '/v1/recipes/import') return { status: 200, body: { recipe: { id: 'mine' } } };
    return { status: 404, body: { error: { code: 'not-found', message: 'nope' } } };
  }, async (calls) => {
    const list = await mod.listRecipes();
    assert.equal(list.ok, true);
    if (list.ok) assert.equal(list.value.rows[0]?.id, 'free-student');
    const detail = await mod.getRecipe('free-student');
    assert.equal(detail.ok, true);
    if (detail.ok) assert.equal(detail.value.description, 'd');
    const planned = await mod.planRecipe('free-student');
    assert.equal(planned.ok, true);
    if (planned.ok) assert.equal(planned.value.planId, 'p1');
    const planCall = calls.find((c) => c.url.endsWith('/plan'));
    assert.equal(planCall?.init?.method, 'POST');
    const applied = await mod.applyRecipe('free-student', { planId: 'p1', confirmOverlay: false });
    assert.equal(applied.ok, true);
    const applyCall = calls.find((c) => c.url.endsWith('/apply'));
    assert.deepEqual(JSON.parse(String(applyCall?.init?.body)), { planId: 'p1', confirmOverlay: false });
    const imported = await mod.importRecipe({ id: 'mine' });
    assert.equal(imported.ok, true);
    const importCall = calls.find((c) => c.url === '/v1/recipes/import');
    assert.deepEqual(JSON.parse(String(importCall?.init?.body)), { recipe: { id: 'mine' } });
  });
});

test('getLicences maps the 501 (no notices) case to a classified failure (scenario: Missing notices file is explicit, not fabricated)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 501, body: { error: { code: 'not-implemented', message: 'licences unavailable' } } }), async () => {
    const result = await mod.getLicences();
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.failure.kind, 'error');
  });
});

// --- Vault client (M10-05, DW-006; ADR-041/018/033): exact request
// shapes over a stubbed fetch; the secret travels once, in the body.

test('getVaultStatus reads the backend status (scenario: Status names the detected backend)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { backend: 'secret-service', detail: 'libsecret ok', locked: false } }), async (calls) => {
    const result = await mod.getVaultStatus();
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value.backend, 'secret-service');
    assert.equal(calls[0]?.url, '/v1/vault/status');
  });
});

test('listVaultKeys reads metadata rows (scenario: List returns metadata for every key)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { rows: [{ id: 'k1', fingerprint: '…a9F2' }], total: 1 } }), async (calls) => {
    const result = await mod.listVaultKeys();
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value.rows.length, 1);
    assert.equal(calls[0]?.url, '/v1/vault/keys?limit=100&offset=0');
  });
});

test('postVaultKey sends exactly one POST carrying the secret once (scenario: Add sends the secret once and shows last-4 only)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 201, body: { key: { id: 'k1', fingerprint: '…a9F2' } } }), async (calls) => {
    const result = await mod.postVaultKey({ provider: 'openai', label: 'main', secret: 'sk-1' });
    assert.equal(result.ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, '/v1/vault/keys');
    assert.equal(calls[0]?.init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { provider: 'openai', label: 'main', secret: 'sk-1' });
  });
});

test('postVaultKeyCommand verify sends exactly the verify command, no secret (scenario: Verify sends the key command without a secret)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { key: { id: 'k1' }, result: { ok: null, detail: 'connection test not available yet' } } }), async (calls) => {
    const result = await mod.postVaultKeyCommand('k1', { command: 'verify' });
    assert.equal(result.ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, '/v1/vault/keys/k1/commands');
    assert.equal(calls[0]?.init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { command: 'verify' });
  });
});

test('deleteVaultKey sends one DELETE with no body (scenario: Remove requires confirmation before DELETE)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { removed: true } }), async (calls) => {
    const result = await mod.deleteVaultKey('k1');
    assert.equal(result.ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, '/v1/vault/keys/k1');
    assert.equal(calls[0]?.init?.method, 'DELETE');
    assert.equal(calls[0]?.init?.body, undefined);
  });
});

test('postVaultExport sends the passphrase and returns the bundle (scenario: Export requires the passphrase and shows the bundle)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { file: 'bundle-1' } }), async (calls) => {
    const result = await mod.postVaultExport('pw-1');
    assert.equal(result.ok, true);
    assert.equal(calls[0]?.url, '/v1/vault/export');
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { passphrase: 'pw-1' });
  });
});

test('postVaultImport sends file and passphrase (scenario: Export then import round-trips a key)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { imported: 1, skipped: 0 } }), async (calls) => {
    const result = await mod.postVaultImport('bundle-1', 'pw-1');
    assert.equal(result.ok, true);
    if (result.ok) assert.deepEqual(result.value, { imported: 1, skipped: 0 });
    assert.equal(calls[0]?.url, '/v1/vault/import');
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { file: 'bundle-1', passphrase: 'pw-1' });
  });
});

test('a vault refusal surfaces the server message via the envelope (scenario: Remote principal cannot mutate the vault)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 403, body: { error: { code: 'insufficient-scope', message: 'a human principal at the local CLI/TUI/UI is required to change vault state' } } }), async () => {
    const result = await mod.postVaultKey({ provider: 'openai', label: 'main', secret: 'sk-1' });
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.failure.message, /devweft ui|Not admitted/);
  });
});

// --- Setup wizard client (M10-03, DW-003/DW-006; ADR-041/042): exact
// request shapes over a stubbed fetch; the secret travels once.

// --- Project registration client (m12-web-project-registration task
// 1.1, DW-003; ADR-019/041): existing local-scope POST /v1/projects.
// The shell selects only the controller-confirmed canonical row;
// refusals and malformed successes never select.

test('registerProject sends exactly one POST with the trimmed body and returns the canonical row (scenario: First web project is registered)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(
    () => ({
      status: 201,
      body: { project: { id: 'alpha', repositoryPath: '/canonical/alpha', targetBranch: 'main', createdAt: 1765401600000 } },
    }),
    async (calls) => {
      const result = await mod.registerProject({ id: ' alpha ', repositoryPath: ' /canonical/alpha ', targetBranch: '' });
      assert.equal(result.ok, true);
      if (result.ok) {
        assert.equal(result.value.id, 'alpha');
        assert.equal(result.value.repositoryPath, '/canonical/alpha');
        assert.equal(result.value.targetBranch, 'main');
      }
      assert.equal(calls.length, 1);
      assert.equal(calls[0]?.url, '/v1/projects');
      assert.equal(calls[0]?.init?.method, 'POST');
      // Empty branch omitted — the controller defaults it to main.
      assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { id: 'alpha', repositoryPath: '/canonical/alpha' });
    },
  );
});

test('registerProject carries an explicit target branch when given', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(
    () => ({
      status: 201,
      body: { project: { id: 'beta', repositoryPath: '/tmp/beta', targetBranch: 'develop', createdAt: 1765401600000 } },
    }),
    async (calls) => {
      const result = await mod.registerProject({ id: 'beta', repositoryPath: '/tmp/beta', targetBranch: 'develop' });
      assert.equal(result.ok, true);
      assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {
        id: 'beta',
        repositoryPath: '/tmp/beta',
        targetBranch: 'develop',
      });
    },
  );
});

test('registerProject surfaces a duplicate refusal verbatim and selects nothing (scenario: Registration is refused)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(
    () => ({ status: 409, body: { error: { code: 'duplicate-project', message: 'project "alpha" is already registered' } } }),
    async () => {
      const result = await mod.registerProject({ id: 'alpha', repositoryPath: '/tmp/alpha', targetBranch: '' });
      assert.equal(result.ok, false);
      if (!result.ok) {
        assert.match(result.serverMessage ?? '', /already registered/);
        assert.equal(result.failure.kind, 'error');
      }
    },
  );
});

test('registerProject surfaces a scope refusal as not-admitted (scenario: Registration is refused)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(
    () => ({ status: 403, body: { error: { code: 'insufficient-scope', message: 'a human principal at the local CLI/TUI/UI is required' } } }),
    async () => {
      const result = await mod.registerProject({ id: 'alpha', repositoryPath: '/tmp/alpha', targetBranch: '' });
      assert.equal(result.ok, false);
      if (!result.ok) {
        assert.equal(result.failure.kind, 'not-admitted');
        assert.match(result.serverMessage ?? '', /human principal/);
      }
    },
  );
});

test('registerProject refuses a malformed success body instead of selecting it', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(
    () => ({ status: 201, body: { project: { id: 'alpha' } } }),
    async () => {
      const result = await mod.registerProject({ id: 'alpha', repositoryPath: '/tmp/alpha', targetBranch: '' });
      assert.equal(result.ok, false);
      if (!result.ok) assert.match(result.failure.message, /without a confirmed project/);
    },
  );
});

test('registerProject refuses an out-of-range createdAt without throwing and selects nothing (review correction)', async () => {
  // A finite createdAt outside the Date range (1e20) made
  // toISOString() throw RangeError before the guard; the malformed
  // 2xx must surface as an explicit failure instead.
  const mod = await import('../src/api.ts');
  await withFetch(
    () => ({
      status: 201,
      body: { project: { id: 'alpha', repositoryPath: '/tmp/alpha', targetBranch: 'main', createdAt: 1e20 } },
    }),
    async () => {
      const result = await mod.registerProject({ id: 'alpha', repositoryPath: '/tmp/alpha', targetBranch: '' });
      assert.equal(result.ok, false);
      if (!result.ok) assert.match(result.failure.message, /without a confirmed project/);
    },
  );
});

test('discovery reads and refreshes through the setup routes (scenario: Rescan button rescans discovery)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { scannedAt: 't', agents: [], gateways: [], localServers: [], envKeys: [], device: { cpuCores: 1, memoryGb: 1, gpu: null, recommendedWorkers: 1 } } }), async (calls) => {
    const got = await mod.getDiscovery();
    assert.equal(got.ok, true);
    assert.equal(calls[0]?.url, '/v1/setup/discovery');
    const refreshed = await mod.refreshDiscovery();
    assert.equal(refreshed.ok, true);
    assert.equal(calls[1]?.url, '/v1/setup/discovery/refresh');
    assert.equal(calls[1]?.init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(calls[1]?.init?.body)), {});
  });
});

test('recipe plan/apply send the exact bodies (scenario: Apply is sent only after explicit confirmation with the planned ids)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch((url) => url.endsWith('/plan')
    ? { status: 200, body: { plan: { planId: 'plan-9', recipeId: 'free-student', changes: [], missing: [], unverifiedFree: [] } } }
    : { status: 200, body: { applied: { planId: 'plan-9', recipeId: 'free-student', changes: [], missing: [], unverifiedFree: [] } } }, async (calls) => {
    const planned = await mod.planRecipe('free-student');
    assert.equal(planned.ok, true);
    if (planned.ok) assert.equal(planned.value.planId, 'plan-9');
    assert.equal(calls[0]?.url, '/v1/recipes/free-student/plan');
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {});
    const applied = await mod.applyRecipe('free-student', { planId: 'plan-9', confirmOverlay: true });
    assert.equal(applied.ok, true);
    assert.equal(calls[1]?.url, '/v1/recipes/free-student/apply');
    assert.deepEqual(JSON.parse(String(calls[1]?.init?.body)), { planId: 'plan-9', confirmOverlay: true });
  });
});

test('vault key add sends the secret once to the vault route (scenario: Key is sent once and shown as last-4 only)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { key: { id: 'key-1', provider: 'omniroute', label: 'OmniRoute', account: null, fingerprint: '…a9F2' } } }), async (calls) => {
    const result = await mod.addVaultKey({ provider: 'omniroute', label: 'OmniRoute', secret: 'sk-test-only' });
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value.fingerprint, '…a9F2');
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, '/v1/vault/keys');
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { provider: 'omniroute', label: 'OmniRoute', secret: 'sk-test-only' });
  });
});

test('provider test, plugin install, roles preview and overlay hit their routes (scenario: Confirmed install shows the commands that ran)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch((url) => {
    if (url.includes('/providers/')) return { status: 200, body: { ok: true, latencyMs: 5, detail: '1 model listed', checkedAt: 't' } };
    if (url.includes('/install')) return { status: 200, body: { ok: true, detail: 'Installed', commands: [['claude', 'plugin', 'install', 'x']] } };
    if (url.includes('/roles/preview')) return { status: 200, body: { preview: { computedAt: 't', roles: [] } } };
    return { status: 200, body: { rows: [{ provider: 'omniroute', model: 'm', access: 'free-tier' }], total: 1 } };
  }, async (calls) => {
    const tested = await mod.testProvider('omniroute', { keyId: 'key-1' });
    assert.equal(tested.ok, true);
    assert.equal(calls[0]?.url, '/v1/providers/omniroute/test');
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { keyId: 'key-1' });
    const installed = await mod.installAgentPlugin('tokeneconomizer', { agent: 'claude-code', confirm: true });
    assert.equal(installed.ok, true);
    assert.equal(calls[1]?.url, '/v1/setup/plugins/tokeneconomizer/install');
    assert.deepEqual(JSON.parse(String(calls[1]?.init?.body)), { agent: 'claude-code', confirm: true });
    const preview = await mod.getRolesPreview();
    assert.equal(preview.ok, true);
    assert.equal(calls[2]?.url, '/v1/roles/preview');
    const overlay = await mod.listOverlay();
    assert.equal(overlay.ok, true);
    if (overlay.ok) assert.equal(overlay.value.rows[0]?.provider, 'omniroute');
    assert.equal(calls[3]?.url, '/v1/overlay?limit=100&offset=0');
  });
});

test('auto-integrate calls and review outcome parsing', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { enabled: true } }), async (calls) => {
    await mod.getAutoIntegrate('p1');
    await mod.setAutoIntegrate('p1', true);
    await mod.setAutoIntegrate('p1', false);
    assert.deepEqual(calls.map((c) => c.url.replace(/^.*\/v1/, '/v1')), ['/v1/projects/p1/auto-integrate', '/v1/projects/p1/auto-integrate/enable', '/v1/projects/p1/auto-integrate/disable']);
  });
  for (const autoIntegration of [{ status: 'integrated', mergeSha: 'abc' }, { status: 'refused', message: 'no' }]) {
    await withFetch(() => ({ status: 200, body: { task: { id: 't1', projectId: 'p1', status: 'reviewed' }, autoIntegration } }), async () => {
      const r = await mod.postTaskCommand('t1', { command: 'review', verdict: 'pass' });
      assert.deepEqual(r.ok && r.value.autoIntegration, autoIntegration);
    });
  }
});
