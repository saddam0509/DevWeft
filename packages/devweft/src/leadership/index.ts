// Leadership port (DW-007, DW-010; ADR-017, ADR-021): per-project architect
// leadership — one fenced lease per project, handover on ineligibility,
// stored-state-only resumption, vacancy recording, anti-flap hold, leadership
// events, and lease expiry/restart reconciliation. Other modules import only
// this file. Node built-ins only; no model calls; no network.
export {
  assertLeadershipFenced,
  reconcileLeadership,
  releaseLeadership,
  renewLeadership,
  storedQueueSnapshot,
  LeadershipError,
} from './leadership.ts';
export type {
  LeadershipAction,
  LeadershipDeps,
  LeadershipOutcome,
  StoredQueueSnapshot,
} from './leadership.ts';
