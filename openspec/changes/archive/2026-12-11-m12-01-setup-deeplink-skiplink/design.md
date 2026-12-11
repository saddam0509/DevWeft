# Design

## Context

`TokenEconomizerPanel` (M10-05) empty state still uses `href="#tokeneconomizer-setup"` and documents that Setup was missing. M10-03 shipped `section === 'setup'` with `SetupWizard` and `SetupStepId` including `plugins`. `<main className="shell-main">` has no `id`; M11-02 checklist deferred a skip-link as polish.

## Goals / Non-Goals

**Goals:**

- One activation path from TE empty state → Setup wizard on the Agent plugins step.
- Skip link: first tab stop, becomes visible on focus, moves focus to `#main-content` (or equivalent stable id on `<main>`).
- Tests pin navigation intent and skip-link presence/target without requiring a full browser.

**Non-Goals:**

- Reworking the Setup wizard step machine.
- Hash-router overhaul beyond the minimal query or callback needed for this link.
- New dependencies.

## Decisions

1. **Callback, not dead hash:** `TokenEconomizerPanel` takes an optional `onOpenAgentPlugins?: () => void`. When present, the control is a `<button type="button">` (or link with `preventDefault`) that calls it; App wires it to `setSection('setup')` plus a prop/initial step that opens `plugins` (e.g. `initialSetupStep="plugins"` on `SetupWizard`, or `goToStep('plugins')` via a one-shot effect). Keep the CLI hint.
2. **Skip link in shell:** Place `<a className="skip-link" href="#main-content">Skip to main content</a>` as the first focusable in the shell; set `id="main-content"` on `<main>`. CSS: visually hidden until `:focus` / `:focus-visible` (existing token contrast). Respect reduced-motion (no animation required).
3. **Tests:** web unit/render tests for (a) empty-state control invokes callback, (b) skip-link href and main id present in shell markup sources or render. Extend a11y suite lightly rather than a new capability package.

## Risks / Trade-offs

- `main.tsx` / `shell.tsx` / `tokeneconomizer-view.ts` shared — single worker, no parallel web IMPL on those files.
- Opening Setup mid-wizard progress: jumping to `plugins` must not corrupt durable progress; prefer setting `currentStepIndex` to the plugins index without clearing prior answers.

## Open questions

(none blocking)
