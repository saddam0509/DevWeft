## Context

M3-05 provides `SkillRegistry.activate(taskId, names, { checkoutPath })`, which refuses unapproved, revoked, missing or tampered skills and never follows symlinks out of the checkout. M3-07 provides `createBrowserManager` with an evidence port. M3-06 provides the evidence store. Dispatch in `cli/serve.ts` creates the checkout, then calls `backend.start({ skills: selectedSkills, … })`.

## Decisions

1. **Activation point.** In the dispatcher, after the checkout exists and before `backend.start`. One registry instance per serve process over the controller data root. Agent id comes from the selected candidate's runner (the same id `skillPathsFor` takes); platform from `process.platform`.
2. **Refusal.** Any refused skill refuses the attempt the same way other launch refusals are recorded (`attempt-refused` event with reason `skill-refused` and the per-skill reasons). The lease is released as for other refusals. No partial launch with a subset of skills.
3. **Names passed on.** `backend.start` keeps receiving the skill names, now only after successful activation.
4. **Browser tool.** MCP tool `browser.check` with arguments `kind` (dom, visual, e2e), `url`, optional `needs`; the project, task and attempt come from the MCP context (store row and token), never from arguments. Declared origins come from the task contract when present; otherwise only loopback origins are allowed.
5. **Engines.** The controller's browser manager starts with an empty engine registry, so checks return `unsupported` until an engine adapter is approved (OA-14). The evidence store records the check result (status, reason) for the task and attempt.
6. **Runbook.** `docs/operations/RELEASE-0.3-RUNBOOK.md` gives owner steps for scenario 6 (intake, scan, approve, select on a task, dispatch; plus a revoked skill blocking launch) and scenario 7 (unsupported evidence now; real engine checks after OA-14).

## Risks / Trade-offs

- Scenario 7 cannot fully pass until OA-14: the runbook says so plainly, and the release stays owner-gated (OA-17).
- Activation adds file copying to every dispatch that selects skills; tasks without skills are untouched.

- Architect review: a skill refusal at dispatch blocks the task (leased -> ready -> blocked), so it is not re-dispatched every tick; a human unblocks it after approving the skill. Added the owner skill add surface (new skill-intake requirement), without which scenario 6 could not be run. browser.check and skill add scoping verified.
