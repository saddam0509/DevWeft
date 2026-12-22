# TUI idle CPU: evidence (2026-12-22, change `tui-idle-no-repaint`)

## Method

`measure.py` (in this folder) does the following:

1. Starts `devweft serve` against a temporary `DEVWEFT_HOME`, the same way
   `cli/tui-learn-pty.test.ts` does.
2. Forks `devweft tui` on a real pseudo-terminal (Python `pty.fork`) at
   160×44 with `TERM=xterm-256color`.
3. Discards a 6 s warm-up, then sends no keys for 20 s and records:
   - the bytes the TUI wrote to the PTY;
   - the TUI process CPU time, from the utime+stime delta in
     `/proc/<pid>/stat`.

The tool is Linux-only (`/proc`) and needs Node 24 on `PATH`:

```
python3 docs/research/evidence/tui-idle-cpu-2026-12-22/measure.py [--idle 20] [--reduced-motion]
```

This is evidence, not a CI timing test. The host was a shared workstation
with a 1-minute load average of about 3 to 4, plus one excursion to 9. The
regression test that does not depend on timing is
`packages/devweft/src/tui/idle-repaint.test.ts`.

## Results (160×44, 20 s idle, back to back on the same host)

| Build | Mode | Bytes/s | CPU |
|---|---|---|---|
| before (797c956) | default | 15 425 / 13 979 | 11.9% / 12.25% |
| before (797c956) | reduced motion | 4 820 | 7.9% |
| after | default | 3 856 / 3 374 / 3 374 | 4.75% / 3.75% / 3.75% |
| after | reduced motion | 2 410 | 3.2% |
| after, machine sampler disabled (diagnostic only) | default | 0 | 0.35% |

An earlier first baseline run showed 14 943 B/s at 10.1% (default) and
3 856 B/s at 6.75% (reduced motion).

## Root cause (traced, with temporary instrumentation since removed)

The temporary trace recorded which state keys changed and which frame rows
differed on each render. While idle, it showed four causes:

- **Header clock:** every second, `HH:MM:SS` changed row 0. The 1 s
  `setInterval` in `tui/app.ts` always called `setNow`, and `headerRow` in
  `tui/model.ts` printed seconds.
- **LAST UPDATE label:** every second, `Ns ago` changed. Each 5 s poll also
  reset it, because `setLastUpdate` always returned a new state.
- **Dashboard poll:** every 5 s, `setDashboard` produced new
  `agents/providers/architects/runs/overview/taskCounts` objects for equal
  data. That meant a React render and an Ink layout each time, even though
  no bytes changed.
- **Machine sampler:** every 2 s, `setMachine` stored each sample, even when
  the change (for example in disk free space) was below printed precision.

With Ink incremental rendering off (R-V02), every changed frame is written
in full, about 7.7–9.6 KB.

## After

The only idle writes left come from RESOURCES gauge text that really
changes. On this host, `load n.nn` (2 decimals) and `mem` change on most
2 s samples. Sampling less often, or printing the load average with 1
decimal, would remove most of these writes. That is a UX choice and is left
open in the change design.

## Architect follow-up (load average to one decimal)

Decision on the open question in `design.md`: the RESOURCES load average is shown with one decimal (`load 3.4`); people do not act on the second decimal. Re-measured on the same host (load average about 4.2–4.7), 160×44, 20 s idle: 3,374 B/s / 4.05% CPU and 1,928 B/s / 3.25% CPU. The remaining writes are real CPU and memory gauge changes. `idle-repaint.test.ts` pins that 3.41 → 3.44 keeps the state object and 3.4 → 3.6 repaints.
