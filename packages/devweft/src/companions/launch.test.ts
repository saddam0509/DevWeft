import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchCompanion } from './index.ts';
import type { CompanionLaunchTarget } from './index.ts';

// R-P01h task 3.1 (DW-025; ADR-017/018/021; design D3): launch on explicit
// action only, gate-first. Detect/list/import never reach this seam; the
// opener runs only after an explicit user action AND the R-P01e route gate
// allows dispatch.

function recorder() {
  const calls: CompanionLaunchTarget[] = [];
  return { calls, opener: async (t: CompanionLaunchTarget) => { calls.push(t); } };
}

test('explicit launch on an eligible route opens the companion loopback target', async () => {
  const { calls, opener } = recorder();
  const out = await launchCompanion({
    companionId: 'opendesign', explicitAction: true, routeClass: 'local', opener,
  });
  assert.equal(out.launched, true);
  if (!out.launched) return;
  assert.equal(out.companionId, 'opendesign');
  assert.deepEqual(out.target, { kind: 'loopback-url', target: 'http://127.0.0.1:47457' });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], out.target);
});

test('without an explicit action nothing launches, even on an eligible route', async () => {
  const { calls, opener } = recorder();
  for (const explicitAction of [false, undefined] as const) {
    const out = await launchCompanion({
      companionId: 'opendesign', explicitAction, routeClass: 'local', opener,
    });
    assert.equal(out.launched, false);
    if (out.launched) continue;
    assert.equal(out.reason, 'no-explicit-action');
    assert.match(out.detail, /explicit/i);
    assert.ok(out.alternatives.length > 0);
  }
  assert.equal(calls.length, 0, 'opener never ran without an explicit action');
});

test('gate-first: an unknown route is refused before the opener runs, with alternatives', async () => {
  const { calls, opener } = recorder();
  const out = await launchCompanion({
    companionId: 'opendesign', explicitAction: true, routeClass: 'unknown', opener,
  });
  assert.equal(out.launched, false);
  if (out.launched) return;
  assert.equal(out.reason, 'route-unknown');
  assert.ok(out.alternatives.some((a) => /Mermaid/i.test(a)));
  assert.equal(calls.length, 0);
});

test('gate-first: a may-be-paid companion on a paid route is refused without config allowance', async () => {
  const { calls, opener } = recorder();
  const out = await launchCompanion({
    companionId: 'pencil', explicitAction: true, routeClass: 'paid', opener,
  });
  assert.equal(out.launched, false);
  if (out.launched) return;
  assert.equal(out.reason, 'companion-may-be-paid');
  assert.equal(calls.length, 0);

  const allowed = await launchCompanion({
    companionId: 'pencil', explicitAction: true, routeClass: 'paid', allowPaidRoute: true, opener,
  });
  assert.equal(allowed.launched, true);
  assert.equal(calls.length, 1);
});

test('a companion making no model call launches on explicit action regardless of route hints', async () => {
  const { calls, opener } = recorder();
  const out = await launchCompanion({
    companionId: 'excalidraw', explicitAction: true, routeClass: 'unknown', opener,
  });
  assert.equal(out.launched, true);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], { kind: 'loopback-url', target: 'http://127.0.0.1:3000' });
});

test('unknown and candidate companions fail closed (throw), opener never runs', async () => {
  const { calls, opener } = recorder();
  await assert.rejects(
    launchCompanion({ companionId: 'no-such', explicitAction: true, routeClass: 'local', opener }),
    /unknown design companion: no-such/,
  );
  await assert.rejects(
    launchCompanion({ companionId: 'openpencil', explicitAction: true, routeClass: 'local', opener }),
    /unknown design companion: openpencil/,
  );
  assert.equal(calls.length, 0);
});

test('a failing opener is reported, never claimed launched', async () => {
  const out = await launchCompanion({
    companionId: 'opendesign', explicitAction: true, routeClass: 'local',
    opener: async () => { throw new Error('no display'); },
  });
  assert.equal(out.launched, false);
  if (out.launched) return;
  assert.equal(out.reason, 'opener-failed');
  assert.match(out.detail, /no display/);
});

test('the built-in Mermaid needs no opener: explicit launch reports already available', async () => {
  const { calls, opener } = recorder();
  const out = await launchCompanion({ companionId: 'mermaid', explicitAction: true, opener });
  assert.equal(out.launched, true);
  if (!out.launched) return;
  assert.equal(out.target.kind, 'built-in');
  assert.equal(calls.length, 0, 'built-in companion spawns nothing');
});
