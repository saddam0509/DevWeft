// Remote access gate (ADR-027): loopback-only listener behind a user-chosen private network/proxy;
// explicit remote host allowlist, pairing codes, scoped + revocable + expiring remote sessions.
// Usage: node remote_gate.mjs   (MUTANT=allowhost|bearerremote|scope|revoke|https|secure|expiry)
import http from 'node:http';
import os from 'node:os';
import { createHash, randomBytes } from 'node:crypto';

const M = process.env.MUTANT || '';
const sha = (s) => createHash('sha256').update(s).digest('hex');
let clock = Date.now();
const now = () => clock;

function controller({ remoteHosts = [] } = {}) {
  const token = randomBytes(24).toString('base64url');
  let port;
  const local = () => new Set([`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`]);
  const remote = new Set(remoteHosts);
  const codes = new Map(); // sha(code) -> expiry
  const sessions = new Map(); // sha(id) -> { scopes, exp, streams:Set }
  const TTL_CODE = 5 * 60e3, TTL_REMOTE = 12 * 3600e3;

  function admit(req) {
    const host = req.headers.host ?? '';
    const isLocal = local().has(host), isRemote = remote.has(host) || (M === 'allowhost' && !isLocal);
    if (!isLocal && !isRemote) return { code: 403, why: 'host' };
    const origin = req.headers.origin;
    const okOrigins = isLocal ? [...local()].map((h) => `http://${h}`) : [`https://${host}`, ...(M === 'https' ? [`http://${host}`] : [])];
    if (origin !== undefined && !okOrigins.includes(origin)) return { code: 403, why: 'origin' };
    if (req.headers.authorization === `Bearer ${token}`) {
      if (isRemote && M !== 'bearerremote') return { code: 403, why: 'bearer-remote' };
      return { who: 'local', scopes: ['read', 'approve', 'terminal', 'admin'] };
    }
    const sid = /(?:^|;\s*)__Host-dw_remote=([A-Za-z0-9_-]+)/.exec(req.headers.cookie ?? '')?.[1];
    const s = sid && sessions.get(sha(sid));
    if (!s || !isRemote) return { code: 401, why: 'auth' };
    if (s.exp <= now() && M !== 'expiry') { sessions.delete(sha(sid)); return { code: 401, why: 'expired' }; }
    if (req.method !== 'GET' && origin === undefined) return { code: 403, why: 'csrf' };
    return { who: 'remote', key: sha(sid), s, scopes: s.scopes };
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/pair' && req.method === 'GET') { // redeem on the remote host
      if (!remote.has(req.headers.host ?? '')) return res.writeHead(403).end();
      const k = sha(url.searchParams.get('code') ?? '');
      const exp = codes.get(k); codes.delete(k);
      if (!exp || exp <= now()) return res.writeHead(401).end();
      const id = randomBytes(24).toString('base64url');
      sessions.set(sha(id), { scopes: ['read', 'approve'], exp: now() + TTL_REMOTE, streams: new Set() });
      const attrs = M === 'secure' ? 'HttpOnly; SameSite=Strict; Path=/' : 'Secure; HttpOnly; SameSite=Strict; Path=/';
      return res.writeHead(303, { location: '/', 'set-cookie': `__Host-dw_remote=${id}; ${attrs}` }).end();
    }
    const a = admit(req);
    if (a.code) return res.writeHead(a.code, { 'x-why': a.why }).end();
    const need = { '/api/status': 'read', '/api/events': 'read', '/api/approve': 'approve', '/api/terminal': 'terminal', '/api/pair-code': 'admin', '/api/revoke': 'admin' }[url.pathname];
    if (!need || !(a.scopes.includes(need) || (M === 'scope' && need === 'terminal'))) return res.writeHead(403, { 'x-why': 'scope' }).end();
    if (url.pathname === '/api/pair-code') { const c = randomBytes(9).toString('base64url'); codes.set(sha(c), now() + TTL_CODE); return res.end(c); }
    if (url.pathname === '/api/revoke') {
      for (const [k, s] of sessions) { if (M !== 'revoke') for (const r of s.streams) r.end(); sessions.delete(k); }
      return res.end('revoked');
    }
    if (url.pathname === '/api/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream' }); res.flushHeaders(); res.write('data: hello\n\n');
      a.s?.streams.add(res); req.on('close', () => a.s?.streams.delete(res)); return;
    }
    res.end(url.pathname);
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => { port = server.address().port; r({ server, token, port }); }));
}

const req = (port, method, path, headers = {}, opts = {}) => new Promise((res) => {
  const r = http.request({ host: opts.address ?? '127.0.0.1', port, method, path, headers, timeout: 1500 }, (x) => {
    let b = ''; x.on('data', (c) => (b += c)); x.on('end', () => res({ status: x.statusCode, body: b, headers: x.headers }));
  });
  r.on('error', (e) => res({ status: 0, err: e.code })); r.on('timeout', () => { r.destroy(); res({ status: 0, err: 'timeout' }); }); r.end();
});

const results = [];
const check = (n, ok, info = '') => results.push([n, !!ok, info]);
const R = 'devbox.example-tailnet.ts.net';

// Default config: no remote hosts.
{
  const { server, token, port } = await controller();
  const bearer = { authorization: `Bearer ${token}` };
  const h1 = await req(port, 'GET', '/api/status', { ...bearer, host: R });
  check('remote Host refused by default (host rule), even with bearer', h1.status === 403 && h1.headers['x-why'] === 'host', h1.headers['x-why']);
  const h2 = await req(port, 'GET', '/api/status', { ...bearer, host: 'localhost:9000' });
  check('SSH forward on a different local port refused by default (host rule)', h2.status === 403 && h2.headers['x-why'] === 'host');
  check('SSH forward on the same port admitted', (await req(port, 'GET', '/api/status', { ...bearer, host: `localhost:${port}` })).status === 200);
  const lan = Object.values(os.networkInterfaces()).flat().find((i) => i && i.family === 'IPv4' && !i.internal)?.address;
  const viaLan = lan ? await req(port, 'GET', '/api/status', { ...bearer, host: `127.0.0.1:${port}` }, { address: lan }) : { status: 0, err: 'no-lan' };
  check('listener not reachable on LAN address', viaLan.status === 0, `${lan ?? 'none'}: ${viaLan.err}`);
  server.close();
}

// Remote host configured (as when a private proxy such as Tailscale Serve forwards with its own Host).
{
  const { server, token, port } = await controller({ remoteHosts: [R] });
  const L = { host: `127.0.0.1:${port}` }, bearer = { authorization: `Bearer ${token}` };
  check('configured remote host still needs auth', (await req(port, 'GET', '/api/status', { host: R })).status === 401);
  check('bearer token not accepted through remote host', (await req(port, 'GET', '/api/status', { ...bearer, host: R })).status === 403);
  check('pairing code only issued locally', (await req(port, 'POST', '/api/pair-code', { ...bearer, host: R, origin: `https://${R}` })).status === 403);
  const code = (await req(port, 'POST', '/api/pair-code', { ...bearer, ...L })).body;
  const p1 = await req(port, 'GET', `/pair?code=${code}`, { host: R });
  const sc = String(p1.headers['set-cookie'] ?? '');
  check('pairing sets __Host- Secure HttpOnly Strict cookie', p1.status === 303 && /^__Host-/.test(sc) && /Secure/.test(sc) && /HttpOnly/.test(sc) && /SameSite=Strict/.test(sc));
  check('pairing code single use', (await req(port, 'GET', `/pair?code=${code}`, { host: R })).status === 401);
  const code2 = (await req(port, 'POST', '/api/pair-code', { ...bearer, ...L })).body; clock += 6 * 60e3;
  check('expired pairing code refused', (await req(port, 'GET', `/pair?code=${code2}`, { host: R })).status === 401);
  const ck = { cookie: sc.split(';')[0], host: R };
  check('remote session reads status', (await req(port, 'GET', '/api/status', ck)).status === 200);
  check('remote approve with https origin admitted', (await req(port, 'POST', '/api/approve', { ...ck, origin: `https://${R}` })).status === 200);
  check('remote POST without origin refused (CSRF)', (await req(port, 'POST', '/api/approve', ck)).status === 403);
  check('remote POST with http origin refused', (await req(port, 'POST', '/api/approve', { ...ck, origin: `http://${R}` })).status === 403);
  check('remote session cannot drive terminal', (await req(port, 'POST', '/api/terminal', { ...ck, origin: `https://${R}` })).status === 403);
  check('remote cookie useless on loopback host', (await req(port, 'GET', '/api/status', { ...ck, host: `127.0.0.1:${port}` })).status === 401);

  // revoke closes live streams
  const closed = await new Promise((resolve) => {
    const r = http.get({ host: '127.0.0.1', port, path: '/api/events', headers: ck }, (x) => {
      x.once('data', async () => {
        const t = setTimeout(() => resolve(false), 1000);
        x.on('end', () => { clearTimeout(t); resolve(true); });
        await req(port, 'POST', '/api/revoke', { ...bearer, ...L });
      });
    });
    r.on('error', () => resolve(false));
  });
  check('revoke closes open event stream', closed);
  check('revoked session refused', (await req(port, 'GET', '/api/status', ck)).status === 401);

  const code3 = (await req(port, 'POST', '/api/pair-code', { ...bearer, ...L })).body;
  const ck3 = { cookie: String((await req(port, 'GET', `/pair?code=${code3}`, { host: R })).headers['set-cookie']).split(';')[0], host: R };
  clock += 13 * 3600e3;
  check('remote session expires after 12 h', (await req(port, 'GET', '/api/status', ck3)).status === 401);
  server.closeAllConnections(); server.close();
}

const pass = results.filter((r) => r[1]).length;
for (const [n, ok, i] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${i ? `  (${i})` : ''}`);
console.log(`${M ? `mutant=${M} ` : ''}${pass}/${results.length}`);
process.exit(pass === results.length ? 0 : 1);
