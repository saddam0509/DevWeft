## 1. OpenSpec

- [x] 1.1 Create change `ops-architect-activation-protocol` (proposal, delta on `development-architect-lease`, design, tasks) tracing MM-02/R-B04, DW-010/DW-024, ADR-040; `openspec validate ops-architect-activation-protocol --strict` clean.

## 2. Watchdog implementation (`scripts/ops/devweft_watchdog.py`)

- [x] 2.1 Add `INSTRUCTION_FILES`, digest helpers (per-file sha256, aggregate, changed-files), read-only `instructions digest` command. Proved by new tests in `scripts/ops/test_devweft_watchdog.py` (stable/order-fixed digest; changes when any listed file changes).
- [x] 2.2 Extend `lease ack --instructions <digest>` recording `acked_instructions` under the lease lock; legacy ack unchanged. Proved by tests (matching ack shows matched; legacy ack reported not punished).
- [x] 2.3 Report matched/mismatch/not-acknowledged in `lease check` (holder) and `status`; mismatch finding in `assess()` → exactly one bounded notice per new digest via queued notify, no failover. Proved by tests (one notice per digest, no failover, re-ack clears).

## 3. Documentation

- [x] 3.1 Add concise numbered "Architect activation protocol" section to `docs/operations/ARCHITECT-HANDOVER.md` with exact `lease check` / `instructions digest` / `lease ack --instructions` commands; add one pointer line to `AGENTS.md`.

## 4. Validation

- [x] 4.1 Run `cd scripts/ops && python3 -m unittest test_devweft_watchdog` (baseline 219; report new total) and `openspec validate ops-architect-activation-protocol --strict` (zero warnings). Evidence (worker worktree): 225 tests OK (+6 R-B04); `openspec validate ops-architect-activation-protocol --strict` valid; real-tree `instructions digest` smoke printed; no live watchdog/lease touched.
- [ ] 4.2 Architect (REVIEW): rerun suite, run `instructions digest` and read-only `lease check`/`status` against a scratch `DEVWEFT_WATCHDOG_HOME` for Claude/Codex/Grok verification; archive after approval. (PROJECT-STATUS/SESSION-HANDOVER updates are the architect's at integration — not this worker.)
