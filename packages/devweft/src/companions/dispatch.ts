// Companion model-route gate (DW-025; ADR-021; brief QA-07; change
// design-companions task 3.4, R-P01e): before work is dispatched to a
// companion that calls a model, its model route must be eligible under the
// spend policy. An unknown or unverifiable route is refused always; a paid
// route — or a companion whose cost is unknown/paid ("may be paid", ADR-021)
// — is refused unless the caller explicitly allows paid use in config (the
// R-P04b preflight precedent: the free-only posture blocks a possible paid
// fallback unless explicitly permitted). Every refusal names the eligible
// alternatives. Pure and deterministic: no I/O, no network, no dispatch —
// this gate only decides; launching stays a later task (3.1).
import { BUILT_IN_MERMAID, DESIGN_COMPANIONS, isMayBePaid, listDesignCompanions } from './catalogue.ts';
import type { CompanionCostClass } from './catalogue.ts';

/**
 * The cost class of the model route a companion would call, as far as anyone
 * has verified. `unknown` (or an omitted route) is unverifiable and always
 * refused; `paid` needs the explicit config allowance.
 */
export type CompanionRouteClass = 'local' | 'free-tier' | 'free-local' | 'paid' | 'unknown';

/** One pre-dispatch route question for a companion. */
export interface CompanionDispatchRequest {
  companionId: string;
  /** The companion's catalogue cost class (unknown cost counts as paid). */
  costClass: CompanionCostClass;
  /** Verified route class; omit when nobody has verified the route. */
  routeClass?: CompanionRouteClass | undefined;
  /** False when the companion makes no model call at all (e.g. Excalidraw). */
  modelCall?: boolean | undefined;
  /**
   * Explicit config permission to use a paid route (R-P04b precedent). Bound
   * by serve from config — never accepted from a request body. Defaults
   * false (free-only posture).
   */
  allowPaidRoute?: boolean | undefined;
}

export type CompanionDispatchBlockReason =
  | 'route-unknown'
  | 'route-paid'
  | 'companion-may-be-paid';

/** The gate's decision: allowed, or refused before dispatch with alternatives. */
export interface CompanionDispatchResult {
  allowed: boolean;
  /** Present exactly when refused. */
  reason?: CompanionDispatchBlockReason;
  /** Human-readable reason, safe to show the user. */
  detail: string;
  /** Eligible alternatives named on every refusal (spec: alternatives shown). */
  alternatives: string[];
}

function freeAlternatives(excludeId: string): string[] {
  const names = listDesignCompanions(DESIGN_COMPANIONS)
    .filter((view) => !view.mayBePaid && view.id !== excludeId)
    .map((view) => view.name);
  const out = [
    ...names.map((name) => `Use ${name}, a free companion`),
    `Use ${BUILT_IN_MERMAID.name}, the built-in free diagram route`,
    'Import exported design files (PNG, SVG, .excalidraw, .penpot) manually',
  ];
  return [...new Set(out)];
}

function refused(
  request: CompanionDispatchRequest,
  reason: CompanionDispatchBlockReason,
  detail: string,
): CompanionDispatchResult {
  return { allowed: false, reason, detail, alternatives: freeAlternatives(request.companionId) };
}

/**
 * Decide whether work may be dispatched to a companion that calls a model.
 * Fail closed: an unknown route is refused even when paid use is explicitly
 * allowed; a paid route (or a may-be-paid companion) is refused unless the
 * caller's config explicitly allows paid use. A companion that makes no
 * model call is never blocked by its route.
 */
export function checkCompanionDispatch(request: CompanionDispatchRequest): CompanionDispatchResult {
  const routeClass = request.routeClass ?? 'unknown';
  if (request.modelCall === false) {
    return { allowed: true, detail: 'this companion makes no model call; no route to check', alternatives: [] };
  }
  if (routeClass === 'unknown') {
    return refused(
      request,
      'route-unknown',
      'the model route is unknown or unverifiable, so dispatch is refused before any request is sent',
    );
  }
  const allowPaid = request.allowPaidRoute === true;
  if (isMayBePaid(request.costClass) && !allowPaid) {
    return refused(
      request,
      'companion-may-be-paid',
      'this companion may be paid (unknown cost counts as paid), so dispatch is refused unless paid use is explicitly allowed in config',
    );
  }
  if (routeClass === 'paid' && !allowPaid) {
    return refused(
      request,
      'route-paid',
      'the model route is paid, so dispatch is refused unless paid use is explicitly allowed in config',
    );
  }
  return {
    allowed: true,
    detail: allowPaid
      ? 'route is eligible (paid use explicitly allowed by config)'
      : 'route is eligible',
    alternatives: [],
  };
}
