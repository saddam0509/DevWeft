// SPDX-License-Identifier: Apache-2.0
// Fuzz-style robustness test for the pack manifest parser (release
// hardening): random and malformed inputs must never crash the parser
// and must always produce a well-shaped validation result.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validatePackManifest, checkPackSchema } from './manifest.ts';

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function randomValue(r: () => number, depth: number): unknown {
  const pick = r();
  if (depth <= 0 || pick < 0.15) {
    // primitives
    const p = r();
    if (p < 0.2) return null;
    if (p < 0.4) return undefined;
    if (p < 0.55) return Math.floor(r() * 1000) - 500;
    if (p < 0.7) return r() < 0.5;
    if (p < 0.85) {
      const len = Math.floor(r() * 40);
      let s = '';
      for (let i = 0; i < len; i++) s += String.fromCharCode(Math.floor(r() * 128));
      return s;
    }
    return '';
  }
  if (pick < 0.5) {
    const n = Math.floor(r() * 6);
    const arr: unknown[] = [];
    for (let i = 0; i < n; i++) arr.push(randomValue(r, depth - 1));
    return arr;
  }
  const n = Math.floor(r() * 6);
  const obj: Record<string, unknown> = {};
  const keys = ['id', 'version', 'name', 'type', 'schemaVersion', 'permissionsRequested', 'offline', 'resources', 'compatibility', 'entrypoint', 'locales', 'dependencies', 'conflicts', 'requiresCapabilities', 'x', 'onInstall', 'hooks'];
  for (let i = 0; i < n; i++) {
    const k = keys[Math.floor(r() * keys.length)] as string;
    obj[k] = randomValue(r, depth - 1);
  }
  return obj;
}

test('fuzz: validatePackManifest never throws and returns a well-shaped result', () => {
  const r = rng(12345);
  for (let i = 0; i < 2000; i++) {
    const input = randomValue(r, 4);
    let result: unknown;
    try {
      result = validatePackManifest(input);
    } catch (e) {
      assert.fail(`validatePackManifest threw on iteration ${i}: ${String(e)}`);
    }
    assert.ok(result !== null && typeof result === 'object', `iteration ${i}: result must be an object`);
    const v = result as { ok: boolean };
    assert.equal(typeof v.ok, 'boolean', `iteration ${i}: ok must be boolean`);
    if (v.ok) {
      assert.ok((result as { pack: unknown }).pack && typeof (result as { pack: unknown }).pack === 'object');
    } else {
      const issues = (result as { issues: unknown }).issues;
      assert.ok(Array.isArray(issues), `iteration ${i}: issues must be an array`);
      for (const issue of issues as { path: unknown; reason: unknown }[]) {
        assert.equal(typeof issue.path, 'string');
        assert.equal(typeof issue.reason, 'string');
      }
    }
  }
});

test('fuzz: checkPackSchema never throws on random input', () => {
  const r = rng(999);
  for (let i = 0; i < 2000; i++) {
    const input = randomValue(r, 3);
    let result: unknown;
    try {
      result = checkPackSchema(input);
    } catch (e) {
      assert.fail(`checkPackSchema threw on iteration ${i}: ${String(e)}`);
    }
    const v = result as { ok: boolean };
    assert.equal(typeof v.ok, 'boolean');
    if (!v.ok) {
      assert.equal(typeof (result as { reason: unknown }).reason, 'string');
    }
  }
});

test('fuzz: oversized serialized input is refused without throwing', () => {
  const big: Record<string, string> = {};
  big.x = 'a'.repeat(300_000);
  const res = validatePackManifest(big);
  assert.equal(res.ok, false);
});
