#!/usr/bin/env node
// DevWeft IPC gate test: loopback HTTP + SSE admission, browser bootstrap and event resume.
// No dependencies. Node >= 22.13. Usage: node ipc_gate.mjs   (spawns its own server children)
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir, networkInterfaces } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const rand = () => randomBytes(32).toString('base64url');

// ---------------- server (child process) ----------------
async function serve(dbPath, port, token, oneTime) {
  const MUT = process.env.MUT ?? '';
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(dbPath);
  // AUTOINCREMENT: event ids are never reused, so a client's Last-Event-ID stays meaningful.
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT NOT NULL) STRICT; CREATE TABLE IF NOT EXISTS ui_sessions(id_hash TEXT PRIMARY KEY) STRICT;');
  const insert = db.prepare('INSERT INTO events(data) VALUES (?) RETURNING id');
  const since = db.prepare('SELECT id, data FROM events WHERE id > ? ORDER BY id');
  const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`]);
  const own = new Set([...hosts].map((h) => `http://${h}`));
  // UI sessions persist (hashed) so a controller restart does not strand an open browser tab; a hash lookup leaks nothing about the secret.
  const hash = (v) => createHash('sha256').update(v).digest('hex');
  const memory = new Set();
  const addSession = db.prepare('INSERT INTO ui_sessions(id_hash) VALUES (?)');
  const findSession = db.prepare('SELECT 1 FROM ui_sessions WHERE id_hash = ?');
  const sessions = MUT === 'session'
    ? { add: (v) => memory.add(v), has: (v) => memory.has(v) }
    : { add: (v) => addSession.run(hash(v)), has: (v) => !!findSession.get(hash(v)) };
  const STATIC = process.env.STATIC_DIR ? resolve(process.env.STATIC_DIR) : null;
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
  const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
  const streams = new Set();
  let unused = oneTime;
  const eq = (a, b) => typeof a === 'string' && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

  function admit(req, url) {
    if (MUT !== 'host' && !hosts.has(req.headers.host ?? '')) return [403, 'host']; // DNS-rebinding guard
    const origin = req.headers.origin;
    if (MUT !== 'origin' && origin !== undefined && !own.has(origin)) return [403, 'origin'];
    if (url.pathname === '/ui') return null; // bootstrap checks its own one-time token
    const bearer = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    if (eq(bearer, token)) return null;
    const sid = /(?:^|;\s*)dw_session=([A-Za-z0-9_-]+)/.exec(req.headers.cookie ?? '')?.[1];
    if (sid && sessions.has(sid)) {
      // Cookie-authenticated mutations must prove same-origin (CSRF).
      if (req.method !== 'GET' && MUT !== 'csrf' && !own.has(origin ?? '')) return [403, 'csrf'];
      return null;
    }
    return [401, 'unauthenticated'];
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    const denied = admit(req, url);
    if (denied) return void res.writeHead(denied[0]).end(denied[1]);
    if (url.pathname === '/ui') {
      if (!unused || !eq(url.searchParams.get('t'), unused)) return void res.writeHead(401).end('bootstrap');
      if (MUT !== 'onetime') unused = null;
      const sid = rand();
      sessions.add(sid);
      return void res.writeHead(303, { location: '/', 'set-cookie': `dw_session=${sid}; HttpOnly; SameSite=Strict; Path=/` }).end();
    }
    if (url.pathname === '/api/server') return void res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ pid: process.pid }));
    if (url.pathname === '/api/events' && req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const { id } = insert.get(body);
        for (const s of streams) s.write(`id: ${id}\ndata: ${body}\n\n`);
        res.writeHead(201).end(String(id));
      });
      return;
    }
    if (url.pathname === '/api/events' && req.method === 'GET') {
      const last = MUT === 'resume' ? 0 : Number(req.headers['last-event-id'] ?? 0) || 0;
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      // Node buffers headers until the first write; with nothing to replay the client would never see the stream open.
      if (MUT !== 'flush') res.flushHeaders();
      // Replay and subscribe in one synchronous step, so no event falls between them.
      for (const r of since.all(last)) res.write(`id: ${r.id}\ndata: ${r.data}\n\n`);
      streams.add(res);
      req.on('close', () => streams.delete(res));
      return;
    }
    if (STATIC && req.method === 'GET' && !url.pathname.startsWith('/api/')) {
      const file = resolve(STATIC, url.pathname === '/' ? 'index.html' : '.' + decodeURIComponent(url.pathname));
      if (!file.startsWith(STATIC + sep)) return void res.writeHead(404).end();
      try {
        const body = readFileSync(file);
        return void res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'content-security-policy': CSP, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' }).end(body);
      } catch { return void res.writeHead(404).end(); }
    }
    res.writeHead(404).end();
  });
  server.listen(port, MUT === 'bind' ? '0.0.0.0' : '127.0.0.1', () => process.stdout.write('ready\n'));
}

// ---------------- client / harness ----------------
function request(port, method, path, headers = {}, body, address = '127.0.0.1') {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: address, port, method, path, headers: { host: `127.0.0.1:${port}`, ...headers } }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

// Collects SSE event ids until the window closes; onOpen runs once the stream is established.
function readEvents(port, headers, windowMs = 500, onOpen) {
  return new Promise((resolve) => {
    const ids = [];
    let buf = '';
    const req = http.get({ host: '127.0.0.1', port, path: '/api/events', headers: { host: `127.0.0.1:${port}`, ...headers } }, (res) => {
      if (res.statusCode !== 200) return res.resume(), resolve({ status: res.statusCode, ids });
      res.on('data', (c) => {
        buf += c;
        for (let i; (i = buf.indexOf('\n\n')) !== -1; buf = buf.slice(i + 2)) {
          const m = /^id: (\d+)/m.exec(buf.slice(0, i));
          if (m) ids.push(Number(m[1]));
        }
      });
      onOpen?.();
    });
    req.on('error', () => {});
    setTimeout(() => (req.destroy(), resolve({ status: 200, ids })), windowMs);
  });
}

const freePort = () => new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });

function start(db, port, token, oneTime, mut) {
  const child = spawn(process.execPath, ['--no-warnings', SELF, 'serve', db, String(port), token, oneTime], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, MUT: mut } });
  return new Promise((resolve, reject) => {
    child.stdout.once('data', () => resolve(child));
    child.once('exit', (c) => reject(new Error(`server exited ${c}`)));
  });
}

const lanAddress = () => Object.values(networkInterfaces()).flat().find((a) => a && a.family === 'IPv4' && !a.internal)?.address;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function run(mut = '') {
  const dir = mkdtempSync(join(tmpdir(), 'dw-ipc-'));
  const db = join(dir, 'dw.db');
  const port = await freePort();
  const token = rand();
  const oneTime = rand();
  const auth = { authorization: `Bearer ${token}` };
  const ownOrigin = `http://127.0.0.1:${port}`;
  const results = [];
  const check = (name, ok) => results.push([name, !!ok]);
  let srv = await start(db, port, token, oneTime, mut);
  try {
    const get = (h) => request(port, 'GET', '/api/server', h).then((r) => r.status);
    check('no-credential-refused', (await get({})) === 401);
    check('bearer-admitted', (await get(auth)) === 200);
    check('wrong-bearer-refused', (await get({ authorization: `Bearer ${rand()}` })) === 401);
    check('rebound-host-refused', (await get({ ...auth, host: `evil.example:${port}` })) === 403);
    check('foreign-origin-refused', (await get({ ...auth, origin: 'http://evil.example' })) === 403);
    check('own-origin-admitted', (await get({ ...auth, origin: ownOrigin })) === 200);

    const boot = await request(port, 'GET', `/ui?t=${oneTime}`);
    const setCookie = String(boot.headers['set-cookie'] ?? '');
    const cookie = { cookie: `dw_session=${/dw_session=([^;]+)/.exec(setCookie)?.[1]}` };
    check('bootstrap-sets-httponly-strict-cookie', boot.status === 303 && /HttpOnly/.test(setCookie) && /SameSite=Strict/.test(setCookie));
    check('cookie-admitted', (await get(cookie)) === 200);
    check('one-time-token-not-reusable', (await request(port, 'GET', `/ui?t=${oneTime}`)).status === 401);
    check('cookie-post-without-origin-refused', (await request(port, 'POST', '/api/events', cookie, '{"csrf":true}')).status === 403);
    const p1 = await request(port, 'POST', '/api/events', { ...cookie, origin: ownOrigin }, '{"n":1}');
    check('cookie-post-own-origin-admitted', p1.status === 201);

    const post = (n) => request(port, 'POST', '/api/events', auth, `{"n":${n}}`).then((r) => Number(r.body));
    const id1 = Number(p1.body);
    const id2 = await post(2);
    const id3 = await post(3);
    check('sse-replays-only-after-last-event-id', same((await readEvents(port, { ...auth, 'last-event-id': String(id1) })).ids, [id2, id3]));
    check('sse-refused-without-credential', (await readEvents(port, {})).status === 401);
    let id4;
    const live = await readEvents(port, { ...auth, 'last-event-id': String(id3) }, 500, async () => { id4 = await post(4); });
    check('cli-stream-receives-live-event', id4 > id3 && same(live.ids, [id4]));

    srv.kill('SIGKILL');
    await new Promise((r) => srv.once('exit', r));
    srv = await start(db, port, token, oneTime, mut);
    check('cookie-survives-controller-restart', (await get(cookie)) === 200);
    const id5 = await post(5);
    check('resume-after-controller-kill', id5 > id4 && same((await readEvents(port, { ...auth, 'last-event-id': String(id4) })).ids, [id5]));

    const lan = lanAddress();
    if (lan) {
      const reach = await request(port, 'GET', '/api/server', auth, undefined, lan).then((r) => r.status, () => 'refused');
      check('not-reachable-on-lan-address', reach === 'refused');
    }
  } finally {
    srv.kill('SIGKILL');
    rmSync(dir, { recursive: true, force: true });
  }
  return results;
}

if (process.argv[2] === 'serve') {
  await serve(...process.argv.slice(3));
} else {
  const base = await run();
  for (const [name, ok] of base) console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  const passed = base.filter(([, ok]) => ok).length;
  console.log(`baseline ${passed}/${base.length} on Node ${process.version}`);
  // Each mutant disables one defence; the named check must then fail.
  const mutants = { host: 'rebound-host-refused', origin: 'foreign-origin-refused', onetime: 'one-time-token-not-reusable', csrf: 'cookie-post-without-origin-refused', resume: 'sse-replays-only-after-last-event-id', flush: 'cli-stream-receives-live-event', session: 'cookie-survives-controller-restart', bind: 'not-reachable-on-lan-address' };
  let killed = 0;
  for (const [mut, target] of Object.entries(mutants)) {
    const r = await run(mut);
    const failed = r.filter(([, ok]) => !ok).map(([n]) => n);
    const hit = failed.includes(target);
    killed += hit;
    console.log(`mutant ${mut}: ${hit ? 'killed' : 'SURVIVED'} (failed: ${failed.join(', ') || 'none'})`);
  }
  console.log(`mutants killed ${killed}/${Object.keys(mutants).length}`);
  process.exitCode = passed === base.length && killed === Object.keys(mutants).length ? 0 : 1;
}
