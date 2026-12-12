# Tasks — ops-watchdog-handback-recovery (#111)

Work on branch `task/ops-watchdog-handback-recovery` from **verified** `docs/foundation`
tip (never `origin/main`). Edit only the files listed. No OmniRoute/DSH/AM security
changes. Do **not** restart the live watchdog (architect does that after review).
Do **not** run `lease handover` or mutate the live lease file. Tick boxes; report
`Skills applied:` with evidence.

## 1. Reproduce + fix recovery exclusion

- [ ] **1.1** Add a regression in `scripts/ops/test_devweft_watchdog.py` that builds an
  epoch-9-shaped lease: acked holder `architect-backup-grok`, history transfer with
  `tried` containing `architect-backup` / `architect-backup-grok`,
  `handback_requested` toward Codex. Assert today's planner incorrectly excludes Codex
  OR assert the fixed planner includes Codex in the probe/recovery candidate set.
  - Files: `scripts/ops/test_devweft_watchdog.py`
  - Check: `python3 -m pytest scripts/ops/test_devweft_watchdog.py -q -k epoch9` (or
    `python3 scripts/ops/test_devweft_watchdog.py` focused runner used by this repo)

- [ ] **1.2** Fix `_tried_names` / `plan_lease` so recovery-probe paths under an acked
  backup holder do **not** permanently exclude higher-priority names that only appear
  on the successful transfer that installed the current holder. Keep failed-activation /
  ack-timeout retry exclusions for that sequence only.
  - Files: `scripts/ops/devweft_watchdog.py` (`_tried_names`, `plan_lease` ~L986–1073)
  - Check: epoch-9 regression green; existing activation-failed retry tests still pass

## 2. Unknown reset → bounded periodic verification

- [ ] **2.1** Regression: quota-classified Codex with `reset_ts=None` is **not**
  permanently `probe-gated`/`no-reset`; a bounded `probe-primary` (or equivalent) is
  allowed when budget/interval permit. Separate case: known **future** `reset_ts`
  still yields `before-reset` / no probe.
  - Files: `scripts/ops/test_devweft_watchdog.py`

- [ ] **2.2** Fix `_bounded_probe` (~L810–863): when reset is None, use budget+interval
  path; when `now < reset_at`, keep hard gate. Update any status/refusal copy that
  claimed permanent no-reset if needed.
  - Files: `scripts/ops/devweft_watchdog.py`
  - Check: new + existing probe tests green

## 3. Cross-architect evidence identity

- [ ] **3.1** Regression: calling evidence lookup for Grok with `sid=None` must not
  return Codex's legacy record; status/quota_by_name must not display Codex
  `banner_hash` / first/last under Grok when those fields belong to Codex's session.
  - Files: `scripts/ops/test_devweft_watchdog.py`

- [ ] **3.2** Fix `_quota_evidence_for_name` (~L579–598) and any status assembly that
  copies fields without identity checks; add safe reconcile for contaminated by-name
  rows.
  - Files: `scripts/ops/devweft_watchdog.py`
  - Check: contamination tests green; Grok/Codex status fields diverge correctly in fixture

## 4. Handback plan + suite gate

- [ ] **4.1** Regression: with Grok holding, Codex verified available, valid
  handback_ready_meta / requested target, planner emits the automatic handback /
  handback-request sequence (not `nothing` solely due to tried/no-reset/contamination).
  - Files: `scripts/ops/test_devweft_watchdog.py`

- [ ] **4.2** Run the full watchdog unit suite; tick OpenSpec tasks; leave live
  watchdog untouched. Document Skills applied + test command output in the finish report.
  - Check: `python3 -m pytest scripts/ops/test_devweft_watchdog.py -q` (or repo-standard
    invocation) exit 0; `openspec validate ops-watchdog-handback-recovery --strict`

## Worker skills

```
skills:
  - openspec-apply-change (compatible — tick tasks against this change)
  - graphify (compatible — only if locating callers; prefer the line anchors above)
skills_forbidden:
  - lease handover / lease file mutation
  - watchdog stop/start on the live host (architect-only after review)
  - OmniRoute / DSH / Agent Manager security edits
  - paid model routes
```

## Files allowed

- `scripts/ops/devweft_watchdog.py`
- `scripts/ops/test_devweft_watchdog.py`
- `openspec/changes/ops-watchdog-handback-recovery/tasks.md` (tick only)

## Acceptance

- All four defect classes have failing-then-passing regression coverage.
- No live lease mutation; OA-20 claim untouched.
- Finish report includes: Skills applied, test summary, key function diffs, and a note
  that watchdog restart is deferred to the architect.
