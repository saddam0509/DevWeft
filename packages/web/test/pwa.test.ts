// Installable web app (ADR-046): the service worker never touches `/v1/`,
// and the build ships a manifest plus a worker with a real precache list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { swPolicy, swSource } from '../src/sw-policy.ts';

const ORIGIN = 'https://host.example';
const policy = (method: string, path: string, mode = 'cors') => swPolicy(method, new URL(path, ORIGIN).href, mode, ORIGIN);

test('sw fetch policy: API, non-GET and cross-origin bypass; assets cache-first; navigation network-first', () => {
  assert.equal(policy('GET', '/v1/tasks'), 'bypass');
  assert.equal(policy('GET', '/v1/export', 'navigate'), 'bypass');
  assert.equal(policy('POST', '/assets/index-abc.js'), 'bypass');
  assert.equal(policy('POST', '/', 'navigate'), 'bypass');
  assert.equal(policy('GET', 'https://other.example/assets/index-abc.js'), 'bypass');
  assert.equal(policy('GET', '/assets/index-abc.js'), 'cache-first');
  assert.equal(policy('GET', '/tasks', 'navigate'), 'network-first');
});

test('generated sw drops old caches and leaves API requests to the network', async () => {
  const handlers: Record<string, (event: unknown) => void> = {};
  const deleted: string[] = [];
  const self = {
    location: { origin: ORIGIN },
    clients: { claim: async () => {} },
    addEventListener: (type: string, fn: (event: unknown) => void) => { handlers[type] = fn; },
  };
  const caches = {
    keys: async () => ['devweft-shell-old', 'devweft-shell-new'],
    delete: async (key: string) => { deleted.push(key); return true; },
  };
  new Function('self', 'caches', swSource('new', ['/assets/a.js']))(self, caches);
  let done: Promise<unknown> | undefined;
  handlers.activate?.({ waitUntil: (p: Promise<unknown>) => { done = p; } });
  await done;
  assert.deepEqual(deleted, ['devweft-shell-old']);
  handlers.fetch?.({
    request: { method: 'GET', url: `${ORIGIN}/v1/tasks`, mode: 'cors' },
    respondWith: () => assert.fail('API request intercepted'),
  });
});

const dist = fileURLToPath(new URL('../dist/', import.meta.url));

test('build output carries the manifest and a service worker with a precache list', { skip: !existsSync(`${dist}index.html`) && 'no dist: run web:build' }, () => {
  const manifest = JSON.parse(readFileSync(`${dist}manifest.webmanifest`, 'utf8')) as { display: string; icons: { src: string }[] };
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) assert.ok(existsSync(`${dist}${icon.src.slice(1)}`), icon.src);
  const match = /^const PRECACHE = (.*);$/m.exec(readFileSync(`${dist}sw.js`, 'utf8'));
  const precache = JSON.parse(match?.[1] ?? '[]') as string[];
  assert.equal(precache[0], '/');
  assert.ok(precache.length > 1);
  for (const path of precache.slice(1)) assert.ok(existsSync(`${dist}${path.slice(1)}`), path);
});
