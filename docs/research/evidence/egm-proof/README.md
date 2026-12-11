# EGM headless review proof (2026-12-11, ADR-042)

These are the stage reports from a real Elephant-Goldfish Model review, run unattended by Claude Code on the M10-01 proposal in a scratch git repository:

```
claude -p "/egm:egm-review design-under-review.md uninterrupted" --plugin-dir <EGM 0.2.0 plugin root> --allowedTools "Read,Write,Glob,Grep,Agent" --output-format json
```

- **Result:** stages 5 to 8 ran in 495 s over 18 turns, with no questions asked. Stage 9 was skipped because the document has no implementation plan.
- **Plugin loading:** `--plugin-dir` loaded EGM for that session only. `--settings '{"enabledPlugins":{"egm@egm":true}}'` did not load it.
- **Findings acted on:**
  - the read-write `~/.tokeneconomizer` sandbox mount was a host-code-execution path, fixed in 572114f;
  - the unpinned EGM install and the `@*` look-alike match are folded into M10-02.
- **Use:** M10-02 uses these files as parser fixtures. No private data: the document under review is public, and paths were not recorded.
