# Design

Evidence: `packages/devweft/src/cli/serve.ts` appends `transition-refused` with `payload: { reason: 'protected-approval-unavailable' }` only, while all seven controller refusals (`controller.ts`) append `{ from, to, reason }`. The TUI formatter (`tui/model.ts` `humanEventText`) substitutes `?` per missing endpoint, producing the fabricated `? → ?` seen in PTY evidence `02-down-j.txt` (line 22).

Decision: fix at the source and harden the formatter.

1. `serve.ts`: the protected-approval refusal already loads the task (`this.controller.getTask(taskId)`), so record `from: task.status, to: 'approved-merge'` alongside the existing reason. `approved-merge` is the exact status `approveMerge` would move to (`controller.approveMerge` passes the same literal to `transition`), so the endpoints are honest, not invented.
2. `tui/model.ts`: when either endpoint is absent, omit the pair entirely and render `✖ <task> transition refused (<reason>)`. Both-present rendering is unchanged, so existing `ready → ready (cli-resume)` evidence lines are unaffected.

Rejected alternative: formatter-only fix. It would hide the symptom in the TUI while every other consumer (Web UI event lists, `devweft events`, future renderers) still reads an event that breaks the uniform `{from,to,reason}` refusal contract.

Web UI check (report only, no edit): `packages/web/src/main.tsx:172` renders `${e.kind} ${e.actor} ${e.id}` and `packages/web/src/tasks-view.ts:329` renders `${e.kind} — ${e.actor}` — neither reads `from`/`to`, so the Web UI has no `? → ?` defect; it simply never names the attempted transition. No change needed there for this defect.

Platforms: no platform divergence (pure payload/format change). Rollback: revert the one payload line and the formatter branch; the fields are additive.
