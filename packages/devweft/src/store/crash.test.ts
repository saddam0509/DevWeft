import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// Ported from docs/research/evidence/sqlite_gate.mjs (ADR-017 gate, 14/14):
// a writer child loops BEGIN IMMEDIATE batches of 50 events + a counter bump;
// the parent SIGKILLs it mid-run, reopens, and requires integrity ok with no
// partial batch. The child role is this same file re-invoked with argv
// [test-file, <dir>, 'writer'].
//
// Note: this file must not open a store at module top level (the child runs
// the raw writer path below and exits before any test registration matters).

const [, selfPath, dirArg, role] = process.argv;

function writerMain(dir: string): void {
  const file = join(dir, 'devweft.db');
  const db = new DatabaseSync(file, { timeout: 5000 });
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;');
  db.exec(
    'CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT, batch INTEGER, seq INTEGER) STRICT;' +
      'CREATE TABLE IF NOT EXISTS meta(batches INTEGER NOT NULL) STRICT;',
  );
  const count = db.prepare('SELECT count(*) n FROM meta').get()?.n;
  if (count === 0) db.prepare('INSERT INTO meta VALUES (0)').run();
  const ins = db.prepare('INSERT INTO events(batch, seq) VALUES (?, ?)');
  const bump = db.prepare('UPDATE meta SET batches = batches + 1');
  for (let b = 0; ; b++) {
    db.exec('BEGIN IMMEDIATE');
    for (let i = 0; i < 50; i++) ins.run(b, i);
    bump.run();
    db.exec('COMMIT');
  }
}

if (role === 'writer' && dirArg) {
  writerMain(dirArg);
  // unreachable: the loop above never returns
}

test('no partial transaction survives SIGKILL (scenario: No partial transaction survives SIGKILL)', async () => {
  if (process.platform === 'win32') {
    // SIGKILL is POSIX; on Windows the equivalent is TerminateProcess.
    // ADR-017 records Windows locking as unverified, so this gate is POSIX-only.
    return;
  }
  const dir = mkdtempSync(join(tmpdir(), 'devweft-store-crash-'));
  try {
    const file = join(dir, 'devweft.db');
    // Create the schema first (as the gate does) so the child never races DDL.
    const setup = new DatabaseSync(file);
    setup.exec(
      'PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;' +
        'CREATE TABLE events(id INTEGER PRIMARY KEY AUTOINCREMENT, batch INTEGER, seq INTEGER) STRICT;' +
        'CREATE TABLE meta(batches INTEGER NOT NULL) STRICT; INSERT INTO meta VALUES (0);',
    );
    setup.close();

    const child = spawn(process.execPath, [selfPath as string, dir, 'writer'], { stdio: 'ignore' });
    // Kill only after the writer has committed a batch (deadline, not a
    // fixed sleep): a slow node start under load must not leave zero batches.
    const probe = new DatabaseSync(file, { timeout: 5000 });
    const startDeadline = Date.now() + 20000;
    while (Date.now() < startDeadline && (probe.prepare('SELECT batches FROM meta').get()?.batches as number) === 0) {
      await new Promise((r) => setTimeout(r, 50));
    }
    probe.close();
    await new Promise((r) => setTimeout(r, 200)); // let it run mid-batch before the kill
    child.kill('SIGKILL');
    await new Promise((r) => child.on('exit', r));

    const db = new DatabaseSync(file, { timeout: 5000 });
    db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;');
    const integrity = db.prepare('PRAGMA integrity_check').get()?.integrity_check;
    const partial = db.prepare('SELECT count(*) n FROM (SELECT batch FROM events GROUP BY batch HAVING count(*) <> 50)').get()?.n;
    const batches = db.prepare('SELECT count(DISTINCT batch) n FROM events').get()?.n;
    const counter = db.prepare('SELECT batches FROM meta').get()?.batches;
    db.close();

    assert.equal(integrity, 'ok');
    assert.ok((batches as number) > 0, 'expected at least one committed batch');
    assert.equal(partial, 0);
    assert.equal(counter, batches);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
