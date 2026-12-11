## 1. Existing watchdog

- [ ] 1.1 Update assessment in scripts/ops/devweft_watchdog.py and deterministic tests to distinguish dialogs, actual activity, ready independent work, completed workers, stale claims and empty or fully blocked queues.
- [ ] 1.2 Update finding delivery and persistence in the watchdog and tests. Cover verified delivery, held wake-up, acknowledgement, duplicate/restart behaviour and lease fencing.
- [ ] 1.3 Validate all twelve owner scenarios using isolated fixtures and a disposable Agent Manager drill. Run targeted unittest and strict OpenSpec validation.

## 2. Review and records

- [ ] 2.1 Independently review the diff and runtime evidence, update ADR-039/040, PROJECT-STATUS.md and SESSION-HANDOVER.md, then validate with openspec validate --strict.
