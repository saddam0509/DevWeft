import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { symlinkSync } from 'node:fs';
import { browseLocalDirectories, readDefaultBranch, suggestProjectId } from './browse.ts';

test('suggestProjectId normalizes folder names safely', () => {
  assert.equal(suggestProjectId('/home/u/My Cool App!'), 'my-cool-app');
  // basename() follows the host OS, so a Windows path is only meaningful on Windows.
  if (process.platform === 'win32') assert.equal(suggestProjectId('C:\\repos\\devweft_v2'), 'devweft_v2');
});

test('browseLocalDirectories detects Git, OpenSpec, branch, and registered repos', () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-browse-'));
  try {
    const repo = join(root, 'alpha-app');
    mkdirSync(join(repo, '.git'), { recursive: true });
    mkdirSync(join(repo, 'openspec'), { recursive: true });
    writeFileSync(join(repo, '.git', 'HEAD'), 'ref: refs/heads/develop\n');
    writeFileSync(join(repo, 'package.json'), '{}');

    mkdirSync(join(root, 'plain-dir'));
    mkdirSync(join(root, 'node_modules')); // skipped

    const res = browseLocalDirectories(root, {
      home: root,
      registeredPaths: new Set([repo]),
    });

    assert.equal(res.path, root);
    assert.deepEqual(res.entries.map((e) => e.name), ['alpha-app', 'plain-dir']);
    const alpha = res.entries[0]!;
    assert.equal(alpha.hasGit, true);
    assert.equal(alpha.hasOpenSpec, true);
    assert.equal(alpha.hasPackageJson, true);
    assert.equal(alpha.suggestedId, 'alpha-app');
    assert.equal(alpha.defaultBranch, 'develop');
    assert.equal(alpha.alreadyRegistered, true);
    assert.equal(res.entries[1]!.hasGit, false);
    assert.equal(readDefaultBranch(repo), 'develop');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('browseLocalDirectories throws clearly on missing directory', () => {
  const missing = join(tmpdir(), 'dw-browse-does-not-exist-xyz');
  assert.throws(() => browseLocalDirectories(missing, { home: tmpdir() }), /not found/i);
});

test('browseLocalDirectories refuses a symlinked target and skips symlinked child folders', () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-browse-link-'));
  try {
    const real = join(root, 'real');
    mkdirSync(real);
    const link = join(root, 'link');
    let linked = false;
    try {
      symlinkSync(real, link, process.platform === 'win32' ? 'junction' : 'dir');
      linked = true;
    } catch {
      // Windows without junction privilege: target refusal still covered below.
    }
    assert.throws(() => browseLocalDirectories(link), /not a readable directory/);
    const res = browseLocalDirectories(root);
    assert.equal(res.entries.some((e) => e.name === 'link'), false);
    if (linked) assert.equal(res.entries.some((e) => e.name === 'real'), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('browseLocalDirectories exposes platform-appropriate roots', () => {
  const posix = browseLocalDirectories(tmpdir(), { platform: 'linux', home: '/home/tester' });
  assert.deepEqual(posix.roots, [{ label: 'Home', path: '/home/tester' }, { label: '/', path: '/' }]);
  const win = browseLocalDirectories(tmpdir(), { platform: 'win32', home: 'C:\\Users\\tester' });
  assert.equal(win.roots[0]?.label, 'Home');
  assert.ok(win.roots.length >= 1);
});
