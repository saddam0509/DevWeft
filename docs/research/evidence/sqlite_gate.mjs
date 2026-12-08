// Evidence for ADR-017. Reproduce on Node.js 24+: `node sqlite_gate.mjs <empty-dir>` (no dependencies).
// DevWeft durable-store gate: node:sqlite capabilities, crash safety and fencing on this Node.
// usage: node sqlite_gate.mjs <empty-dir>        (spawns itself as a writer child for the crash test)
import { DatabaseSync, backup } from 'node:sqlite';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [, self, dir, role] = process.argv;
const file = join(dir, 'devweft.db');

function open() {
  const db = new DatabaseSync(file, { timeout: 5000 });
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;');
  return db;
}

if (role === 'writer') {
  // Child: each transaction inserts 50 events for one batch id, then bumps a counter. Killed mid-run.
  const db = open();
  const ins = db.prepare('INSERT INTO events(batch, seq) VALUES (?, ?)');
  const bump = db.prepare('UPDATE meta SET batches = batches + 1');
  for (let b = 0; ; b++) {
    db.exec('BEGIN IMMEDIATE');
    for (let i = 0; i < 50; i++) ins.run(b, i);
    bump.run();
    db.exec('COMMIT');
  }
}

const results = [];
const check = (name, ok, detail = '') => { results.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `  -> ${detail}`}`); };
mkdirSync(dir, { recursive: true });
const db = open();
const ver = db.prepare('select sqlite_version() v').get().v;
console.log(`node ${process.version}, sqlite ${ver}`);

// Capabilities a controller store needs.
check('WAL journal mode', db.prepare('PRAGMA journal_mode').get().journal_mode === 'wal');
db.exec(`CREATE TABLE tasks(id TEXT PRIMARY KEY, project TEXT NOT NULL, state TEXT NOT NULL,
           lease_owner TEXT, lease_token INTEGER NOT NULL DEFAULT 0, lease_expires INTEGER, spec TEXT) STRICT;
         CREATE TABLE deps(task TEXT REFERENCES tasks(id), needs TEXT REFERENCES tasks(id), PRIMARY KEY(task, needs)) STRICT;
         CREATE TABLE events(id INTEGER PRIMARY KEY, batch INTEGER, seq INTEGER) STRICT;
         CREATE TABLE meta(batches INTEGER NOT NULL) STRICT; INSERT INTO meta VALUES (0);`);
check('STRICT tables', true);
const t = db.prepare('INSERT INTO tasks(id, project, state, spec) VALUES (?, ?, ?, ?)');
t.run('t1', 'p1', 'ready', JSON.stringify({ skills: ['tdd'] }));
t.run('t2', 'p1', 'draft', null);
t.run('t3', 'p2', 'ready', null);
db.prepare('INSERT INTO deps VALUES (?, ?)').run('t2', 't1');
check('JSON functions', db.prepare("select json_extract(spec,'$.skills[0]') s from tasks where id='t1'").get().s === 'tdd');
const ready = db.prepare(`WITH RECURSIVE up(id) AS (SELECT needs FROM deps WHERE task='t2' UNION SELECT d.needs FROM deps d JOIN up ON d.task=up.id)
                          SELECT count(*) n FROM up`).get().n;
check('recursive CTE over dependency graph', ready === 1, ready);
check('foreign keys enforced', (() => { try { db.prepare('INSERT INTO deps VALUES (?, ?)').run('t1', 'nope'); return false; } catch { return true; } })());
let rolled = false;
try { db.exec('BEGIN IMMEDIATE'); t.run('t4', 'p1', 'ready', null); throw new Error('boom'); }
catch { db.exec('ROLLBACK'); rolled = db.prepare("select count(*) n from tasks where id='t4'").get().n === 0; }
check('explicit transaction rollback', rolled);
check('isTransaction flag', db.isTransaction === false);

// Lease with fencing token: compare-and-set acquire; stale holder cannot write after takeover.
const acquire = db.prepare(`UPDATE tasks SET lease_owner=?, lease_token=lease_token+1, lease_expires=?
                            WHERE id=? AND (lease_owner IS NULL OR lease_expires < ?) RETURNING lease_token`);
const fencedWrite = db.prepare(`UPDATE tasks SET state=? WHERE id=? AND lease_owner=? AND lease_token=?`);
const a = acquire.get('workerA', 1000, 't1', 500);
const blocked = acquire.get('workerB', 2000, 't1', 900);
const b = acquire.get('workerB', 3000, 't1', 1500); // A's lease expired at 1000
check('lease acquire is compare-and-set', a?.lease_token === 1 && blocked === undefined && b?.lease_token === 2, JSON.stringify({ a, blocked, b }));
check('stale holder fenced out', fencedWrite.run('running', 't1', 'workerA', 1).changes === 0 && fencedWrite.run('running', 't1', 'workerB', 2).changes === 1);
// Same worker id re-leases after expiry: its old attempt (token 1) must be fenced, the new one (token 3) not.
const a2 = acquire.get('workerA', 5000, 't1', 4000);
check('re-leased same owner: old attempt fenced by token', a2?.lease_token === 3 && fencedWrite.run('stale', 't1', 'workerA', 1).changes === 0 && fencedWrite.run('running', 't1', 'workerA', 3).changes === 1, JSON.stringify(a2));

// Online backup API (snapshot while open).
let backedUp = false;
try { await backup(db, join(dir, 'backup.db')); backedUp = true; } catch (e) { backedUp = e.message; }
check('online backup()', backedUp === true, backedUp);
db.close();

// Crash safety: SIGKILL a writer mid-transaction loop, reopen, verify only whole batches exist.
const child = spawn(process.execPath, [self, dir, 'writer'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
child.kill('SIGKILL');
await new Promise((r) => child.on('exit', r));
const db2 = open();
const integrity = db2.prepare('PRAGMA integrity_check').get().integrity_check;
const partial = db2.prepare('SELECT count(*) n FROM (SELECT batch FROM events GROUP BY batch HAVING count(*) <> 50)').get().n;
const batches = db2.prepare('SELECT count(DISTINCT batch) n FROM events').get().n;
const counter = db2.prepare('SELECT batches FROM meta').get().batches;
check('integrity_check ok after SIGKILL', integrity === 'ok', integrity);
check('no partial transaction after SIGKILL', batches > 0 && partial === 0 && counter === batches, JSON.stringify({ batches, partial, counter }));

// Second process (e.g. CLI) can read while the controller holds a write transaction (WAL).
db2.exec('BEGIN IMMEDIATE'); db2.prepare("UPDATE tasks SET state='review' WHERE id='t3'").run();
const reader = spawn(process.execPath, ['-e', `const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync(${JSON.stringify(file)},{readOnly:true});process.stdout.write(d.prepare("select state from tasks where id='t3'").get().state)`]);
let out = ''; reader.stdout.on('data', (c) => (out += c));
await new Promise((r) => reader.on('exit', r));
db2.exec('COMMIT');
check('concurrent reader sees last committed state during write', out === 'ready', out);
db2.close();

console.log(`\n${results.filter(Boolean).length}/${results.length} checks passed`);
process.exit(results.every(Boolean) ? 0 : 1);
