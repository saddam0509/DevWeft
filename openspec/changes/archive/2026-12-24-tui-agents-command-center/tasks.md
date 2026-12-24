## 1. Framework
- [x] 1.1 Screen state (F1–F5, L) in store.ts; shared top bar, footer, legend panels in render.ts; theme tokens matched to web dark tokens.
## 2. Agents screen
- [x] 2.1 Grouped agent list with ❯/↳ lines, FOCUS badge, collapsed projects; computer gauges (os + /proc, no new deps).
- [x] 2.2 Agent pane: header, tabs, chat view (conversation route, tool chips, diff preview, streaming), raw CLI (ctrl+t), diff (ctrl+d), info.
- [x] 2.3 Ponytail bar + quality route client with fallback; stats strip; message input with /brs /spec /tasks /model.
## 3. Command Center
- [x] 3.1 KPI tiles, Tasks, Needs you actions, Activity, Providers, Specs, Quality stack.
## 4. Parity screens
- [x] 4.1 Chat & spec (F3) with streaming, BRS/OpenSpec/Tasks rail, rename/delete.
- [x] 4.2 Connections (F4): providers, accounts, agents, models, vault with actions.
- [x] 4.3 Settings (F5): settings, security, device, local models, plugins, knowledge, recipes, setup, about.
## 5. Verification
- [x] 5.1 Unit tests for store/layout/render per screen; key and mouse bindings test; 80×24, 120×30, 200×60.
- [x] 5.2 Live tmux walk against isolated controller; every key and button; captures in docs/research/evidence/tui-agents-command-center/. (partial 2026-12-24: every screen and tab, forms, provider add/test/toggle, Ollama chat streaming, /brs, session start/raw/info/kill, help, palette, mouse footer click, ctrl+p, 80×24/120×30/200×60, ASCII/no-colour and classic captured; not yet walked: every per-row action on F4/F5, attach, Learn, approve/merge with a real review task.) Completed 2026-12-24 by the 78-case TUI acceptance run and its re-verification: docs/acceptance/RESULTS-TUI-2026-12.md.
