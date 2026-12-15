// R-U02b + R-U01b integration: the global-search seam serves the
// provider/agent REGISTRY rows (id/display-name match, kind/state/
// level detail) — never task leases, never account/catalogue ids, and
// never a command argv or base URL (path- or name-only rows).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import { loadConfig } from '../config/index.ts';
import { openStore } from '../store/index.ts';
import { ServeHandler } from './serve.ts';

test('global-search seam returns registry provider/agent rows without argv or baseUrl leakage', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-search-registry-'));
  const store = openStore(join(dir, 'devweft.db'));
  try {
    const roots = Platform.paths({ home: dir });
    const config = loadConfig({ userFile: join(roots.config, 'config.json') });
    const handler = new ServeHandler(store, config, 'cli', roots.data);
    const seam = handler.globalSearchSeam();

    store.insertProvider({ id: 'acme', kind: 'custom', displayName: 'Acme Endpoint', baseUrl: 'https://api.acme.example/v1' });
    store.insertProvider({ id: 'beta', kind: 'known', displayName: null, baseUrl: 'https://beta.example/v1', enabled: false });
    store.insertAgent({ id: 'opencode', kind: 'discovered', displayName: null, command: ['/usr/bin/opencode'], sandboxLevel: 'L1', enabled: true });
    store.insertAgent({ id: 'my-cli', kind: 'custom-cli', displayName: 'Mine', command: ['/usr/local/bin/my-cli', 'run'], sandboxLevel: 'L0', enabled: false });
    // A leased task must NOT surface as an "agent" search row any more.
    store.addProject({ id: 'p1', repositoryPath: dir, targetBranch: 'main' });
    store.insertTask({
      id: 't-acme', projectId: 'p1', status: 'leased', attempt: 1,
      title: 'Acme leased task', objective: 'x',
    } as never);

    const providers = seam.providers({ query: 'acme', limit: 20 });
    assert.equal(providers.length, 1);
    assert.equal(providers[0]?.id, 'acme');
    assert.equal(providers[0]?.name, 'Acme Endpoint');
    assert.equal(providers[0]?.detail, 'custom · enabled');
    const allProviders = seam.providers({ query: 'a', limit: 20 });
    assert.deepEqual(allProviders.map((r) => r.id), ['acme', 'beta']);
    assert.equal(allProviders[1]?.detail, 'known · disabled');
    assert.ok(!JSON.stringify(allProviders).includes('api.acme.example'), 'no baseUrl leakage');

    const agents = seam.agents({ projectId: 'p1', query: 'cli', limit: 20 });
    assert.equal(agents.length, 1);
    assert.equal(agents[0]?.id, 'my-cli');
    assert.equal(agents[0]?.name, 'Mine');
    assert.equal(agents[0]?.detail, 'custom-cli · disabled · L0');
    const allAgents = seam.agents({ projectId: 'p1', query: '', limit: 20 });
    assert.deepEqual(allAgents.map((r) => r.id), ['my-cli', 'opencode'], 'store order (by id)');
    assert.equal(allAgents[1]?.detail, 'discovered · enabled · L1');
    const wire = JSON.stringify(allAgents);
    assert.ok(!wire.includes('/usr/bin/opencode') && !wire.includes('/usr/local/bin/my-cli'), 'no argv leakage');
    assert.ok(!wire.includes('t-acme'), 'leased tasks are not agent rows');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
