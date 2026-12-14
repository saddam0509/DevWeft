# Tasks: web-project-git-onboarding

- [x] 1.1 Failing model tests `packages/web/test/project-detail-model.test.ts`:
  push-preview derivation + refusals, scope-disable reasons, onboarding
  bodies, remove confirmation, recent-activity filter (proves spec
  scenarios before code).
- [x] 1.2 Failing API-client tests `packages/web/test/project-detail.test.ts`
  with stubbed fetch: remote parse/404-as-null, connect/scopes/disconnect
  bodies, push outcome mapping (refusal → message), github outcomes,
  onboarding refusal surface, remove-project envelope.
- [x] 1.3 Failing render tests `packages/web/test/project-detail-render.test.ts`:
  tabs render, scopes as checkboxes, token-free copy + ADR-028 statement,
  push preview + confirm, onboarding cards, typed-name danger zone,
  disabled-with-reason states.
- [x] 2.1 `packages/web/src/project-detail-model.ts`: constants
  (`REMOTE_SCOPES`, labels, auth methods), payload builders
  (`connectBody`, `scopesBody`, `pushOutcomeMessage`,
  `githubOutcomeMessage`, `onboardingBody`, `manualOnboardingNote`),
  `parseRemote`, `pushPreviewRows`, `actionDisabledReason`,
  `removeConfirmMatches`, `recentActivityModel`, `taskBranchOf`.
- [x] 2.2 `packages/web/src/api.ts`: export `sendJson` (wiring only);
  `packages/web/src/project-detail.ts`: `getRemote`, `connectRemote`,
  `setRemoteScopes`, `disconnectRemote`, `pushProjectBranch`,
  `runGithubOp`, `runOnboarding`, `removeProject`.
- [x] 2.3 `packages/web/src/project-detail-view.ts`: JSX-free detail view
  (Overview / Git & GitHub / Onboarding / Danger zone), `.prj-` classes
  only, inert text, tab semantics.
- [x] 2.4 `packages/web/src/projects-view.ts`: Register button prop +
  row Open control (`onOpen`); `packages/web/src/projects-agents-pages.tsx`:
  `ProjectDetailPage` container (loads, busy/error/toast, SSE activity)
  and detail routing in `ProjectsPage`.
- [x] 2.5 `packages/web/src/main.tsx` + `packages/web/src/shell.tsx`:
  pass `onOpenRegistration`/`onToast` to `ProjectsPage`; shell opens the
  existing registration form on nonce change (reuse, no duplicate form).
  (done ahead of 2.4 during implementation)
- [x] 2.6 `packages/web/src/styles.css`: append the `/* 3afd77be web-project-git-onboarding */`
  `.prj-` block at EOF reusing existing tokens (dark + light + 390px).
- [x] 3.1 `npm run check` green (2181 pass / 0 fail / 29 skipped) and
  `openspec validate web-project-git-onboarding --strict` valid.
- [x] 3.2 Live verification: `npm run sea` build (Node v26.15.0), scratch
  home copy of `devweft-home-real2`, local bare repo as remote (no real
  push), Playwright screenshots of each tab at 1440 dark / 1440 light /
  390 in `/tmp/claude-1000/s/420666277159/scratchpad/3afd77be/`, all
  inspected; server stopped by PID (4046279). Live findings: fixed a
  `type="url"` input that rejected local bare-repo paths (controller
  validates instead); remote connect, push preview (11 branches →
  bare.git), onboarding scan (12 added + toast) and danger zone all
  exercised live. `node_modules` symlink removed after checks.
