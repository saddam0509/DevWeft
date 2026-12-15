// R-N02: GET /v1/projects/:id/leadership carries additive
// acquiredAt/renewedAt/history (DW-007/DW-010; ADR-018). History:
// newest-first, default 20, ?limit capped at 50 (web-ui-consistency
// 3.15: explicit limit/offset pages newest-first with the true
// historyTotal; no params keeps the 20-row default), entries
// {at, event, holder, epoch, reason} from stored events only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import { createApiServer, requireBearerToken, type ApiServer } from './index.ts';

interface Resp { status: number; body: string }

function request(port: number, method: string, path: string, token?: string): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1', port, method, path,
        headers: {
          host: `127.0.0.1:${port}`,
          ...(token !== undefined ? { authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: data }));
      },
    );
    req.on('error', reject);
    req.end();
  });
}

async function withServer(fn: (ctx: { store: ReturnType<typeof openStore>; port: number; token: string }) => Promise<void>): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-lead-'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(dir, 'devweft.db'));
  const server: ApiServer = createApiServer({ store, tokenFile });
  const { port } = await server.listen();
  try {
    await fn({ store, port, token });
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

interface HistoryEntry {
  at: number; event: string; holder: string | null; epoch: number | null;
  reason: string | null; fromHolder?: string | null; toHolder?: string | null;
}

test('leadership read carries lease times and newest-first history (scenario: Extended read is additive)', async () => {
  await withServer(async ({ store, port, token }) => {
    store.setLeadershipConfig({ projectId: 'p1', candidateIds: ['a/x/1', 'b/y/2'] });
    const lease = store.acquireLeadershipLease({ projectId: 'p1', holder: 'a/x/1', ttlMs: 60_000 });
    assert.ok(lease);
    store.appendEvent({ projectId: 'p1', kind: 'leadership.acquired', actor: 'scheduler', payload: { holder: 'a/x/1', token: lease.token, reason: 'acquired', raw: 'never-ride-along' } });
    store.appendEvent({ projectId: 'p1', kind: 'leadership.transferred', actor: 'scheduler', payload: { fromHolder: 'a/x/1', toHolder: 'b/y/2', toToken: lease.token + 1, reason: 'ineligible' } });
    store.appendEvent({ projectId: 'p1', kind: 'transition', actor: 'scheduler', payload: { to: 'running' } });

    const res = await request(port, 'GET', '/v1/projects/p1/leadership', token);
    assert.equal(res.status, 200);
    const body = JSON.parse(res.body) as {
      projectId: string; candidateIds: string[] | null; holder: string | null; token: number;
      acquiredAt: number | null; renewedAt: number | null;
      history: HistoryEntry[];
    };
    assert.equal(body.projectId, 'p1');
    assert.deepEqual(body.candidateIds, ['a/x/1', 'b/y/2']);
    assert.equal(body.holder, 'a/x/1');
    assert.equal(body.acquiredAt, lease.acquiredAt);
    assert.equal(typeof body.renewedAt, 'number');
    // Newest first; non-leadership events excluded; raw payload absent.
    assert.equal(body.history.length, 2);
    assert.equal(body.history[0]?.event, 'leadership.transferred');
    assert.equal(body.history[0]?.fromHolder, 'a/x/1');
    assert.equal(body.history[0]?.toHolder, 'b/y/2');
    assert.equal(body.history[0]?.epoch, lease.token + 1);
    assert.equal(body.history[0]?.reason, 'ineligible');
    assert.equal(body.history[1]?.event, 'leadership.acquired');
    assert.equal(body.history[1]?.holder, 'a/x/1');
    assert.equal(body.history[1]?.epoch, lease.token);
    assert.ok(!('raw' in (body.history[1] ?? {})));
    assert.ok(!res.body.includes('never-ride-along'));
  });
});

test('leadership read history default limit is 20 and ?limit caps at 50 (scenario: History is bounded newest-first)', async () => {
  await withServer(async ({ store, port, token }) => {
    store.setLeadershipConfig({ projectId: 'p1', candidateIds: ['a/x/1'] });
    for (let i = 0; i < 60; i++) {
      store.appendEvent({
        projectId: 'p1', kind: 'leadership.acquired', actor: 'scheduler',
        payload: { holder: `a/x/${i}`, token: i + 1, reason: `r${i}` },
      });
    }
    const def = JSON.parse((await request(port, 'GET', '/v1/projects/p1/leadership', token)).body) as { history: HistoryEntry[]; historyTotal: number };
    assert.equal(def.history.length, 20);
    assert.equal(def.historyTotal, 60);
    assert.equal(def.history[0]?.holder, 'a/x/59');
    assert.equal(def.history[19]?.holder, 'a/x/40');
    const capped = JSON.parse((await request(port, 'GET', '/v1/projects/p1/leadership?limit=500', token)).body) as { history: HistoryEntry[] };
    assert.equal(capped.history.length, 50);
    assert.equal(capped.history[0]?.holder, 'a/x/59');
    assert.equal(capped.history[49]?.holder, 'a/x/10');
    const small = JSON.parse((await request(port, 'GET', '/v1/projects/p1/leadership?limit=2', token)).body) as { history: HistoryEntry[]; historyTotal: number };
    assert.deepEqual(small.history.map((h) => h.holder), ['a/x/59', 'a/x/58']);
    assert.equal(small.historyTotal, 60);
    // web-ui-consistency 3.15: explicit offset pages newest-first; an
    // offset at/past the end returns an empty page with the true total.
    const page = JSON.parse((await request(port, 'GET', '/v1/projects/p1/leadership?limit=2&offset=2', token)).body) as { history: HistoryEntry[]; historyTotal: number };
    assert.deepEqual(page.history.map((h) => h.holder), ['a/x/57', 'a/x/56']);
    assert.equal(page.historyTotal, 60);
    const pastEnd = JSON.parse((await request(port, 'GET', '/v1/projects/p1/leadership?offset=60', token)).body) as { history: HistoryEntry[]; historyTotal: number };
    assert.deepEqual(pastEnd.history, []);
    assert.equal(pastEnd.historyTotal, 60);
    // Invalid limit falls back to the default rather than erroring.
    const invalid = JSON.parse((await request(port, 'GET', '/v1/projects/p1/leadership?limit=nope', token)).body) as { history: HistoryEntry[] };
    assert.equal(invalid.history.length, 20);
    // Malformed offset, unlike limit, is refused in the error envelope
    // (web-ui-consistency review R-U01d): non-numeric, negative and
    // fractional values all answer 400 bad-request.
    for (const raw of ['offset=nope', 'offset=-1', 'offset=2.5']) {
      const bad = await request(port, 'GET', `/v1/projects/p1/leadership?${raw}`, token);
      assert.equal(bad.status, 400, `${raw}: ${bad.body}`);
      const envelope = JSON.parse(bad.body) as { error?: { code?: string; message?: string } };
      assert.equal(envelope.error?.code, 'bad-request', `${raw}: ${bad.body}`);
      assert.match(envelope.error?.message ?? '', /invalid offset/, `${raw}: ${bad.body}`);
    }
    // offset=0 explicitly is page one, not a refusal.
    const firstPage = JSON.parse((await request(port, 'GET', '/v1/projects/p1/leadership?limit=2&offset=0', token)).body) as { history: HistoryEntry[]; historyTotal: number };
    assert.deepEqual(firstPage.history.map((h) => h.holder), ['a/x/59', 'a/x/58']);
    assert.equal(firstPage.historyTotal, 60);
  });
});

test('leadership read with no stored config is automatic mode with empty history', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, 'GET', '/v1/projects/ghost/leadership', token);
    assert.equal(res.status, 200);
    const body = JSON.parse(res.body) as { candidateIds: string[] | null; acquiredAt: number | null; history: unknown[] };
    assert.equal(body.candidateIds, null);
    assert.equal(body.acquiredAt, null);
    assert.deepEqual(body.history, []);
  });
});
