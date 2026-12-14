# Proposal

## Why

The terminal design guide was not implemented per the owner's requirement. The current TUI (160x42 capture) has a spaced "D E V W E F T" header, task list plus detail pane, panes 1–4 instead of views, and is missing the project/agent tree, architect/workers/archived grouping, branch, lease epoch, provider reset times, temperature, and Next action. This task implements the full design from DESIGN.md §08 and the brand-guide `#tui` mock.

## What Changes

- Remove the letter-spaced "D E V W E F T" wordmark and replace with the wordmark `Dev` (bold, default fg) + `Weft` (truecolor #3B82F6 on dark, #1D4ED8 on light; 256/16-colour fallback bright blue; NO_COLOR plain), then `/ Mission Control`
- Add project · branch, controller connection (cyan "● Connected"), and lease holder + epoch (violet, "Architect · epoch N") to the header row
- Implement Left tree (28–36 columns): PROJECT TREE with Architect · state, Workers (n) expandable to each running task/worker, Waiting (n), Archived (n) collapsed; status symbols per DESIGN §03; VIEWS: 1 Overview 2 Tasks 3 Agents 4 Providers 5 Review 6 Activity 7 Setup 8 Settings
- Implement Main area per view (Overview, Tasks, Agents, Providers, Review, Activity, Setup, Settings) with correct content
- Implement Right inspector (28–34 columns, shown at ≥120 columns): NEXT ACTION, PROVIDERS (name · state · "Reset HH:MM"), RESOURCES (CPU, RAM, Temp if available else "--"), LAST UPDATE age
- Implement Bottom strip with contextual key hints per DESIGN §08 keymap: Tab/Shift+Tab panes, / search, : palette, ? help, Enter focus, f focus mode, 1–8 views, r review in navigation mode, q exits UI without stopping workers
- Responsive: at 80–119 columns hide inspector; below 80, single view with tree as overlay; resizing keeps selection
- Rendering: state-driven only, spinner only for real pending operations, bounded refresh (batch SSE ≤4 fps), honour NO_COLOR, 16/256/truecolor, ASCII fallback for box drawing (DEVWEFT_ASCII=1 or non-UTF-8 locale)

### New Capabilities

- **tui-layout**: TUI layout and pane arrangement per DESIGN.md §08 — multi-pane layout at ≥120 cols, stacked layout at 80–119 cols, single-pane below 80 cols, responsive resizing preserving selection
- **tui-views**: All 8 views (Overview, Tasks, Agents, Providers, Review, Activity, Setup, Settings) with full content per the design specifications
- **tui-keymap**: Full keybinding set per DESIGN §08 keymap, including Tab/Shift+Tab pane cycling, 1–8 view switching, focus mode toggling, and all mission-control actions
- **tui-inspector**: Right inspector component showing NEXT ACTION, PROVIDERS, and RESOURCES at wide widths
- **tui-responsive**: Responsive layout logic that hides/shows panes based on terminal width, preserves selection across resize
- **tui-rendering**: State-driven rendering with bounded refresh, NO_COLOR/16/256/truecolor support, ASCII fallback for box drawing

### Modified Capabilities

- **tui**: Requirements updated per DESIGN.md §08 and brand-guide `#tui` mock — layout, views, keymap, inspector, wordmark, responsive behavior, rendering rules

## Impact

- packages/devweft/src/tui/ — all TUI source files (model.ts, app.ts, index.ts, palette.ts, and related files)
- packages/devweft/src/cli/ — tui command wiring if needed
- No new npm dependencies (Node built-ins and existing deps only)
- No credentials, private logs or customer code in the repo
- Branch: task/5707ae25-tui-mission-control-guide
