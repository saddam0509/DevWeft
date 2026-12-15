import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkCompanionDispatch } from './index.ts';
import type { CompanionDispatchRequest, CompanionRouteClass } from './index.ts';

// R-P01e task 3.4 (DW-025; ADR-021; brief QA-07 — fail closed when a
// companion's model route is unknown or paid): the pure pre-dispatch gate.
// Unknown route ⇒ closed, always. Paid route ⇒ closed unless the caller's
// explicit config allows it (R-P04b preflight precedent: free-only posture
// blocks a possible paid fallback). Companions that make no model call, and
// companions with an evidenced free route, pass. Every refusal names the
// eligible alternatives.

function req(over: Partial<CompanionDispatchRequest> = {}): CompanionDispatchRequest {
  return {
    companionId: 'opendesign',
    costClass: 'free-local',
    routeClass: 'local',
    ...over,
  };
}

const ROUTES: [CompanionRouteClass | undefined, Partial<CompanionDispatchRequest>][] = [
  ['local', {}],
  ['free-tier', { costClass: 'free' }],
  ['free-local', {}],
];

test('a companion making no model call is never blocked by route class', () => {
  for (const routeClass of ['local', 'unknown', 'paid', 'free-tier', undefined] as const) {
    const out = checkCompanionDispatch(req({ modelCall: false, routeClass }));
    assert.equal(out.allowed, true, `routeClass=${routeClass}`);
    assert.equal(out.reason, undefined);
  }
});

test('an evidenced free route passes (local, free-tier, free-local)', () => {
  for (const [routeClass, over] of ROUTES) {
    const out = checkCompanionDispatch(req({ routeClass, ...over }));
    assert.equal(out.allowed, true, `routeClass=${routeClass}`);
    assert.equal(out.reason, undefined);
  }
});

test('unknown route is refused before dispatch, even when paid use is explicitly allowed (scenario: Unknown provider is refused; QA-07)', () => {
  for (const routeClass of ['unknown', undefined] as const) {
    const out = checkCompanionDispatch(req({ routeClass, allowPaidRoute: true }));
    assert.equal(out.allowed, false, `routeClass=${routeClass}`);
    assert.equal(out.reason, 'route-unknown');
    assert.ok(out.alternatives.length > 0, 'alternatives shown');
    assert.match(out.detail, /unknown/i);
  }
});

test('paid route is refused unless explicitly allowed by config (QA-07)', () => {
  const closed = checkCompanionDispatch(req({ routeClass: 'paid' }));
  assert.equal(closed.allowed, false);
  assert.equal(closed.reason, 'route-paid');
  assert.ok(closed.alternatives.length > 0, 'alternatives shown');
  assert.match(closed.detail, /paid/i);

  const explicitlyAllowed = checkCompanionDispatch(req({ routeClass: 'paid', allowPaidRoute: true }));
  assert.equal(explicitlyAllowed.allowed, true);
  assert.equal(explicitlyAllowed.reason, undefined);
  assert.match(explicitlyAllowed.detail ?? '', /explicitly allowed/i);
});

test('a may-be-paid companion is refused without an explicit allow, whatever its route (unknown cost = paid, ADR-021)', () => {
  for (const costClass of ['unknown', 'paid'] as const) {
    for (const routeClass of ['local', 'free-tier', 'paid'] as const) {
      const out = checkCompanionDispatch(req({ costClass, routeClass }));
      assert.equal(out.allowed, false, `costClass=${costClass} routeClass=${routeClass}`);
      assert.equal(out.reason, 'companion-may-be-paid');
      assert.ok(out.alternatives.length > 0);
    }
    // An unknown route is the stronger refusal: it stays closed even with
    // the explicit allowance, so it is reported first.
    const unknownRoute = checkCompanionDispatch(req({ costClass, routeClass: 'unknown', allowPaidRoute: true }));
    assert.equal(unknownRoute.allowed, false);
    assert.equal(unknownRoute.reason, 'route-unknown');
  }
  // The explicit config allowance is the only way past a may-be-paid
  // companion, and it never rescues an unknown route.
  const allowed = checkCompanionDispatch(req({ costClass: 'unknown', routeClass: 'paid', allowPaidRoute: true }));
  assert.equal(allowed.allowed, true);
  const unknownStillClosed = checkCompanionDispatch(req({ costClass: 'unknown', routeClass: 'unknown', allowPaidRoute: true }));
  assert.equal(unknownStillClosed.allowed, false);
  assert.equal(unknownStillClosed.reason, 'route-unknown');
});

test('free-byok companions pass on a free route and still fail closed on an unknown route', () => {
  const ok = checkCompanionDispatch(req({ companionId: 'open-codesign', costClass: 'free-byok', routeClass: 'free-tier' }));
  assert.equal(ok.allowed, true);
  const closed = checkCompanionDispatch(req({ companionId: 'open-codesign', costClass: 'free-byok', routeClass: 'unknown' }));
  assert.equal(closed.allowed, false);
  assert.equal(closed.reason, 'route-unknown');
});

test('refusals name the eligible alternatives: free companions and the built-in Mermaid', () => {
  const out = checkCompanionDispatch(req({ companionId: 'pencil', costClass: 'unknown', routeClass: 'unknown' }));
  assert.equal(out.allowed, false);
  const joined = out.alternatives.join(' ');
  assert.match(joined, /OpenDesign/);
  assert.match(joined, /Mermaid/);
  // A refused companion never lists itself as an alternative: when
  // OpenDesign's own route is unverifiable it is not offered back.
  const selfRefused = checkCompanionDispatch(req({ routeClass: 'unknown' }));
  assert.equal(selfRefused.allowed, false);
  assert.equal(selfRefused.alternatives.some((a) => a.includes('OpenDesign')), false);
  assert.ok(selfRefused.alternatives.some((a) => a.includes('Mermaid')));
});

test('the gate is pure and deterministic: same input, same decision', () => {
  const a = checkCompanionDispatch(req({ routeClass: 'paid' }));
  const b = checkCompanionDispatch(req({ routeClass: 'paid' }));
  assert.deepEqual(a, b);
});
