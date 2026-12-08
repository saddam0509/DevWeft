// Knowledge baseline gate (ADR-025): per-project SQLite FTS5 index in node:sqlite, no installs, no models.
// Usage: GATE_TMP=/tmp/x CORPUS=/usr/lib/python3.14 node knowledge_gate.mjs   (MUTANT=<name> for one mutant)
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const M = process.env.MUTANT || '';
const CORPUS = process.env.CORPUS || '/usr/lib/python3.14';
const T = fs.mkdtempSync(path.join(process.env.GATE_TMP || '/tmp', 'kn-gate-'));
const EXT = /\.(py|md|ts|tsx|js|mjs|json|toml|ya?ml|txt|rs|go)$/;
const DENY = /(^|\/)(\.env(\..*)?|.*\.pem|.*\.key|id_(rsa|ed25519)(\.pub)?|\.git|node_modules|test|tests)(\/|$)/;
const MAX = 512 * 1024;

function open(file) {
  const db = new DatabaseSync(file);
  db.exec(`pragma journal_mode=wal;
    create table if not exists files(path text primary key, hash text not null);
    create virtual table if not exists words using fts5(path unindexed, body, tokenize='porter unicode61');
    create virtual table if not exists grams using fts5(path unindexed, body, tokenize='${M === 'trigram' ? 'unicode61' : 'trigram'}');`);
  return db;
}

function sync(db, root) {
  const seen = new Set(); let changed = 0;
  const getH = db.prepare('select hash from files where path=?');
  const del = (p) => { for (const t of ['words', 'grams']) db.prepare(`delete from ${t} where path=?`).run(p); db.prepare('delete from files where path=?').run(p); };
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (M !== 'deny' && DENY.test(r)) continue;
      if (e.isDirectory()) { walk(r); continue; }
      if (!e.isFile() || !(EXT.test(e.name) || (M === 'deny' && /\.env|\.pem/.test(e.name)))) continue;
      const buf = fs.readFileSync(path.join(root, r));
      if (buf.length > MAX) continue;
      seen.add(r);
      const h = createHash('sha256').update(buf).digest('hex');
      if (M !== 'hash' && getH.get(r)?.hash === h) continue;
      del(r); const body = buf.toString('utf8');
      db.prepare('insert into words(path, body) values(?,?)').run(r, body);
      db.prepare('insert into grams(path, body) values(?,?)').run(r, body);
      db.prepare('insert into files(path, hash) values(?,?)').run(r, h);
      changed++;
    }
  };
  db.exec('begin'); walk('');
  if (M !== 'delete') for (const { path: p } of db.prepare('select path from files').all()) if (!seen.has(p)) del(p);
  db.exec('commit');
  return changed;
}

const search = (db, q, n = 5) => db.prepare(`select path, snippet(words, 1, '[', ']', '…', 8) s from words where words match ? order by bm25(words) limit ?`).all(q, n);
const sub = (db, q, n = 5) => db.prepare('select path from grams where grams match ? limit ?').all(`"${q.replace(/"/g, '""')}"`, n);

const results = [];
const check = (name, ok, info = '') => results.push([name, !!ok, info]);

// project A = copy of public corpus (so it can be edited), project B = tiny separate project
const A = path.join(T, 'projA'); fs.cpSync(CORPUS, A, { recursive: true, filter: (s) => !/__pycache__|site-packages|dist-packages/.test(s) });
fs.writeFileSync(path.join(A, '.env'), 'SECRET_TOKEN=gate-fake-secret-123\n');
fs.writeFileSync(path.join(A, 'server.pem'), '-----BEGIN PRIVATE KEY----- gatefakepem\n');
const B = path.join(T, 'projB'); fs.mkdirSync(B); fs.writeFileSync(path.join(B, 'notes.md'), 'Only project B knows zebracorn.\n');

const dbA = open(path.join(T, 'A.db')), dbB = open(path.join(T, 'B.db'));
let t = performance.now(); const n0 = sync(dbA, A); const buildMs = performance.now() - t; sync(dbB, B);
const sizeMB = (fs.statSync(path.join(T, 'A.db')).size + (fs.existsSync(path.join(T, 'A.db-wal')) ? fs.statSync(path.join(T, 'A.db-wal')).size : 0)) / 1e6;
check('full index build', n0 > 300 && buildMs < 60000, `${n0} files in ${(buildMs / 1000).toFixed(1)} s, ${sizeMB.toFixed(0)} MB`);
check('BM25 finds definition file', search(dbA, 'urlsplit').some((r) => r.path === 'urllib/parse.py'));
check('snippet highlights match', /\[urlsplit\]/i.test(search(dbA, 'urlsplit')[0]?.s || ''));
check('trigram substring finds identifier fragment', sub(dbA, 'plitResultBy').some((r) => r.path === 'urllib/parse.py'));
const lat = []; for (const q of ['socket timeout', 'json decoder', 'thread lock', 'http cookie', 'tarfile extract', 'regex compile', 'base64 encode', 'datetime timezone', 'subprocess pipe', 'logging handler']) { t = performance.now(); search(dbA, q, 10); lat.push(performance.now() - t); }
lat.sort((a, b) => a - b);
check('query latency p50 < 50 ms', lat[5] < 50, `p50 ${lat[5].toFixed(1)} ms, max ${lat[9].toFixed(1)} ms`);
t = performance.now(); const nNoop = sync(dbA, A); const noopMs = performance.now() - t;
check('unchanged re-sync touches 0 files', nNoop === 0, `${(noopMs / 1000).toFixed(2)} s scan`);
fs.appendFileSync(path.join(A, 'json/decoder.py'), '\ndef quokkafrobnicate():\n    pass\n');
check('one edit re-indexes 1 file and is searchable', sync(dbA, A) === 1 && search(dbA, 'quokkafrobnicate').length === 1);
fs.rmSync(path.join(A, 'json/decoder.py'));
sync(dbA, A); check('deleted file leaves index', search(dbA, 'quokkafrobnicate').length === 0);
check('secrets files never indexed', sub(dbA, 'gate-fake-secret').length === 0 && sub(dbA, 'gatefakepem').length === 0);
check('project indexes are separate', search(dbA, 'zebracorn').length === 0 && search(dbB, 'zebracorn').length === 1);

dbA.close(); dbB.close(); fs.rmSync(T, { recursive: true, force: true });
const pass = results.filter((r) => r[1]).length;
for (const [n, ok, i] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${i ? `  (${i})` : ''}`);
console.log(`${M ? `mutant=${M} ` : ''}${pass}/${results.length}`);
process.exit(pass === results.length ? 0 : 1);
