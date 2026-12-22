# Acceptance results ledger

One row per scenario in [SCENARIO-CATALOGUE.md](SCENARIO-CATALOGUE.md). Status: `not run` · `pass` · `fail` · `blocked` (reason) · `automated` (test exists, not yet run on the installed product). Evidence links point to `docs/research/evidence/acceptance-2026-12/`. Record local vs CI vs unverified separately.

| Id | Status | Build | Date | Evidence / task |
|---|---|---|---|---|
| A01 | fail | 248d3b0 | 2026-12-22 | installed ~/.local/opt/devweft; doctor ok; `version` prints 0.1.0 without commit (criterion) — logs/a01-doctor.txt |
| A02 | pass | 248d3b0 | 2026-12-22 | v19→v30, verified pre-migration snapshot, integrity ok (light data: 0 tasks) — logs/a02-*.txt |
| A03 | not run | | | |
| A04 | pass | 248d3b0 | 2026-12-22 | failed on 819ee0b (SEA spawned `<binary> serve`); fixed 248d3b0; start 1.4 s, reuse ok — logs/a04-*.txt |
| A05 | fail | 248d3b0 | 2026-12-22 | first frame 0.11–0.18 s, q quits; idle CPU 3.6–8.5 % (>2 %) and full-frame repaint each tick while idle |
| A06 | not run | | | |
| A07 | pass | 248d3b0 | 2026-12-22 | support bundle has no api token or key-like strings |
| A08 | not run | | | |
| A09 | not run | | | |
| A10 | not run | | | |
| A11 | fail | 248d3b0 | 2026-12-22 | no `devweft stop` command; stopping needs SIGTERM to livedata pid (stopped in 2 s, lock cleaned) |
| B01 | pass | 248d3b0 | 2026-12-22 | opencode/claude/codex found; gemini absent; grok misreported as cursor-agent (P2) — logs/b01-detect.txt |
| B02 | blocked | 248d3b0 | 2026-12-22 | OmniRoute registered as local; test → 401 needs key (owner: `devweft key add omniroute`). `--kind known` stored as custom; custom+loopback says "could not reach" (misleading) |
| B03 | fail | bba47f2 | 2026-12-22 | recipe apply now writes allowedRunners (live, after a stale-config fix bba47f2) and logs the reload; queue now says owner-only, not quota; first task still not eligible (not-listed/no-tool-calls) in the real install → R-V11; `model list` still needs a catalogue |
| B04 | not run | | | |
| B05 | not run | | | |
| B06 | not run | | | |
| B07 | not run | | | |
| B08 | not run | | | |
| B09 | not run | | | |
| B10 | not run | | | |
| C01 | pass | 248d3b0 | 2026-12-22 | `project add alpha --create` → repo with initial commit — logs/c01-project-add.txt |
| C02 | not run | | | |
| C03 | not run | | | |
| C04 | not run | | | |
| C05 | not run | | | |
| C06 | not run | | | |
| C07 | not run | | | |
| C08 | not run | | | |
| D01 | not run | | | |
| D02 | not run | | | |
| D03 | not run | | | |
| D04 | not run | | | |
| D05 | not run | | | |
| D06 | not run | | | |
| D07 | not run | | | |
| D08 | not run | | | |
| E01 | not run | | | |
| E02 | not run | | | |
| E03 | not run | | | |
| E04 | not run | | | |
| E05 | not run | | | |
| E06 | not run | | | |
| E07 | not run | | | |
| E08 | not run | | | |
| E09 | not run | | | |
| E10 | not run | | | |
| F01 | not run | | | |
| F02 | not run | | | |
| F03 | not run | | | |
| F04 | not run | | | |
| F05 | not run | | | |
| F06 | not run | | | |
| F07 | not run | | | |
| F08 | not run | | | |
| F09 | not run | | | |
| F10 | not run | | | |
| G01 | not run | | | |
| G02 | not run | | | |
| G03 | not run | | | |
| G04 | not run | | | |
| G05 | not run | | | |
| G06 | not run | | | |
| H01 | not run | | | |
| H02 | not run | | | |
| H03 | not run | | | |
| H04 | not run | | | |
| I01 | not run | | | |
| I02 | not run | | | |
| I03 | not run | | | |
| I04 | not run | | | |
| J01 | not run | | | |
| J02 | not run | | | |
| J03 | not run | | | |
| J04 | not run | | | |
| J05 | not run | | | |
| K01 | pass | 248d3b0 | 2026-12-22 | backup create/verify/restore into disposable home; counts equal, integrity ok — logs/k01-*.txt |
| K02 | not run | | | |
| K03 | not run | | | |
| K04 | not run | | | |
| K05 | not run | | | |
| L01 | not run | | | |
| L02 | not run | | | |
| M01 | pass (live) | 1048684 | 2026-12-22 | installed build; real OpenCode 2.6.6 on omniroute/coding-free-fallback: `hello` leased → running → awaiting-review; agent committed README.md (29966e0) in the task checkout and reported via task_complete; reviewed pass. Fixed on the way: overlay rescue for a 401 gateway (9fdb765), recipe attestation stamp (8641b35), OpenCode 2.6 range (1048684), explicit review verdict (c04fb9b). Attempt 1 refused by the version gate (expected, counted) |
| M02 | not run | | | |
| M03 | not run | | | |
| M04 | not run | | | |
| M05 | not run | | | |
