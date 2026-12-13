# Proposal: skill CLI renders its own decision results (typed, no fabricated fields)

## Why

A successful ordinary skill decision commits on the controller and then the
human CLI crashes while rendering it. `devweft skill approve --id <intake>`
against a real controller exits `1` with `Cannot read properties of
undefined (reading 'length')` **after** the approval row, status change and
`skill.approved` event have been written — the owner is told a successful
consent action failed. `skill reject` crashes the same way after its
correct no-write outcome, and `skill override` shares the same rendering
path. `--json` exits `0` with the correct object, and the web UI is
unaffected, which is why the existing suite (14/14 in `skill.test.ts`,
driving `--json`/registry paths only) ships green over the defect.

Root cause (verified in source at `fcd5f4b`): the server answers
`POST /v1/skills/:id/commands` with `{ skill: <result> }` where the result
is `ApprovalResult { intakeId, kind, treeDigest, approver, status }`
(approve/override) or `{ intakeId, status, approved }` (reject) — see
`packages/devweft/src/skills/decisions.ts` and `handleSkillCommand` in
`packages/devweft/src/cli/serve.ts`. But `packages/devweft/src/cli/skill.ts`
casts that payload to the list/detail `SkillSummary`
(`{ id, sourceName, status, licence, treeDigest, risk?, verdict? }`) and
passes it to `printSummary`, which calls `sanitize(skill.sourceName)` with
`undefined` and `render.ts` reads `.length`. The summary shape is correct
for `list`/`show` (server `serializeSkillIntake`/`serializeSkillDetail` in
`api.ts`); it is simply the wrong shape for a decision response.

Evidence: `/tmp/opencode/consent-verify-2e294bdd/REPORT.md` §4 (installed
consent verification, task `2e294bdd`), run live against
`node packages/devweft/src/main.ts` at `fcd5f4b`: approve committed
(`inspected → approved`, `skill.approved {kind:"one-click", risk:"low"}`),
then human rendering crashed exit `1`; identical crash on reject; override
rendering affected by the same code path (not live-exercised there;
usage-error path verified exit `2` without `--reason`).

## What Changes

- The skill CLI gets **typed, command-specific rendering for the three
  decision subcommands** (`approve`, `override`, `reject`), mirroring the
  correct precedent already in `cli/plugin.ts` (`PluginApproval` /
  reject / `PluginRevocation` shapes, each rendered from its own fields):
  - `approve` / `override` render the `ApprovalResult` the server actually
    returned: `intakeId`, decision `kind` (`one-click` / `review` /
    `override`), `status`, `treeDigest`, `approver`. No `id`, `sourceName`,
    `licence`, `risk` or `verdict` is read from — or invented for — a
    decision payload.
  - `reject` renders `{ intakeId, status, approved }`, making explicit that
    nothing was approved (`approved: false`) and no approval row was written.
- Human rendering of a successful decision exits `0` and prints what the
  controller returned. `--json` output is **unchanged**: still exactly one
  JSON object per line carrying the returned result object verbatim
  (today's `--json` behaviour is already correct and is preserved, not
  "fixed" into a different shape).
- Refusals keep today's exact behaviour: the error-envelope message on
  stderr and the existing exit-code mapping (ordinary decision refusals —
  already-approved, high-risk-needs-override, override-without-reason
  (server side), not-high-risk, wrong-intake-kind — exit `1`; admission
  refusals `401/403/421` exit `3` with no state change; usage errors exit
  `2` before any request; unreachable controller exits `4`). No refusal is
  rendered as a success, and a refusal still prints no decision line.

## What does not change

- **Server contract, at all.** `POST /v1/skills/:id/commands` keeps returning
  `{ skill: ApprovalResult }` / `{ skill: { intakeId, status, approved } }`
  with the same status codes and the same single error envelope
  (`client-api` spec). No field is added, renamed or dropped — in
  particular no `SkillSummary` fields are fabricated server-side to satisfy
  the old renderer. `--json` consumers see byte-identical payloads.
- **Authorization.** `admit()` scope checks and the `requireHumanPrincipal`
  checks in serve and decisions are untouched; remote/agent/architect
  principals are still refused before any write.
- **Decision persistence.** Approval rows, status transitions and events
  (`skill.approved` / `skill.overridden`; reject writes neither a row nor a
  decision event) are untouched.
- **Consent text and verdict wording.** The "no findings by … on …" label
  and the never-"safe" rule are untouched; the decision output adds no
  verdict wording of its own.
- **Logs and API.** No event, log line or route changes. Web UI (`api.ts`
  skill decision POSTs) is untouched.
- `list` / `show` / `add` / `registry` rendering is untouched: `printSummary`
  and `printDetail` keep serving the summary/detail shapes they were
  written for and that the server actually sends on those routes
  (`serializeSkillIntake` / `serializeSkillDetail`).

## Capabilities

### New Capabilities
- (none)

### Modified Capabilities
- `cli`: a new requirement — skill decision subcommands (`approve`,
  `override`, `reject`) render their own typed decision results, exit `0`
  on success in both human and `--json` modes, and preserve the refusal
  exit-code mapping. No existing requirement text changes; `list`/`show`
  summary rendering is restated only as the unchanged contrast.

No `skill-intake` or `client-api` requirement changes: the intake policy,
the decision results and the envelopes already specified there are correct —
only the CLI's human rendering disagrees with them. This change therefore
deltas the `cli` capability only.

## Out of scope

- Any authorization, sandbox, plugin-execution or network change (the
  plugin consent path already renders typed results correctly; its known
  cosmetic `licence: unknown` mislabel on the approve line, consent-report
  G3, is **not** fixed here and is recorded as a separate possible follow-up).
- Server-side summary enrichment, new API fields, or a `GET` follow-up read
  after a decision (e.g. re-reading the intake to print `sourceName` /
  `licence`): the decision line shows exactly what the decision returned.
- Packaged/SEA-binary consent evidence (consent-report G2) — the final
  packaged consent UI run is recorded as independent evidence only; it is
  not acceptance for this rendering fix and does not gate it.
- Web UI, TUI, MCP skill surfaces; `skill registry …` rendering (already
  correctly shaped and tested).

## Traceability

- PRD ids: DW-012 (central capabilities library — quarantine, scan,
  licence-review, pin/register, flag uncertainty for humans: a human who
  cannot see a successful approval confirmed cannot complete the consent
  step), DW-024 (observability and control — the CLI must report actual
  outcomes truthfully; a post-commit crash reports failure for a success),
  DW-003 (terminal-first surface), DW-022 (professional quality — audit
  trail the owner can actually read). Verified DW-012/DW-024 text in
  `docs/requirements/PRD.md`.
- ADRs (all verified Accepted): ADR-024 (skill intake — approval/override
  policy, verdict wording), ADR-020 as amended by ADR-038 (plain CLI,
  `--json` contract, sanitised rendering), ADR-018 (loopback envelope,
  admission, exit-code mapping basis), ADR-017 (single writer — CLI is a
  loopback client only; the fix stays client-side rendering).
- GitHub issue: #29 (release acceptance; OA-11 scenarios include the owner
  consent run this unblocks). Related: #44 (skill intake decisions, M3-04 —
  origin of the decision surface). No new/synthetic issue created.
- EXECUTION.md scenarios affected: scenario 6 ("A newly discovered skill is
  scanned, pinned and approved or quarantined; unsafe skills are never
  activated") — the approve/override/reject completion step becomes
  observable to the human instead of crashing after commit.
- Dependency evidence: consent verification task `2e294bdd`,
  `/tmp/opencode/consent-verify-2e294bdd/REPORT.md` (scratch-`DEVWEFT_HOME`
  local build at `fcd5f4b`; no packaged binary exercised — see Out of scope).

## Owner approval required

None. No new dependency, ADR change, spend, install, GitHub-settings or
credential change; no authorization, sandbox, plugin-execution or network
behaviour changes. Baseline `fcd5f4b`; implementation lands client-side in
`packages/devweft/src/cli/skill.ts` only (plus its tests).
