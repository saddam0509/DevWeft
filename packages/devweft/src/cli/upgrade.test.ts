import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runUpgradeCommand } from './upgrade.ts';
import type { CliIo } from './index.ts';

// ORC-21: side-by-side install + relink with verification and rollback.
function io(): { io: CliIo; out: string[]; err: string[] } {
  const out: string[] = []; const err: string[] = [];
  return { io: { stdout: (t) => { out.push(t); }, stderr: (t) => { err.push(t); }, cwd: '/', env: {}, prompt: async () => '' } as CliIo, out, err };
}

test('ORC-21: upgrade installs, relinks, verifies, rolls back on a broken build, and --rollback restores', { skip: process.platform === 'win32' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-upgrade-'));
  try {
    const prefix = join(root, 'opt');
    mkdirSync(join(prefix, 'releases'), { recursive: true });
    mkdirSync(join(prefix, 'bin'));
    writeFileSync(join(prefix, 'releases', 'devweft-0.1.0-aaaaaaa'), 'old');
    symlinkSync(join('..', 'releases', 'devweft-0.1.0-aaaaaaa'), join(prefix, 'bin', 'devweft'));
    const good = join(root, 'new'); writeFileSync(good, 'new');
    let launcherOk = true;
    const deps = {
      platform: 'linux' as NodeJS.Platform,
      run: (file: string, args: string[]) => {
        if (args[0] === 'version' && args[1] === '--json') return { status: 0, stdout: JSON.stringify({ devweft: '0.1.0', commit: 'bbbbbbb' }) };
        return { status: launcherOk ? 0 : 1, stdout: file };
      },
    };
    const a = io();
    assert.equal(await runUpgradeCommand([good, '--prefix', prefix], a.io, deps), 0, a.err.join(''));
    assert.equal(readlinkSync(join(prefix, 'bin', 'devweft')), join('..', 'releases', 'devweft-0.1.0-bbbbbbb'));
    const b = io();
    assert.equal(await runUpgradeCommand(['--rollback', '--prefix', prefix], b.io, deps), 0, b.err.join(''));
    assert.equal(readlinkSync(join(prefix, 'bin', 'devweft')), join('..', 'releases', 'devweft-0.1.0-aaaaaaa'));
    // A build that fails through the launcher is rolled back automatically.
    launcherOk = false;
    const c = io();
    assert.equal(await runUpgradeCommand([good, '--prefix', prefix], c.io, deps), 1);
    assert.match(c.err.join(''), /rolled back/);
    assert.equal(readlinkSync(join(prefix, 'bin', 'devweft')), join('..', 'releases', 'devweft-0.1.0-aaaaaaa'));
    // A file that is not a devweft build changes nothing.
    const d = io();
    assert.equal(await runUpgradeCommand([good, '--prefix', prefix], d.io, { ...deps, run: () => ({ status: 0, stdout: 'hello' }) }), 1);
    assert.match(d.err.join(''), /nothing changed/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
