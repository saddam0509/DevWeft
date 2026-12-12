# Design

## Context

The watchdog (57f1886) has already implemented the technical mechanisms for durable quota handling (using `quota_evidence` and `banner_hash` in `state.json`) and probe acknowledgements (using nonces in the lease). The `development-architect-lease` specification (ADR-040) must now be formally updated to reflect these requirements to ensure future development remains consistent with the current behavior.

## Goals / Non-Goals

**Goals:**
- Formalize the relationship between the watchdog's "unavailability" classifications and the recovery lifecycle.
- Define the technical contract for "availability evidence" (`verified_ts`, `reset_ts`, `banner_hash`, `first_ts`).
- Explicitly document the requirement for nonce-based probe acknowledgements.

**Non-Goals:**
- Implementing any new watchdog features.
- Changing the existing `development-architect-lease` structure in the lease file itself (beyond adding the `probe` record).
- Modifying Agent Manager's internal state or task queue logic.

## Decisions

**Decision: Probe/Ack Lifecycle via Lease Record**
- **Rationale**: Using the `probe` field in the lease file allows the watchdog to track the current epoch's probe attempt and the target's response (nonce + timestamp) in a single, atomic location.
- **Alternatives Considered**: Using `state.json` for probe tracking.
  - *Drawback*: `state.json` is not part of the lease handshake; the lease record is the authoritative source for the current epoch's transition.

**Decision: Banner Hashing for Quota Stability**
- **Rationale**: Using a SHA-256 signature of the quota banner text (`banner_hash` in `quota_evidence`) prevents a "moving target" problem where a relative reset time (e.g., "resets in 45m") is parsed differently in each poll, potentially causing unstable reset timestamps.
- **Alternatives Considered**: Plain text comparison.
  - *Drawback*: Text-based comparison is fragile to minor terminal wrapping or extra whitespace.

## Risks / Trade-offs

- [Risk] Parsing errors in highly variable terminal outputs. → [Mitigation] Use a robust regex that captures both absolute (clock time) and relative (duration) formats, and anchor the search to the last known error in the pane.
- [Risk] Probe frequency vs. quota preservation. → [Mitigation] The watchdog already enforces `max_probes` (default 12) and `probe_interval_s` (default 1800) from `DEFAULTS` (configurable via `cfg`) in `_bounded_probe`; a probe is gated until a known `reset_at` has passed, with a `newly_due` bypass when the reset has just passed since the last probe.

## State and Verification Notes

- **Quota evidence fields** (`state.json` -> `quota_evidence[sid]`): `reset_ts`, `banner_hash`, `first_ts`, `last_ts`, `verified_ts`. Anchored at episode start (`first`); a changed `banner_hash` starts a new deadline and clears `verified_ts`.
- **Probe record** (lease `probe[target]`): `{epoch, n, t, session_id, nonce}` on issue; adds `ack_t`, `ack_epoch` on correlated `lease probe-ack`.
- **Nonce probes require explicit acknowledgement**: a probe issued with a nonce is only credited when the exact target session runs `lease probe-ack --nonce <nonce>` with matching session ID; a missed working observation does not substitute (`_sustained_available` returns false for nonce-bearing records, scripts/ops/devweft_watchdog.py:499-500).
- **Nonce-less legacy path (described separately, not a spec requirement)**: pre-nonce probe records (no `nonce` field) may still be credited by a subsequent `working` observation that postdates the probe (`check()` correlates via `_record_probe_ack`, scripts/ops/devweft_watchdog.py:2644-2645). This legacy behavior is retained for compatibility but is not the normative path above.
- **Verification (modeled)**: `check()` promotes a target to `available` only when both axes hold together (watchdog classification `quota` AND Agent Manager session state `idle`/`finished`, scripts/ops/devweft_watchdog.py:2632-2633), plus `ack_t >= reset_ts`, the banner hash is unchanged, and no later Agent Manager `last_fail` postdates the acknowledgement. This was modeled in deterministic unit tests (`ActualTerminalRecovery`); no live workload experiment is claimed in this change.
- **Platform variance**: `quota_timezone` config (IANA name, default `None` = CLI local zone) affects clock-time parsing only; relative forms are zone-independent. No OS-specific behaviour difference is introduced by this reconciliation.

## Migration Plan

N/A (This is a specification update for existing behavior).

## Open Questions

None for this reconciliation. `probe_interval_s` / `max_probes` are already configurable via `cfg` with `DEFAULTS` fallbacks.
