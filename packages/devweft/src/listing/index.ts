// Listing port (ADR-021; M2-08a): live model listing from the runner
// (OpenCode `opencode models`) and, for gateway aliases, the gateway's
// routes. Other modules import only this file. Node built-ins only; no
// network calls in tests — the runner is injected.

export { createOpenCodeListing, parseModelLines } from './listing.ts';
export type {
  ListingResult,
  ListingRunner,
  ListingRunOptions,
  ListingRunResult,
  ListingSource,
  OpenCodeListingOptions,
} from './listing.ts';
