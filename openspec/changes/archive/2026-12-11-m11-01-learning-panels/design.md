# Design

## Context

`packages/devweft` already owns learning (M6-04): `createLearning`, aids/explanations seams, and routes `GET /v1/learning/project/:projectId/aids`, `GET /v1/learning/explanations`, `POST /v1/learning/tasks/:taskId/explain`. Serve tests cover the API. The web package and TUI do not yet consume these for presentation. Living `learning-support` already requires dual-surface presentation.

## Goals / Non-Goals

**Goals:**

- Present existing learning payloads in web task/diff, Git and failure UX and matching TUI panes when `learningOn` is true.
- Reuse fixtures when routes return 404/501; honest failure states otherwise.
- Keep explain writes behind the existing local-scope command; UI may offer “Explain” that POSTs only when learning is on and admission allows.

**Non-Goals:**

- New learning algorithms, presets, or paid explanation models.
- Separate Learning nav section or locked student-only UI.
- Task templates, full a11y audit, README guide (M11-02/03).
- New npm dependencies.

## Decisions

1. **No new API.** Web/TUI call the existing learning routes through the same admission client as other views.
2. **Embed in existing views.** Task sheet / diff viewer hosts explanation label; Git command surfaces show `gitAids`; failed-check UI shows `debugChecklist`; optional compact structure summary from aids. TUI reuses log/detail panes with the same labels (ADR-020 bounded memory).
3. **Learning off ⇒ null.** When aids report `learningOn: false` or routes 501 without seam, hide learning chrome entirely.
4. **Tests.** Web: component/fixture tests with stub JSON. Core: extend serve-learning or TUI model tests with stubs. No live model calls.

## Risks / Trade-offs

- Shared `packages/web/src/main.tsx` / `api.ts` may conflict with parallel M11 work — reserve files or sequence M11-02 after merge.
- TUI space is tight; prefer one-line labels + expand rather than large panels.

## Open questions

(none blocking; follow living learning-support open questions only if explain UX needs a new event kind — reuse `learning.explanation`.)
