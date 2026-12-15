# R-U07 — Web UI ⇄ TUI sync evidence (2026-12-15)

Task `c29b87a7` (IMPL, test-only). No product code changed; no sync bug
found — all seven cases pass against the real server over HTTP + SSE.

## Test

`packages/devweft/test/e2e/web-tui-sync.test.ts` — seeds a disposable
home (`scripts/demo/seed.ts --epoch now-16h`), starts the real
`devweft serve` on an ephemeral port (dispatch off; nothing launches),
drives Web writes through the production `packages/web` client and TUI
reads through the production seams (`createTaskFrom`,
`dashboardSourceFrom`), and waits on the `/v1/events` SSE stream
(≤ 2 s, no polling sleeps) for each cross-surface effect.

Result (2026-12-15): **7 pass, 0 fail** (`node --test
packages/devweft/test/e2e/web-tui-sync.test.ts`, ~12 s).

| Case | Direction | Result |
| --- | --- | --- |
| a) Web-create task (with OpenSpec change `search-index`) → TUI board + change list | Web → TUI | pass |
| b) TUI `n` create (`newTaskBody` shape via `createTaskFrom`) → Web paginated `total` grows by 1 | TUI → Web | pass |
| c) Web review verdict (`alpha-05`, pass) → review queue drops on both surfaces | Web → TUI | pass |
| d) Steer note on a steerable task → Web conversation contains the note | TUI → Web | pass |
| e) Web provider register + disable (`r-u07-probe`) → TUI dashboard source no longer shows it enabled | Web → TUI | pass |
| f) `POST /v1/spec/sync` for an active change → change still listed, sync event observed | both | pass |
| g) Overview KPIs: Web `overviewKpiTiles` vs TUI dashboard source `overview` — identical | both | pass |

Each case asserts the SSE event for its write arrives within 2 s;
waits are event-driven, never sleep-polled.

## Visual evidence

- `web-before-review-verdict.png` / `web-after-review-verdict.png` —
  Playwright (Chromium) screenshots of the mounted Web UI against the
  seeded server, before and after the case-c `review pass` verdict on
  `alpha-05` (response recorded in `case-c-verdict-response.json`).
- `tui-after-case-c.txt` — tmux PTY capture (160×44) of the live TUI
  (`devweft tui --project demo-alpha`) against the same server after
  the verdict: header `5 Review` tab count, `IN REVIEW 4` KPI card,
  and the providers pane (`demo-disabled unknown`, `demo-free signed
  in`, `demo-quota paused`, `demo-standby signed in`) rendered from
  the same `/v1/dashboard` payload the Web UI reads.

## Notes / honest limits

- Case (f) asserts the sync round-trip and event; the seeded store's
  tasks are pre-ticked by the seeder, so no count delta was asserted.
- Case (e): the TUI providers pane derives health from accounts, not
  the registry `enabled` flag, so the assertion is that the disabled
  provider is absent/not-shown-as-enabled in the dashboard source —
  which is what a user sees. Flagged for the architect, not patched.
- Evidence home was a throwaway under `/tmp`; no tokens, home paths,
  or traces are recorded anywhere in this folder.
