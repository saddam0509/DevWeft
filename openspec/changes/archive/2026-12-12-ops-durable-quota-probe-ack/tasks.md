# Tasks

## 1. Specification Alignment

- [x] 1.1 Create `specs/development-architect-lease/spec.md` delta covering bounded probes and durable evidence. Verified against 57f1886 implementation (`parse_quota_reset`, `_record_classifications`, `_probe_acked`, `lease probe-ack`).
- [x] 1.2 Update existing `development-architect-lease` requirements for ordered recovery (preserving all six living scenarios) and leave durable notification unchanged (57f1886 does not directly change it).

## 2. Verification

- [x] 2.1 Run `openspec validate ops-durable-quota-probe-ack --strict` and record the exact exit/result. Result: `Change 'ops-durable-quota-probe-ack' is valid`, exit 0.
- [x] 2.2 Verify that all added/modified requirements are covered by the scenarios in the new spec delta (all six living ordered-recovery scenarios preserved verbatim; new scenarios added for failed-backup transfer, expired-banner probe-ack recovery, new-error invalidation, stable relative deadline, distinct-error episode, correlated ack, wrong-nonce refusal, and no-authority).

## 3. Documentation Update (post-review, not in this draft)

- [x] 3.1 Update `PROJECT-STATUS.md` to reflect the reconciled specification (after architect review/integration).
- [x] 3.2 Update `SESSION-HANDOVER.md` with any relevant findings from the reconciliation (after architect review/integration).

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.
