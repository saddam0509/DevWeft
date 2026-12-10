import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gatewayTokenDoctorInfo, overlayDoctorInfo } from './doctor.ts';
import { Platform } from '../platform/index.ts';

// M8-02 (#74): doctor reports the real Windows ACL verdict for the overlay
// and gateway-token lines instead of the M6 deferral warnings. The ACL
// seam is injected so both verdicts are asserted on any host; a real
// win32 round-trip is guarded at the bottom.

const okAcl = { ok: true, problems: [] as string[] };
const badAcl = { ok: false, problems: ['extra principal: BUILTIN\\Users'] };

function tempConfig(overlay = true): string {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-doctor-'));
  if (overlay) {
    writeFileSync(
      join(dir, 'reviewed-overlay.json'),
      JSON.stringify({
        schema: 'urn:devweft:schema:reviewed-overlay:v1',
        entries: [{
          provider: 'local', model: 'fake-runner', access: 'local', toolCall: true,
          reviewedBy: 'owner', reviewedAt: '2026-12-10', evidence: 'checked locally',
        }],
      }),
      { mode: 0o600 },
    );
  }
  return dir;
}

test('overlay loaded under an owner-only root reports ok (no deferred warning)', () => {
  const dir = tempConfig();
  try {
    const checked: string[] = [];
    const info = overlayDoctorInfo(dir, {
      aclCheck: (target) => {
        checked.push(target);
        return okAcl;
      },
      platform: 'win32',
    });
    assert.equal(info.status, 'ok');
    assert.deepEqual(checked, [join(dir, 'reviewed-overlay.json'), dir]);
    assert.ok(!/deferred/i.test(info.detail), info.detail);
    assert.equal(info.entries?.length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('overlay file with its own extra principal warns even when its directory is owner-only', () => {
  const dir = tempConfig();
  try {
    const info = overlayDoctorInfo(dir, {
      aclCheck: (target) => target.endsWith('.json')
        ? { ok: false, problems: [`extra principal on ${target}: BUILTIN\\Users`] }
        : okAcl,
      platform: 'win32',
    });
    assert.equal(info.status, 'warn');
    assert.match(info.detail, /BUILTIN\\Users/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('overlay under a non-owner-only root warns naming the precise problem', () => {
  const dir = tempConfig();
  try {
    const info = overlayDoctorInfo(dir, { aclCheck: () => badAcl, platform: 'win32' });
    assert.equal(info.status, 'warn');
    assert.match(info.detail, /BUILTIN\\Users/);
    assert.ok(!/deferred/i.test(info.detail), info.detail);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('gateway token under an owner-only root reports ok with the fallback warning', () => {
  const dir = tempConfig(false);
  try {
    writeFileSync(join(dir, 'gateway-token'), 'tok-doctor-test\n', { mode: 0o600 });
    const info = gatewayTokenDoctorInfo(dir, { aclCheck: () => okAcl, platform: 'win32' });
    assert.equal(info.status, 'ok');
    assert.ok(info.fallbackWarning?.includes('file fallback'));
    assert.ok(!/skipped on Windows/i.test(info.detail), info.detail);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('gateway token file with its own extra principal warns even when its directory is owner-only', () => {
  const dir = tempConfig(false);
  try {
    writeFileSync(join(dir, 'gateway-token'), 'tok-doctor-test\n', { mode: 0o600 });
    const info = gatewayTokenDoctorInfo(dir, {
      aclCheck: (target) => target.endsWith('gateway-token')
        ? { ok: false, problems: [`extra principal on ${target}: BUILTIN\\Users`] }
        : okAcl,
      platform: 'win32',
    });
    assert.equal(info.status, 'warn');
    assert.equal(info.refusedReason, 'owner-only-file-not-owner-only');
    assert.match(info.detail, /BUILTIN\\Users/);
    assert.ok(info.fallbackWarning?.includes('file fallback'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('gateway token under a non-owner-only root warns naming the precise problem', () => {
  const dir = tempConfig(false);
  try {
    writeFileSync(join(dir, 'gateway-token'), 'tok-doctor-test\n', { mode: 0o600 });
    const info = gatewayTokenDoctorInfo(dir, { aclCheck: () => badAcl, platform: 'win32' });
    assert.equal(info.status, 'warn');
    assert.match(info.detail, /BUILTIN\\Users/);
    assert.ok(info.fallbackWarning?.includes('file fallback'));
    assert.ok(!JSON.stringify(info).includes('tok-doctor-test'), 'token never leaks into doctor info');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const skipWin = { skip: process.platform !== 'win32' ? 'Windows only' : false };

test('real: doctor passes the owner-only check for a token under a fresh root', skipWin, () => {
  const base = mkdtempSync(join(tmpdir(), 'devweft-doctor-win-'));
  try {
    const roots = Platform.paths({ env: { DEVWEFT_HOME: base } });
    Platform.ensureRoots(roots);
    mkdirSync(roots.config, { recursive: true });
    writeFileSync(join(roots.config, 'gateway-token'), 'tok-real-win\n');
    const info = gatewayTokenDoctorInfo(roots.config);
    assert.equal(info.status, 'ok', info.detail);
    assert.equal(Platform.checkOwnerOnlyDir(roots.config).ok, true);
    assert.deepEqual(Platform.checkOwnerOnlyFile(join(roots.config, 'gateway-token')), { ok: true, problems: [] });
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
