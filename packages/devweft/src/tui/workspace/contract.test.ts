// TUI-01 contract test: the real `GET /v1/tasks/:id/conversation` route and
// the TUI parser must agree on the wire shape (`rows`, TaskConversationBody).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../../store/index.ts';
import { createApiServer, requireBearerToken } from '../../api/index.ts';
import { parseConversation } from '../conversation.ts';

function get(port: number, path: string, token: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method: 'GET', path, headers: { host: `127.0.0.1:${port}`, authorization: `Bearer ${token}` } }, (res) => {
      let d = '';
      res.on('data', (c: Buffer) => { d += c.toString('utf8'); });
      res.on('end', () => resolve(JSON.parse(d)));
    });
    req.on('error', reject);
    req.end();
  });
}

test('conversation contract: the real route body parses in the TUI (rows, not entries)', async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-tui-contract-'));
  const tokenFile = join(root, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(root, 'devweft.db'));
  store.addProject({ id: 'p', repositoryPath: root, targetBranch: 'main' });
  store.insertTask({ id: 't1', projectId: 'p', status: 'running' });
  store.appendEvent({ projectId: 'p', taskId: 't1', kind: 'transition', actor: 'controller', payload: { from: 'ready', to: 'running' } });
  const server = createApiServer({ store, tokenFile });
  const { port } = await server.listen();
  try {
    const body = await get(port, '/v1/tasks/t1/conversation', token);
    const parsed = parseConversation(body);
    assert.notEqual(parsed, null, 'TUI parser must accept the route body');
    assert.equal(parsed?.length, 1);
    assert.equal(parsed?.[0]?.kind, 'transition');
    assert.equal(parsed?.[0]?.text, 'ready -> running');
  } finally {
    await server.close();
    store.close();
    rmSync(root, { recursive: true, force: true });
  }
});
