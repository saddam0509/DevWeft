# Design: Correct the repository-build install-free test claim

## Context

See proposal.md — Why. The living `repository-build` spec claims the
whole suite runs install-free; audit F3 proves that is true only for
the `packages/devweft` core unit tests run directly with
`node --test`, while `packages/web`, `packages/website`, and the
Ink/React surfaces in `packages/devweft` require installed packages
(`npm ci`). Root `package.json` already encodes the split:
`npm test` runs the `packages/*/src/**/*.test.ts` and
`scripts/*.test.ts` globs directly under `node --test`, and CI runs
`npm ci` before `npm run check` and the web/website steps
(`.github/workflows/ci.yml`). The fix is therefore a spec-text
correction — no script, CI, or product-code change is needed or
permitted by this change.

## Goals / Non-Goals

**Goals:**

- Make the living `repository-build` Purpose and its test-related
  requirements state the true split: core install-free, workspace
  after `npm ci`.
- Keep every existing gate at its current strength: `npm ci` then
  `npm run check`, licence check, secret scan, lint gate, typecheck
  behaviour, and pinned OpenSpec strict validation.
- Keep the correction purely declarative: the delta changes what the
  spec promises, not what any script or workflow does.

**Non-Goals:**

- Editing the living spec in this task (the architect archives;
  syncing replaces Purpose and modified requirements only).
- Changing `package.json` scripts, CI jobs, test skip helpers, or
  any product source.
- Making workspace tests install-free, or removing their
  dependency-backed skips.

## Decisions

- **MODIFIED, not REMOVED+ADDED, for the four touched
  requirements.** Each requirement keeps its gate and identity;
  only the install claim (and, for the first, the name/scope) is
  corrected. This preserves requirement continuity for downstream
  references and keeps ADR/DW citations attached where they already
  are. Alternative considered: removing the old install-free
  requirement and adding a new core-only one — rejected because it
  would lose the trace from the original M1 scaffold requirement and
  force a rename of downstream scenario references for no gain.
- **New name scopes the claim to the core:** the first requirement is
  renamed "Core tests run on Node 24 with no installed packages" and
  its scenarios distinguish three deterministic cases — bare core
  run passes, bare workspace run skips dependency-backed tests, and
  post-`npm ci` full run. This mirrors the already-shipped behaviour
  (bare-worktree evidence in FINDINGS.md; `packages/web/test/deps.ts`
  skip helper) instead of inventing new behaviour. The rename uses
  an OpenSpec `RENAMED` block (FROM/TO) paired with the `MODIFIED`
  block under the new name — `openspec validate --strict` refuses
  archive for a bare renamed MODIFIED header ("not found"). The
  typecheck requirement gets the same treatment, and original
  scenario names are kept inside MODIFIED blocks (the validator
  refuses to drop or rename scenarios there); only WHEN/THEN text
  changes.
- **CI requirement text gains an explicit ordering clause only**
  ("`npm ci`, then `npm run check` … web/website steps only after
  that install"). No gate is added, removed, or re-scoped; the
  pinned OpenSpec 1.16.1 validation and secret-scan scenarios are
  carried over unchanged.
- **Purpose is restated in the delta** even though the template
  reserves it for new capabilities: OpenSpec's archive sync for an
  existing capability replaces a delta `## Purpose` when present,
  and this change's whole point is the Purpose sentence. The
  precedent is `openspec/changes/archive/2026-12-09-browser-evidence/specs/browser-manager/spec.md`.
- **Each requirement text stays ≤500 characters** with the
  rule citations inline and no prose below the requirement line —
  the task's acceptance constraint, matching the living spec's
  existing one-paragraph style.

## Risks / Trade-offs

- [Archive sync mishandles a delta Purpose on an existing
  capability, leaving the defective sentence in the living spec] →
  The architect verifies the synced living spec after archive (per
  ADR-036 archive guidance: confirm main specs reflect the change);
  the delta Purpose replicates the living Purpose structure with
  only the corrected clause changed.
- [A reader over-reads "core tests install-free" as "the workspace
  needs no install anywhere"] → The bare-workspace scenario and the
  CI ordering clause name `npm ci` as the workspace prerequisite.
- [Platform variance: macOS/Windows contributors see the same
  `node --test` skip behaviour] → No platform-specific text is
  needed: the split is about declared npm dependencies, identical
  on Linux, macOS, and Windows (ADR-023); no behaviour differs.

## Migration Plan

None — documentation/spec only. Rollback is deleting this change
directory; the living spec is untouched until the architect
archives.

## Open Questions

None. The evidence (FINDINGS F3, package manifests, root scripts,
CI workflow) fully determines the corrected text.
