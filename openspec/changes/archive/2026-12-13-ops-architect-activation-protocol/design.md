# Design: ops-architect-activation-protocol (R-B04, MM-02)

## Context

ADR-040 lease: `epoch` + `acked_epoch` in `architect-lease.json`; acked via `cmd_lease` `ack` branch (~line 3696) under `_mutate_lease`. Notifications: queued findings via `plan_notifications` (deduped by finding key in `state["notified"]`, delivered in `check()` to the acked holder) and lease messages via `_send_lease_message` (deduplicated per epoch+kind key, persisted in state). No revision of the common instructions is recorded at ack time (MM-02 gap).

## Decisions

- **D1 — Digest recipe.** `INSTRUCTION_FILES` fixed tuple in the task order. Per file: sha256 of raw bytes. Aggregate: sha256 over, for each file in order, `<relpath>\n<hex>\n`. Relative paths are part of the input, so a rename changes the digest. Aggregate printed as the bare hex digest.
- **D2 — Repo root.** Instructions live in the repo, not the watchdog home. Root = `Path(__file__).resolve().parents[2]` for the in-repo script (worktree root), with `DEVWEFT_INSTRUCTIONS_ROOT` override for tests. The live watchdog runs the integration checkout's script copy, whose root is that checkout — correct scope.
- **D3 — Lease field.** `acked_instructions` set only by `lease ack --instructions <digest>` (inside `_ack` under `_mutate_lease`, with a history passthrough kwarg). Legacy ack leaves it unset. No other lease write touches it, so a pre-R-B04 lease file simply lacks the field.
- **D4 — Reporting.** `_instructions_state(lease, root) -> (state, acked, current, changed)` pure helper: `not-acknowledged` when `acked_instructions` is falsy; else compare to current digest → `matched` / `mismatch` + changed relative paths. `lease check` (holder branch only) prints `instructions: matched|mismatch (changed: ...)|not acknowledged` after the epoch line; non-holder refusal unchanged (exit 3, names holder). `status` lease dict gains `acked_instructions`, `instructions`, `instructions_changed`.
- **D5 — Notice path.** `assess()` emits a finding `instructions-mismatch:<current_digest>` (kind `instructions-mismatch`, text exactly "instructions changed since your ack: re-read <changed files> and re-ack") when `acked_instructions` is set and stale. Findings are persisted in `state["notified"]` keyed by that digest key, so repeated passes never re-notify for the same digest; a new digest is a new key → one more notice. Delivery rides the existing queued findings notify in `check()` (holder-acked gating and exhausted suppression already apply; no `type`/keys). The finding is NOT a blocker, so it never triggers failover, freeze, or revocation — `plan_lease` is untouched.
- **D6 — Legacy ack.** `acked_instructions` absent/null → state `not-acknowledged`, reported but never punished; no notice (there is no acked revision to be stale against).
- **D7 — Read-only command.** `instructions digest` prints `digest: <hex>` plus one `<sha256>  <relpath>` line per file; writes nothing; exit 0. Missing file → error exit 2 naming the path (failure state, not a silent empty hash).

## Alternatives rejected

- Hashing the watchdog-home copies: the home holds no instruction copies; the repo worktree is the source of truth.
- Epoch-keyed notice via `_send_lease_message`: an epoch-keyed dedupe would re-notify once per epoch for the same digest and would not survive the holder re-acking without an epoch change. The findings-keyed approach dedupes per digest, which is exactly the bound required.
- Fencing/revoking on mismatch: explicitly out of scope (MM-02: finding only).

## ADR / port references

ADR-040 (lease), DW-010, DW-024. No ports; stdlib (`hashlib`, `pathlib`) only. No ADR conflict; no new dependency.

## Platform differences

None: pure file reads and sha256; identical on Linux/macOS/Windows. Paths printed use POSIX relative paths from `INSTRUCTION_FILES`.

## Open questions

None. The architect-command strings in `activation_text` stay as-is; the activation protocol doc carries the new commands (keeping the activation message short per the bounded-message rules).

## Architect review amendment (2026-12-13)

The MASTER-PROGRAMME task register (section 4, up to section 5) is status, updated after nearly every review. It is excluded from the digest (`INSTRUCTION_EXCLUDED_SECTIONS`) so routine register updates never trigger a re-ack notice; any edit outside it still changes the digest. Test: `test_register_section_edits_do_not_change_digest`.
