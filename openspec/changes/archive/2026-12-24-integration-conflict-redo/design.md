# Design: integration-conflict-redo

- Conflict source: the latest `transition-refused` event for the task with `to: 'integrated'`, whose reason names conflict paths (already recorded today). Expose it on the task read model as `lastIntegrationConflict: { at, paths[] } | null`, cleared by a later successful integration or by a redo.
- Redo: `POST /v1/tasks/:id/commands {command:'redo-on-latest'}` (local scope). Steps: require the conflict; `update-ref refs/heads/task/<id>-<slug>-conflict-<n>` to the old tip; remove the checkout; `update-ref` the task branch to the ai/integration tip; controller transition to `ready` (reason `redo-on-latest`); append an owner note. All git through the existing hardened runner.
- Web: Reviews row and task page render the conflict line and the two actions. TUI: the "Needs you" item reads `⚠ Conflict “title”`, with key r for redo and a confirmation.
- Platform: no differences.
