# Design

## Context

See proposal.md — Why. Existing requirements already cover landmarks, labels, keyboard, live regions, contrast tokens and reduced-motion in `openspec/specs/web-ui/spec.md`. Wave 9/10 views live under `packages/web/src/`. Prior UI evidence folders (`docs/research/evidence/ui-m9-*`, `ui-m10-*`) prove visual states but not a11y audit.

## Goals / Non-Goals

**Goals:**
- One checklist + evidence folder proving AA for critical paths.
- Fix material failures with tests that fail closed.
- Prefer existing Vitest/node test patterns and any already-approved axe helper in-repo.

**Non-Goals:**
- Redesigning the visual system.
- Blocking on M11-01 learning panels (schedule IMPL after M11-01 merge to avoid `main.tsx`/`api.ts` conflicts, or reserve those files).
- Adding paid scanning services.

## Decisions

1. **Order:** Propose now; spawn IMPL only after M11-01 is reviewed/merged (or with file reservations excluding M11-01 paths). Shared hot files: `packages/web/src/main.tsx`, `api.ts`, shell layout.
2. **Audit method:** Manual keyboard pass + automated checks already in the web test suite (axe-core if present; otherwise landmark/label assertions). Record results under `docs/research/evidence/a11y-m11-02-2026-12-11/`.
3. **Fix bar:** Material = keyboard trap, missing name/label, focus not visible, contrast below AA on shipped tokens, live region stealing focus. Cosmetic polish deferred.
4. **Dependencies:** Fail closed on new packages; escalate to OWNER-ACTIONS if axe is missing and cannot be polyfilled with existing test helpers.

## Risks / Trade-offs

- [Merge conflicts with M11-01] → Wait for M11-01 REVIEW or reserve non-overlapping view files only.
- [Audit finds many issues] → Fix material AA first; list residual as follow-ups in evidence, not silent deferrals of blockers.
- [False confidence from incomplete axe] → Pair automated checks with a keyboard path script in the checklist.

## Migration Plan

No data migration. Merge via normal task branch → `docs/foundation`.

## Open Questions

None blocking proposal; dependency on M11-01 merge timing is operational, not design.
