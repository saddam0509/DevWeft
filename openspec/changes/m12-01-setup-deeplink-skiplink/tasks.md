## 1. Deep-link and skip-link implementation

- [ ] 1.1 Wire TokenEconomizer empty-state control to open Setup on the `plugins` step (callback + `SetupWizard` initial/viewed step; keep CLI hint; update stale “no Setup section” comment). Verify: web test that the control invokes navigation to setup/plugins.
- [ ] 1.2 Add skip-link + `id` on `<main>` in the premium shell with focus-visible styles meeting AA contrast. Verify: render or source test for href/`#main-content` pairing; existing a11y suite still green for touched files.
- [ ] 1.3 `openspec validate m12-01-setup-deeplink-skiplink --strict` and targeted `npm run web:test` / touched checks. Verify: exit 0 for validate; new tests pass.
- [ ] 1.4 Finish IMPL with WORKER-PROCEDURE report (`Skills applied:`). No commit/push/archive; do not edit ADRs/AGENTS/status/handover.
