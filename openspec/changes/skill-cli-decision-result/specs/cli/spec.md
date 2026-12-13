# cli Specification Delta

## ADDED Requirements

### Requirement: Skill decision subcommands render their own decision results
`devweft skill approve|override|reject --id <intake-id>` SHALL render the returned decision result — `ApprovalResult` for approve/override, `{ intakeId, status, approved }` for reject — fields taken only from that object, exiting `0` on success in human and `--json` modes, and SHALL NOT fabricate summary fields or label the skill "safe". (DW-012, DW-024; ADR-024, ADR-020, ADR-018)

#### Scenario: Ordinary approve renders the decision and exits 0
- **WHEN** a local human runs `devweft skill approve --id <intake>` without `--json` for an inspected low-risk skill with a known licence and completed scans, and the controller returns the `ApprovalResult`
- **THEN** stdout shows the intake id, `status: approved` and the `one-click` kind (with the returned tree digest and approver), the exit code is `0`, and the approval row, status change and `skill.approved` event the server committed are exactly the ones reported

#### Scenario: Approve at review renders the review kind
- **WHEN** a local human approves a medium-risk (or unknown-licence / incomplete-scan) skill at review and the controller returns kind `review`
- **THEN** the human output shows kind `review` from the returned `ApprovalResult`, `status: approved`, and exits `0`, with no licence, risk or verdict field invented for the line

#### Scenario: Override renders the override decision
- **WHEN** a local human runs `devweft skill override --id <intake> --reason <text>` for a high-risk intake and the controller returns kind `override`
- **THEN** stdout shows the intake id, `status: approved` and the `override` kind (with the returned tree digest and approver), and the exit code is `0`

#### Scenario: Reject renders the not-approved outcome
- **WHEN** a local human runs `devweft skill reject --id <intake>` and the controller returns `{ intakeId, status, approved: false }`
- **THEN** stdout shows the intake id, its unchanged status and that it was not approved, no approval row exists for the digest, and the exit code is `0`

#### Scenario: Decision `--json` is the returned result verbatim
- **WHEN** a user runs `devweft skill approve|override|reject --id <intake> --json`
- **THEN** stdout is exactly one JSON line carrying the returned result object (`{ intakeId, kind, treeDigest, approver, status }` or `{ intakeId, status, approved }`), field-for-field the controller's payload and identical to today's `--json` output, and the exit code is `0`

#### Scenario: Ordinary refusal prints the envelope and exits 1
- **WHEN** a skill decision is refused for an ordinary reason (already approved for the digest, high risk requiring an owner override, override attempted on a non-high-risk intake, override with an empty server-side reason, or wrong intake kind) in human mode
- **THEN** stderr carries the error-envelope message, stdout carries no decision line, the exit code is `1`, and no approval row or status change is written

#### Scenario: Admission refusal exits 3 with no state change
- **WHEN** admission refuses a skill decision (missing/invalid credential or a principal without the required scope, including a remote, agent or architect principal)
- **THEN** the CLI prints the refusal reason, exits `3`, and no approval row is created and the skill status is unchanged

#### Scenario: No rendering path reads summary fields from a decision
- **WHEN** `approve`, `override` or `reject` succeeds, in human mode
- **THEN** rendering reads only fields present on the returned decision object; a payload lacking `sourceName` or `licence` renders and exits `0` rather than throwing, and no summary field is synthesised to fill the line
