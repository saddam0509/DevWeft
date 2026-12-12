# Design

## Context

- Suite: `scripts/ops/test_devweft_watchdog.py` (stdlib `unittest`, inserts its
  own directory on `sys.path` and imports `devweft_watchdog`; no `__init__.py`
  needed because Python 3 namespace packages resolve `scripts.ops.*` from the
  repo root). Local evidence on base `3e31d5e`: `python3 -m unittest
  scripts.ops.test_devweft_watchdog` — **195 tests OK in ~3.5 s** (Python 3.14.4);
  the file-path form `scripts/ops/test_devweft_watchdog.py` also passes.
- Current CI (`.github/workflows/ci.yml`): jobs `check`, `typecheck`, `sea`,
  `sandbox-os` — all Node-based, every action SHA-pinned
  (`actions/checkout`, `actions/setup-node`), `permissions: contents: read`,
  no `pull_request_target`, no secrets.
- The living `development-architect-lease` spec (416 lines) covers watchdog
  behaviour but says nothing about CI gating; no ops doc enumerates CI jobs, so
  no docs edit is warranted (AGENTS.md: workers never edit living specs).

## Goals / Non-Goals

**Goals:**
- A dedicated lightweight `watchdog` job on `ubuntu-latest`: checkout +
  preinstalled `python3` + the unittest suite; no Node/npm, no secrets, no
  network services.

**Non-Goals:**
- No watchdog logic/test changes, no provider/OmniRoute/DSH config, no sandboxing
  changes, no matrix across OSes or Python versions.

## Decisions

1. **Dedicated `watchdog` job, not a step in `check`.** A step inside `check`
   would force the Node toolchain (setup-node, `npm ci`) even though the suite
   is pure Python stdlib, and would hide failures behind the heavy job. A
   separate job keeps the gate fast (~seconds), independently named in the
   checks list, and matches the existing per-concern job split
   (`typecheck`, `sea`, `sandbox-os`).
2. **Use the runner's preinstalled `python3`; no `setup-python` step.**
   `ubuntu-latest` images ship Python 3.12+ (suite needs only stdlib 3.9+
   features: `zoneinfo`; tzdata is part of the runner image). A
   `setup-python` step was implemented first, then dropped: the existing
   guard test `scripts/ci-workflow.test.ts` allowlists only
   `actions/(checkout|setup-node)` SHA pins and fails on any other action
   ref, and that test file is outside this task's allowed files
   (IMPL-AUDIT-04). Keeping the job to checkout + preinstalled python keeps
   the `check` job green with zero out-of-scope edits. Follow-up the
   architect may prefer: extend the allowlist regex with `setup-python` and
   add the pinned step (v5.6.0 = `a26af69be951a213d495a4c3e4e4022e16d87065`)
   for an explicitly pinned interpreter.
3. **Dotted-module invocation `python3 -m unittest scripts.ops.test_devweft_watchdog`**
   from the repo root, matching the historical local command and the archived
   change records; verified green locally (195 tests).
4. **No docs edit.** No existing ops doc lists CI jobs (only historical mentions
   of the `sandbox-os` job in `ARCHITECT-HANDOVER.md`, which workers must not
   edit); the task allows skipping docs in that case.

## Risks / Trade-offs

- **Runner Python is image-provided, not pinned:** `ubuntu-latest` floats to
  newer images over time. The suite is stdlib-only and version-tolerant
  (3.9+; verified on 3.14.4 locally), so drift risk is minimal; the architect
  follow-up in Decision 2 pins the interpreter if desired.
- **Local runner difference:** the local evidence used Python 3.14.4 while CI
  will use the ubuntu-latest image's python3 (3.12+). The suite passed on
  both historically (195 tests) and uses no version-specific APIs beyond
  `zoneinfo`.
- **None for cost/security:** read-only permissions inherited; no secrets; no
  extra network beyond action download, same as existing jobs.
