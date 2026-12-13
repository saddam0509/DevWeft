# Design: typed, command-specific rendering for `devweft skill` decisions

## Verified current shapes (baseline `fcd5f4b`)

Source-verified before scoping; line references are to the baseline tree.

| Surface | Shape actually sent/returned |
|---|---|
| `GET /v1/skills`, `GET /v1/skills/:id` (`api.ts` `serializeSkillIntake`/`serializeSkillDetail`) | `{ id, sourceName, origin, licence, treeDigest, provisionalRisk, status, quarantinePath, createdAt, updatedAt }` (+ detail: `findings`, `scanRuns`, `approvals`, `risk`, `verdict`, `incompleteScanners`) — matches CLI `SkillSummary` |
| `POST /v1/skills/:id/commands` approve/override (`serve.ts handleSkillCommand`, `decisions.ts ApprovalResult`) | `{ skill: { intakeId, kind, treeDigest, approver, status } }`, HTTP 200 |
| `POST /v1/skills/:id/commands` reject (`decisions.ts rejectSkill`) | `{ skill: { intakeId, status, approved: false } }`, HTTP 200 |
| Refusals | single error envelope `{ error { code, message } }`; `LoopbackClient` maps 401/403/421 and admission codes to exit `3`, others to exit `1`; usage errors exit `2` in the CLI before any request; unreachable exits `4` |

The defect: `cli/skill.ts` `approve`/`override`/`reject` cases type the
response as `{ skill: unknown }`, cast `res.value.skill as SkillSummary`,
and call `printSummary`. For a decision payload `skill.id` and
`skill.sourceName` are `undefined`; `printSummary` passes
`skill.sourceName` to `sanitize()` (`cli/render.ts`), which reads
`.length` and throws. Because the throw happens after the server commit
and outside any handler, the process exits `1` — a successful consent
action reported as failure. In `--json` mode `printSummary` only spreads
the object, so it already exits `0` correctly; that behaviour is the
contract to preserve.

## Approach (client-side only)

Follow the precedent already proven in `cli/plugin.ts`: each subcommand
declares its own result interface and renders from its own fields
(`PluginApproval`, the inline reject shape, `PluginRevocation`).

1. In `packages/devweft/src/cli/skill.ts`:
   - Add a `SkillApproval` interface mirroring `ApprovalResult`
     (`intakeId`, `kind`, `treeDigest`, `approver`, `status`) and type the
     approve/override requests with it; type reject with
     `{ intakeId, status, approved }`. Remove the `as SkillSummary` casts
     on the three decision cases.
   - Add `printApproval` / `printRejection` helpers (or one
     `printDecision` dispatcher) next to `printSummary`:
     - `--json`: emit the returned object verbatim via `jsonLine`
       (unchanged bytes from today — the object the server sent is the
       object printed; no field filtering, no synthesis).
     - Human approve/override line, built **only** from returned fields,
       e.g. `"<intakeId>  status: <status>  kind: <kind>  digest: <treeDigest>  approver: <approver>"`,
       every interpolated value passed through `sanitize()` as data
       (ADR-020). Wording is the implementer's choice within the spec's
       scenario bounds; the required content is intake id, status, kind.
     - Human reject line from `{ intakeId, status, approved }`, e.g.
       `"<intakeId>  status: <status>  approved: false"`.
     - Defence in depth consistent with `render.ts` ownership: helpers
       tolerate absent optional display fields by omitting them rather
       than throwing — but the typed contract is the real guard; no
       `SkillSummary` field is ever read from a decision payload.
   - `list`/`show`/`add`/`registry` cases, `printSummary`, `printDetail`,
     `fail()` and all exit-code paths are untouched. `fail()` keeps mapping
     envelope outcomes through the existing `ClientOutcome.exitCode`
     (1 ordinary / 3 admission), so refusal behaviour cannot drift.
2. No server change: `serve.ts handleSkillCommand`, `api.ts` routes,
   `decisions.ts`, `skills/index.ts` exports, store, events and logs are
   untouched. The response envelope `{ skill: <result> }` stays exactly as
   the web UI and `--json` consumers already receive it.

## Why not the alternatives

- **Server returns a `SkillSummary` instead** (enrich the decision
  response with `id`/`sourceName`/`licence`/…): changes the wire contract
  for every consumer, risks `--json` drift, and fabricates summary fields
  on a decision result the spec (`client-api` single envelope discipline,
  ADR-018) does not call for. Rejected by the task architecture: typed
  command-specific display using existing response envelopes.
- **CLI re-reads `GET /v1/skills/:id` after a decision** to print the
  summary: adds a second request and a read-after-write race (the printed
  state could diverge from the decision just taken), and still would not
  show the decision `kind`. Rejected.
- **Make `sanitize()` null-tolerant**: hides the type lie, prints an empty
  identity for the skill, and leaves `licence: undefined` rendering —
  success that reports nothing. Rejected as the fix (tolerance in the new
  helpers is belt-and-braces only, not the mechanism).

## Tests (implementation phase; proving scenarios deterministically)

The existing `skill.test.ts` harness already runs a real in-process
controller (store + `ServeHandler` + loopback API) and drives the real
`LoopbackClient` — that is the "normal CLI / exact production shape"
acceptance surface. It currently only exercises decisions with
`json: true`, which is why the crash shipped green. Implementation adds,
in `packages/devweft/src/cli/skill.test.ts`:

- Human-mode ( `json: false`) `override` on a blocked intake against the
  real controller → exit `0`, stdout carries intake id / `status: approved`
  / kind `override`, store shows approval row + status `approved`.
  (Pre-fix this throws/exits `1` after commit — the regression test.)
- Human-mode `approve` on a clean low-risk intake (landed + inspected in
  the fixture store, one-click) → exit `0`, kind `one-click` shown.
- Human-mode `reject` on a review intake → exit `0`, `approved: false`
  shown, no approval row, status unchanged.
- Human-mode ordinary refusal (re-approve an approved intake) → exit `1`,
  envelope message on stderr, no decision line, single approval row.
- `--json` approve/override/reject → exactly one line, field-for-field the
  `ApprovalResult` / reject object (locks the unchanged contract).
- Admission refusal stays exit `3` (already covered server-side in
  `serve-skills.test.ts`; CLI mapping unchanged — assert via the existing
  harness if a cheap client-side case exists, otherwise rely on the
  unchanged `fail()` path + server tests).

No fabricated-field test doubles: fixtures use the real controller shapes;
the only stubbed client in the file remains the pre-existing
unknown-subcommand case. The final packaged consent UI run (consent-report
G2) is recorded as independent evidence when the owner/architect runs it —
it does not accept or gate this change.

## Platforms

None. Pure client-side rendering in the plain-Node CLI (ADR-020); no OS
API, path, permission or terminal difference (non-TTY output is the same
plain lines; `sanitize()` behaviour unchanged). No ADR conflict:
ADR-024 policy untouched, ADR-018 envelope untouched, ADR-017 single
writer untouched, ADR-020 `--json` verbatim rule honoured.

## Open questions

- Exact human line wording (order/spacing of digest and approver) —
  implementer's choice within scenario bounds; reviewer confirms the
  mandated fields are present and nothing summary-shaped is invented.
- None blocking. The plugin approve-line `licence: unknown` cosmetic
  (consent-report G3) is deliberately out of scope here; if the architect
  wants it, it is a one-line follow-up in `cli/plugin.ts`, not this change.
