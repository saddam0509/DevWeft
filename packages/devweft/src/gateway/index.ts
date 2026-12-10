// Gateway port (M2-05, #36; ADR-015 as amended by ADR-038): a read-only
// evidence port. It resolves one gateway alias to the upstream members the
// gateway can select, for the pure `resolveGatewayRoute` (M2-02). It never
// decides eligibility and never routes inference; unknown or partial
// topology surfaces as `members: undefined`, never as an empty or guessed
// list. Config wiring is M2-08; LLM routing through a gateway is out of
// scope here. Multiple adapters may implement this port (OmniRoute first,
// Magpie as an alternative per ADR-015).

import type { GatewayMemberEvidence, GatewayRouteRequest } from '../models/index.ts';
import { createOmniRouteGateway } from './omniroute.ts';

export type { GatewayMemberEvidence, GatewayRouteRequest };
export { createOmniRouteGateway };

/** Read-only gateway evidence port. Implementations must fail closed. */
export interface Gateway {
  /** Resolve one alias; `members` is undefined when topology is unknown. */
  resolveRoute(alias: string): Promise<GatewayRouteRequest>;
  /** Release registrations held by this gateway (idempotent). */
  close(): void;
}

/** Injected OmniRoute connection values; no config or credential reads. */
export interface OmniRouteGatewayOptions {
  /** Loopback base URL, e.g. `http://localhost:20128`. Required. */
  baseUrl: string;
  /** Optional Bearer token sent on management reads; never persisted. */
  token?: string | undefined;
  /** Per-request timeout in milliseconds. Default 10_000. */
  timeoutMs?: number | undefined;
  /** fetch implementation; defaults to the global built-in fetch. */
  fetch?: (typeof fetch) | undefined;
}
