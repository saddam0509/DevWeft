## 1. Tests first (`packages/web/test/`)

- [x] 1.1 `test/plugins.test.ts` (pure view-model): full-network ack required and flag only when ticked (scenarios: No acknowledgement, no approve request; Acknowledged approval carries the flag); control availability by status + scope (scenarios: Scoped plugin approval confirms before mutating; Unscoped plugin approval sends nothing); detail confirmation text names id/name/digest/status.
- [x] 1.2 `test/api.test.ts` extension: `listPlugins` queries `/v1/plugins`; `getPlugin` queries the detail route; `postPluginCommand` sends exactly one POST with the ack flag only when acknowledged; server refusal surfaces via the envelope.
- [x] 1.3 `test/plugins-render.test.ts`: server-rendered Plugins view markup — list renders with state/digest/licence; controls absent without scope; malicious plugin text escaped, no raw HTML; API failure shows the classified error state. Skips with a reason when `react-dom` is not installed (install-free `npm run check`).

## 2. Implementation (`packages/web`)

- [x] 2.1 `src/api.ts`: `PluginIntakeView`/`PluginDetailView` types, `listPlugins`, `getPlugin`, `postPluginCommand` (mirrors the skill clients; envelope classification unchanged).
- [x] 2.2 `src/plugins.ts`: pure view-model — `requiresAcknowledgement`, `pluginCommandBody`, `canDecidePlugin`/`canRevokePlugin` (status predicates combined with the `local`-only `canDecidePlugins` gate — see 2b.3), confirmation and row text helpers.
- [x] 2.3 `src/main.tsx` + `src/plugins-view.ts`: `PluginsView` (list, expand-to-detail, inert detail with warnings/findings, confirm-then-send approve/reject/revoke, full-network checkbox gating Confirm, loading/empty/error states with retry), nav entry "Plugins"; Skills view deferred note removed. Correction during implementation: Node's test runner cannot import `.tsx` (`ERR_UNKNOWN_FILE_EXTENSION`), so the view markup lives in a JSX-free `.ts` module (`plugins-view.ts`, `createElement` only) that the render test imports directly — the Vite build compiles it identically (design.md D5 amended in the report).
- [x] 2.4 `src/styles.css`: plugin detail/warning/finding presentation (text over colour); strict CSP unchanged, no inline styles, no new dependency.

## 2b. Addition (architect): remove the always-on evidence demo panel

- [x] 2b.1 Tests first (`test/evidence-panel.test.ts`): asserts no view renders the "Evidence rendering" sample (sample constant, `EvidenceNote`, and its `App` render site gone) while `MarkdownWithDiagrams`/`MermaidDiagram` and `renderMarkdown`/`diagramSourceView` stay wired. RED before the fix, GREEN after.
- [x] 2b.2 `src/main.tsx`: removed `EVIDENCE_SAMPLE`, `EvidenceNote`, and the unconditional `<EvidenceNote />` in `App`; production bundle verified clean (no "Evidence rendering"/"Evidence renders inertly" text; diagram-source helper retained for real evidence).
- [x] 2b.3 Review follow-up (architect-backup, lease epoch 2): the plugin decision endpoint is `scope: 'local'` + `requireHumanPrincipal`, while the Plugins view used the wider task-approval `canApprove` (`local` OR `approve`, correct for the approve-scoped task routes but wider than this endpoint). Added `src/plugin-scope.ts` (`canDecidePlugins`: `local` only) and gated the Plugins view with it; Skills/tasks keep `canApprove` unchanged. Browser sessions are admitted `ui` + `local` (admit.ts), so real UI users are unaffected; an approve-only/remote-style session now sees the view read-only. Tests: `test/plugin-scope.test.ts` (local allowed; approve-only denied; wider gate unchanged) + a render case in `plugins-render.test.ts` (approve-only sees no Approve/Reject/Revoke, "needs local scope" note). Confirmation path re-checked against the API contract: `POST /v1/plugins/:id/commands` `{command, acknowledgeFullNetwork?}`, server refusal surfaces via the envelope.
- [x] 2b.4 Final review correction (architect-backup): exactly-one-POST guarantee. Added a minimal in-flight guard — `sendPluginDecisionOnce` in `src/plugins.ts` (per id + command; repeats dropped while pending, re-armed on settle/reject) wired into `PluginsContainer.onConfirm`, plus a `sending` prop that disables Confirm in `src/plugins-view.ts` while the POST runs. Tests: `test/plugins.test.ts` (three rapid confirmations = one send; different id/command not blocked; settle and failure re-arm) + a render case in `plugins-render.test.ts` (Confirm disabled while sending, enabled when idle). Delta spec corrected: requirement now requires `local` scope only, with new scenarios "Approve-only session sees plugins read-only" and "Rapid repeated confirmation sends one request".

## 3. Checks

- [x] 3.1 `npm run web:test` green (52 pass / 0 fail); `npm run web:build` succeeds (43 modules; no `unsafe-inline`/`unsafe-eval` in built assets); `npm run lint` clean.
- [x] 3.2 `npx tsc --noEmit -p .` 0 errors; `npm run check` green (installed: 1494 pass / 0 fail / 14 skipped; with `CI=true`: same; with `node_modules` removed: 1487 pass / 0 fail / 21 skipped — render tests skip with a reason, install-free intact).
- [x] 3.3 `openspec validate m8-03-web-plugin-approvals --strict` green ("is valid").

## 4. Review

- [x] Lead architect reviews, archives and updates status
