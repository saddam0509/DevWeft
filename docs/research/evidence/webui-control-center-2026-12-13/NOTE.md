# Note (architect review, 2026-12-13)

These screenshots were captured before the architect fix to `countOf`: with real task counts present, a state with no tasks now shows **0** instead of "unknown". The server groups real rows and omits states that have no tasks. Only an empty `taskCounts` still renders "unknown". The four overview tiles in `overview-*-*.png` therefore show "unknown" where the current build shows 0. Fresh captures follow with the reinstall (R-K02).
