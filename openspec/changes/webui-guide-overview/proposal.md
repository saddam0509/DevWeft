## Why

The owner rejected the Web UI on 2026-12-14: "the webUI is not same as the html I shared with you". The Overview drifted from the brand guide §03 "Development overview" mock (four icon tiles, panel-wrapped workstream, separate inspector cards, Live agents and TokenEconomizer panels). DESIGN.md §06 "Overview screen" asks for an actionable page with no decorative stats.

## What Changes

- Three stat tiles (Verified verified/total, Running, Review) with label over value and no icons; tiles still drill into Tasks.
- Dependency flow Plan → Implement → Review; only the in-flight stage is highlighted; no counts in nodes.
- Workstream as a bare Task | State | Owner table with coloured-text state, up to eight rows and "View all N tasks".
- One continuous right rail: Needs attention chips (reviews, blocked, failed), current architect, next recovery (from the existing `GET /v1/quota` limit-pause reset), providers with a one-line TokenEconomizer mention.
- Recent activity (max five) under the table from `recentEscalations`.
- Live agent cards and the TokenEconomizer panel leave the Overview (running workers already show on Agents).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `web-ui`: Overview requirements rewritten to the guide mock; one requirement added.

## Impact

packages/web/src (dashboard-view.tsx, dashboard.ts, workstream-view.ts, styles.css R-H17 block) and packages/web/test. No server, API or dependency change. Shell and navigation are out of scope (R-H16).
