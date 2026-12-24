# TUI: Agents screen and Command Center (prototype-exact)

## Why
Owner review 2026-12-23/24: the lazygit-style workspace TUI is not liked. The owner approved an HTML prototype (docs/design/tui-prototype/: agents.jpg, command-center.jpg and the two .prototype.html files) modelled on the Agent Manager terminal view plus the earlier command center, in the web app's dark colours, with a Ponytail bar. The owner asked for it to be built exactly as designed, fully functional, with every web area (settings, connectors, everything) reachable from the terminal (PRD DW-003, DW-024; ADR-019, ADR-020).

## What Changes
- Replace the workspace TUI screens (`packages/devweft/src/tui/workspace/`) with a screen set; the pure-store / pure-paint / thin-Ink architecture stays.
- **F1 Agents (default):** top bar (spaced gradient wordmark D E V W E F T, version, project ⎇ branch, agent counts by state, route, cpu/ram, clock); left: agents grouped by project (status glyph, name, FOCUS badge, state · CLI · age, `❯` last prompt, `↳` last output; other projects collapsed with counts) and a "computer" box (cpu, mem, disk gauges, net); right: focused agent pane (title legend with CLI·model badge and task id; branch, dir, state, cpu/ram; tabs Chat / Raw CLI ctrl+t / Diff ctrl+d / Info), the DevWeft chat view (user bubble, agent turns with tool chips read/edit/ran with +/− counts, diff preview, streaming text), the Ponytail bar (off/lite/full/ultra, ctrl+p cycles, one-line meaning, review/audit/debt actions), a stats strip (task, tokens, agent time, tests, cost/quota), and a message input with /brs /spec /tasks /model; footer of keys with the Focused badge.
- **F2 Command Center:** KPI tiles (running, in review, ready, needs input, done today, first-pass, free quota), Tasks table, Needs you (with action keys), Activity, Providers, Specs progress, Quality stack.
- **F3 Chat & spec:** ideation chats list, conversation with streaming replies, spec rail (BRS → OpenSpec → Tasks) with /brs /spec /tasks, rename/delete.
- **F4 Connections:** providers, accounts, agents (CLIs), models, vault keys — list + detail + the same actions as the web (add, test, enable/disable, remove).
- **F5 Settings:** settings, security, device, local models, integrations/plugins, knowledge, recipes, setup steps, about.
- **L Learn:** existing Learn frame (unchanged entry).
- All screens share the same top bar, legend-titled rounded panels, footer and colours (web dark tokens: bg #090E1C, panel border #26324A, raised #18243B, text #F1F5FF/#A9B7D0/#8597B5, keys #80B2FF, state colours).
- Every action is reachable by key and by mouse; `?` help and `:` command palette list every binding of the current screen.

## Impact
- Specs: tui-views (ADDED requirements below).
- Code: packages/devweft/src/tui/workspace/* (rewritten views), cli/tui-workspace.ts; tests alongside. Reuses existing API routes only; Ponytail level uses `GET/PUT /v1/projects/:id/quality` from change `default-quality-stack` and degrades to a local default when the route is absent.
