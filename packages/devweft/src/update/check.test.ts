import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkForUpdate, readCachedUpdate } from './check.ts';

test('checkForUpdate', async (t) => {
  let tempDir: string;

  t.beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'dw-update-test-'));
  });

  t.afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  await t.test('disabled by env', async () => {
    let fetchCalled = false;
    const res = await checkForUpdate({
      current: '0.1.5',
      dataDir: tempDir,
      fetch: (async () => {
        fetchCalled = true;
        return new Response('{}');
      }) as typeof fetch,
      env: { DEVWEFT_NO_UPDATE_CHECK: '1' },
      enabled: true,
      now: Date.now,
    });
    assert.equal(res, null);
    assert.equal(fetchCalled, false);
  });

  await t.test('disabled by config', async () => {
    let fetchCalled = false;
    const res = await checkForUpdate({
      current: '0.1.5',
      dataDir: tempDir,
      fetch: (async () => {
        fetchCalled = true;
        return new Response('{}');
      }) as typeof fetch,
      enabled: false,
      now: Date.now,
    });
    assert.equal(res, null);
    assert.equal(fetchCalled, false);
  });

  await t.test('fetch success and cache write', async () => {
    const fakeRelease = {
      tag_name: 'v0.1.6',
      html_url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.1.6',
    };
    const res = await checkForUpdate({
      current: '0.1.5',
      dataDir: tempDir,
      fetch: (async (_url, _init) => {
        return new Response(JSON.stringify(fakeRelease), { status: 200 });
      }) as typeof fetch,
      now: () => 1000000,
    });

    assert.deepEqual(res, {
      current: '0.1.5',
      latest: '0.1.6',
      updateAvailable: true,
      url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.1.6',
    });

    // Check cache file
    const cacheContent = JSON.parse(readFileSync(join(tempDir, 'update-check.json'), 'utf8'));
    assert.deepEqual(cacheContent, {
      checkedAt: 1000000,
      latest: '0.1.6',
      url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.1.6',
    });
  });

  await t.test('cache hit within 24 hours (no fetch)', async () => {
    let fetchCalled = false;
    const cacheData = {
      checkedAt: 1000000,
      latest: '0.1.6',
      url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.1.6',
    };
    writeFileSync(join(tempDir, 'update-check.json'), JSON.stringify(cacheData));

    const res = await checkForUpdate({
      current: '0.1.5',
      dataDir: tempDir,
      fetch: (async () => {
        fetchCalled = true;
        return new Response('{}');
      }) as typeof fetch,
      now: () => 1000000 + 12 * 3600 * 1000, // 12 hours later
    });

    assert.equal(fetchCalled, false);
    assert.deepEqual(res, {
      current: '0.1.5',
      latest: '0.1.6',
      updateAvailable: true,
      url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.1.6',
    });
  });

  await t.test('expired cache refetch', async () => {
    let fetchCalled = false;
    const cacheData = {
      checkedAt: 1000000,
      latest: '0.1.6',
      url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.1.6',
    };
    writeFileSync(join(tempDir, 'update-check.json'), JSON.stringify(cacheData));

    const fakeRelease = {
      tag_name: 'v0.1.7',
      html_url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.1.7',
    };

    const res = await checkForUpdate({
      current: '0.1.5',
      dataDir: tempDir,
      fetch: (async () => {
        fetchCalled = true;
        return new Response(JSON.stringify(fakeRelease), { status: 200 });
      }) as typeof fetch,
      now: () => 1000000 + 25 * 3600 * 1000, // 25 hours later
    });

    assert.equal(fetchCalled, true);
    assert.deepEqual(res, {
      current: '0.1.5',
      latest: '0.1.7',
      updateAvailable: true,
      url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.1.7',
    });
  });

  await t.test('offline returns cached value if exists, or null; never throws', async () => {
    // With cache
    const cacheData = {
      checkedAt: 1000000,
      latest: '0.1.6',
      url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.1.6',
    };
    writeFileSync(join(tempDir, 'update-check.json'), JSON.stringify(cacheData));

    const res1 = await checkForUpdate({
      current: '0.1.5',
      dataDir: tempDir,
      fetch: (async () => {
        throw new Error('Network offline');
      }) as typeof fetch,
      now: () => 1000000 + 25 * 3600 * 1000, // expired, so it tries fetch
    });

    assert.deepEqual(res1, {
      current: '0.1.5',
      latest: '0.1.6',
      updateAvailable: true,
      url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.1.6',
    });

    // Without cache
    rmSync(join(tempDir, 'update-check.json'));
    const res2 = await checkForUpdate({
      current: '0.1.5',
      dataDir: tempDir,
      fetch: (async () => {
        throw new Error('Network offline');
      }) as typeof fetch,
      now: Date.now,
    });
    assert.equal(res2, null);
  });

  await t.test('bad JSON or non-200 returns cached value or null', async () => {
    const res1 = await checkForUpdate({
      current: '0.1.5',
      dataDir: tempDir,
      fetch: (async () => {
        return new Response('Not Found', { status: 404 });
      }) as typeof fetch,
      now: Date.now,
    });
    assert.equal(res1, null);

    const res2 = await checkForUpdate({
      current: '0.1.5',
      dataDir: tempDir,
      fetch: (async () => {
        return new Response('invalid json', { status: 200 });
      }) as typeof fetch,
      now: Date.now,
    });
    assert.equal(res2, null);
  });

  await t.test('version compare logic', async () => {
    // Current is newer
    const fakeRelease = {
      tag_name: 'v0.1.4',
      html_url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.1.4',
    };
    const res = await checkForUpdate({
      current: '0.1.5',
      dataDir: tempDir,
      fetch: (async () => new Response(JSON.stringify(fakeRelease))) as typeof fetch,
      now: Date.now,
    });
    assert.deepEqual(res, {
      current: '0.1.5',
      latest: '0.1.4',
      updateAvailable: false,
      url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.1.4',
    });

    // Pre-release ignored or parsed as numeric only
    const fakePrerelease = {
      tag_name: 'v0.1.6-rc.1',
      html_url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.1.6-rc.1',
    };
    // Clear any cached result so this check fetches fresh
    rmSync(join(tempDir, 'update-check.json'), { force: true });
    const resPre = await checkForUpdate({
      current: '0.1.5',
      dataDir: tempDir,
      fetch: (async () => new Response(JSON.stringify(fakePrerelease))) as typeof fetch,
      now: Date.now,
    });
    // Prerelease suffix stripped: 0.1.6-rc.1 → 0.1.6
    assert.deepEqual(resPre, {
      current: '0.1.5',
      latest: '0.1.6',
      updateAvailable: true,
      url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.1.6-rc.1',
    });

    // Pre-release older than current
    const fakeOldPre = {
      tag_name: 'v0.1.4-rc.1',
      html_url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.1.4-rc.1',
    };
    // Clear cache so this check fetches fresh
    rmSync(join(tempDir, 'update-check.json'), { force: true });
    const resOldPre = await checkForUpdate({
      current: '0.1.5',
      dataDir: tempDir,
      fetch: (async () => new Response(JSON.stringify(fakeOldPre))) as typeof fetch,
      now: Date.now,
    });
    assert.deepEqual(resOldPre, {
      current: '0.1.5',
      latest: '0.1.4',
      updateAvailable: false,
      url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.1.4-rc.1',
    });

    // Malformed tag → no usable version → null
    const fakeBad = {
      tag_name: 'not-a-version',
      html_url: 'https://github.com/saddam0509/DevWeft/releases/tag/not-a-version',
    };
    rmSync(join(tempDir, 'update-check.json'), { force: true });
    const resBad = await checkForUpdate({
      current: '0.1.5',
      dataDir: tempDir,
      fetch: (async () => new Response(JSON.stringify(fakeBad))) as typeof fetch,
      now: Date.now,
    });
    assert.equal(resBad, null);
  });

  await t.test('readCachedUpdate', async () => {
    // Newer cache → updateAvailable true
    writeFileSync(join(tempDir, 'update-check.json'), JSON.stringify({
      checkedAt: 1000000,
      latest: '0.2.0',
      url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.2.0',
    }));
    const res1 = readCachedUpdate(tempDir, '0.1.5');
    assert.deepEqual(res1, {
      current: '0.1.5',
      latest: '0.2.0',
      url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.2.0',
      updateAvailable: true,
    });

    // Disabled via env → null
    const res2 = readCachedUpdate(tempDir, '0.1.5', { DEVWEFT_NO_UPDATE_CHECK: '1' });
    assert.equal(res2, null);

    // No cache → null
    rmSync(join(tempDir, 'update-check.json'), { force: true });
    const res3 = readCachedUpdate(tempDir, '0.1.5');
    assert.equal(res3, null);
  });
});
