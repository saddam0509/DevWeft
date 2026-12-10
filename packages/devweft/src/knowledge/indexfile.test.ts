import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openIndexFile, INDEX_LAYOUT_VERSION } from './indexfile.ts';

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-knowledge-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

test('index file lives under the data root with restricted permissions (scenario: Index lives apart from the store)', () => {
  const dir = tmpDir();
  try {
    const dataRoot = join(dir, 'data');
    const mainStore = join(dir, 'devweft.db');
    const handle = openIndexFile({ dataRoot, projectId: 'proj-1', trigram: false });
    try {
      assert.ok(handle.filePath.startsWith(dataRoot));
      assert.notEqual(handle.filePath, mainStore);
      assert.ok(existsSync(handle.filePath));
      if (process.platform !== 'win32') {
        assert.equal(statSync(handle.filePath).mode & 0o777, 0o600);
      }
      const raw = new DatabaseSync(handle.filePath, { readOnly: true });
      try {
        assert.equal(raw.prepare('PRAGMA journal_mode').get()?.journal_mode, 'wal');
        assert.equal(raw.prepare('PRAGMA user_version').get()?.user_version, INDEX_LAYOUT_VERSION);
        const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => String((r as { name: string }).name));
        assert.ok(tables.includes('files'));
        assert.ok(tables.includes('words'));
        assert.equal(tables.includes('grams'), false);
      } finally {
        raw.close();
      }
    } finally {
      handle.close();
    }
  } finally {
    cleanup(dir);
  }
});

test('corrupt index file is detected, reported and rebuilt (scenario: Corrupt index file is detected)', () => {
  const dir = tmpDir();
  try {
    const dataRoot = join(dir, 'data');
    const first = openIndexFile({ dataRoot, projectId: 'proj-corrupt', trigram: false });
    const filePath = first.filePath;
    first.close();
    writeFileSync(filePath, 'this is not a sqlite database at all');

    const reports: string[] = [];
    const second = openIndexFile({
      dataRoot,
      projectId: 'proj-corrupt',
      trigram: false,
      onCorrupt: (_projectId, message) => reports.push(message),
    });
    try {
      assert.equal(reports.length, 1);
      assert.ok((reports[0] ?? '').length > 0);
      assert.equal(second.rebuilt, true);
      // The rebuilt file is a healthy empty index.
      const raw = new DatabaseSync(filePath, { readOnly: true });
      try {
        assert.equal(raw.prepare('PRAGMA quick_check').get()?.quick_check, 'ok');
      } finally {
        raw.close();
      }
    } finally {
      second.close();
    }
  } finally {
    cleanup(dir);
  }
});

test('newer layout version is treated as corrupt and rebuilt', () => {
  const dir = tmpDir();
  try {
    const dataRoot = join(dir, 'data');
    const first = openIndexFile({ dataRoot, projectId: 'proj-newer', trigram: false });
    const filePath = first.filePath;
    first.close();
    const raw = new DatabaseSync(filePath);
    raw.exec(`PRAGMA user_version = ${INDEX_LAYOUT_VERSION + 1};`);
    raw.close();

    const second = openIndexFile({ dataRoot, projectId: 'proj-newer', trigram: false });
    try {
      assert.equal(second.rebuilt, true);
    } finally {
      second.close();
    }
  } finally {
    cleanup(dir);
  }
});

test('trigram table is created when enabled and dropped when disabled (scenario: Word search without trigram)', () => {
  const dir = tmpDir();
  try {
    const dataRoot = join(dir, 'data');
    const on = openIndexFile({ dataRoot, projectId: 'proj-tri', trigram: true });
    try {
      const raw = new DatabaseSync(on.filePath, { readOnly: true });
      try {
        const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => String((r as { name: string }).name));
        assert.ok(tables.includes('grams'));
      } finally {
        raw.close();
      }
    } finally {
      on.close();
    }
    const off = openIndexFile({ dataRoot, projectId: 'proj-tri', trigram: false });
    try {
      const raw = new DatabaseSync(off.filePath, { readOnly: true });
      try {
        const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => String((r as { name: string }).name));
        assert.equal(tables.includes('grams'), false);
      } finally {
        raw.close();
      }
    } finally {
      off.close();
    }
  } finally {
    cleanup(dir);
  }
});

test('project id cannot escape the data root', () => {
  const dir = tmpDir();
  try {
    const dataRoot = join(dir, 'data');
    for (const evil of ['../evil', '..\\evil', '/abs', 'a/b', '..']) {
      const handle = openIndexFile({ dataRoot, projectId: evil, trigram: false });
      try {
        assert.ok(
          handle.filePath.startsWith(join(dataRoot, 'projects')),
          `${evil} -> ${handle.filePath}`,
        );
      } finally {
        handle.close();
      }
    }
  } finally {
    cleanup(dir);
  }
});
