# Web UI consistency

## Why
Owner review on 2026-12-24: page titles differ in size and colour between pages ("Tasks" is smaller than "Reviews"; only Settings uses the brand gradient), some buttons render full-width or as unstyled browser buttons (Setup "Save key for …"), the Settings card look the owner liked is used only in Settings, a few rules still hard-code colours, and the task Conversation box is too short to read. The web app must read as one product (PRD DW-003, DW-024; ADR-019, ADR-041). Builds on web-visual-polish.

## What Changes
- One page-title style on every page: same size, weight and the brand gradient (`--thread-gradient`), with a forced-colours fallback. Tab-page subtitles (e.g. Settings → General) share one plain subtitle style. Tasks and Overview headings join the shared class; Tasks and Learn get a page lede; the duplicate Setup heading and eyebrow are removed visually.
- Header rhythm: breadcrumb → title → lede → tabs/actions with the same spacing.
- Section headings: one size; `.section-title` gets the gradient accent bar the task sheet uses.
- Settings card language (card + coloured uppercase heading) on every area's `.ov-entry` sections except the Overview rail, the vault status entries and the Tasks/Projects/Workers/Roles tables; uppercase table headers everywhere.
- Buttons: Setup primaries and project/device/provider/security actions use the `btn` family (`btn` + variant, `btn-sm` in rows); Setup "Save key" is normal width.
- Hard-coded colours on banners, chips and buttons replaced with tokens (agent hue identities, contrast-tested learning badges and code blocks stay).
- Task Activity: the Conversation is a card whose log scrolls up to `min(60vh, 560px)`; Send is the primary button.

## Impact
- web-ui spec (ADDED). Code: packages/web/src/{styles.css, tasks-view.ts, dashboard-view.tsx, main.tsx, learn-view.ts, setup-view.ts, project-detail-view.ts, device-view.tsx, security-view.tsx, provider-agent-registry-view.ts, conversation.ts}; test packages/web/test/web-ui-consistency.test.ts. No server, chat page or MergeStep changes.
