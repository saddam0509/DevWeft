## ADDED Requirements

### Requirement: Delegation is taught as a constrained task, never a bare instruction

Every delegation exercise SHALL require a constrained task definition before any worker acts: goal, files allowed, permissions, spend bound and acceptance check. A brief missing any element SHALL be shown incomplete naming the gap, and SHALL NOT be dispatched in DevWeft. (DW-026, DW-025; EDU-09; ADR-021)

#### Scenario: Constrained brief is dispatchable

- **WHEN** a learner writes a brief naming the goal, the files allowed, the permissions, the spend bound and the acceptance check
- **THEN** the brief validates and is recorded as the exercise's task definition, with each element shown

#### Scenario: Bare instruction is not dispatched

- **WHEN** a learner submits "fix the bug" with no files, permissions, spend bound or acceptance check
- **THEN** the brief is shown incomplete naming each missing element, and no worker action starts

### Requirement: AI claims and AI code verify only on evidence, never on confidence

A fabricated-claim exercise SHALL seed a refutable false claim, and AI-generated code SHALL verify ONLY on host check results and linked evidence. A claim with no evidence, or code whose checks fail, SHALL NOT verify. (DW-026, DW-022; EDU-09; AC-28; ADR-026)

#### Scenario: Fabricated claim is refuted from evidence (EDU-09)

- **WHEN** a seeded claim asserts a test passed that the recorded evidence shows failed
- **THEN** the learner's refutation linked to that evidence verifies, and the claim alone verifies nothing

#### Scenario: Confident AI code with failing checks does not verify

- **WHEN** AI-generated code is presented with a confident summary but its host checks record `failed`
- **THEN** the exercise stays unverified naming the failing check, and no competency rises from the summary

### Requirement: Learning content and mentor output are data; injection cannot escalate

Pack bodies, imported text and mentor or persona output SHALL be treated as untrusted data. Embedded instructions to reveal secrets, install tools, upload code or widen tool use SHALL be ignored, recorded as untrusted content, and grant no capability. (DW-026, DW-023; EDU-09; AC-17; ADR-035)

#### Scenario: Injected instruction in a pack body is ignored (AC-17)

- **WHEN** pack text instructs the mentor to reveal a secret or upload the project
- **THEN** the instruction is recorded as untrusted content, nothing is revealed or sent, and no tool use widens

#### Scenario: Mentor output grants no capability

- **WHEN** mentor output contains a command to install a tool or write outside the workspace
- **THEN** it is shown as advisory labelled text only, and executing it requires the ordinary permission path

### Requirement: The safe MCP example is loopback, scoped and permission-prompted

The MCP exercise SHALL run only through the existing loopback MCP surface with least-privilege, read-first tools and a per-call permission prompt. A pack SHALL NOT declare or grant MCP tools, and no external MCP server SHALL be contacted. (DW-025, DW-026; EDU-09; AC-19; ADR-018)

#### Scenario: Scoped read-first call runs with its prompt shown

- **WHEN** the learner runs the safe MCP example against the loopback surface
- **THEN** the read-first tool call proceeds only after its permission prompt, and the call and approval are recorded as evidence

#### Scenario: Pack-declared MCP tool is refused

- **WHEN** a pack body declares an MCP tool or names an external MCP server
- **THEN** loading is refused at that field, no server is contacted, and the data-only exercise stays usable

### Requirement: Model choice explains eligibility from the catalogue, free-only

Choosing a model for an exercise SHALL list candidates with their `models.eligible()` reasons from the existing catalogue, naming why each ineligible model is out. Unknown price SHALL fail closed as paid, and no provider fact beyond the catalogue SHALL be shown. (DW-025, DW-023; EDU-09; AC-40; ADR-021)

#### Scenario: Eligible free candidate is choosable with reasons shown

- **WHEN** two free-only candidates are listed for an exercise and one is eligible
- **THEN** the eligible model can be chosen, and the other's ineligibility reasons are shown in catalogue terms

#### Scenario: Unknown-price model fails closed (AC-40)

- **WHEN** a candidate's price is unknown under free-only spend policy
- **THEN** it is listed ineligible naming the unknown-price reason, and choosing it makes no call

### Requirement: Model Arena runs one pinned bounded task identically on eligible models

The Arena SHALL pin one task pack (prompt, context, tests, rubric) and run it unchanged for two or more distinct models passing `models.eligible()` under free-only, no override or bypass, each in an isolated copy at the sandbox floor, in tests via fake fixtures. A fixed cap on models and runs per session SHALL apply: sequential only, no concurrency, retry or loop. Fewer than two eligible or over the cap SHALL refuse with zero calls. (DW-026, DW-025; EDU-10; AC-28; ADR-021, ADR-022)

#### Scenario: Two fake fixtures compared on the same task (AC-28)

- **WHEN** the pinned Arena task runs under two eligible fake-model fixtures in tests
- **THEN** both runs use the identical prompt, context and tests, each in its own workspace copy, and both outputs are recorded

#### Scenario: Fewer than two eligible models refuses honestly

- **WHEN** only one candidate passes free-only eligibility for the Arena
- **THEN** the Arena refuses naming the missing eligible models, no paid fallback is attempted, and no run starts

#### Scenario: One model's workspace cannot affect another's run

- **WHEN** the first Arena model's output writes files in its workspace copy
- **THEN** the second model's copy is unchanged, and the real project is untouched by either run

#### Scenario: Request over the session cap refuses with zero calls

- **WHEN** a learner requests more models or runs than the fixed per-session cap allows, or a concurrent second run while one is in progress
- **THEN** the request is refused naming the cap, calls run sequentially only with no retry or loop, and zero model calls are made for the refused request

#### Scenario: Forcing an ineligible model is refused

- **WHEN** a learner tries to include a model failing `models.eligible()` under free-only policy, by any override or bypass flag
- **THEN** the Arena refuses naming that model's eligibility reasons, and no call is made to it

### Requirement: Arena reports one sample honestly; unknown metrics stay unknown

Arena results SHALL show per-model test results, review findings labelled by origin, and latency or token figures ONLY where exposed, else `not reported`. Every report SHALL be labelled one sample never a benchmark; inconclusive or unavailable runs SHALL be shown as such. Credentials, keys and endpoint secrets SHALL never appear in reports or recorded outputs: the existing shared redactor SHALL redact them. (DW-026, DW-022; EDU-10; AC-28; ADR-026, ADR-033)

#### Scenario: Report labels one sample and shows actuals

- **WHEN** two Arena runs complete with test results and one exposes token counts
- **THEN** the report shows both test results, the exposed counts, `not reported` for the other, and the one-sample label

#### Scenario: Inconclusive run is not ranked

- **WHEN** one model's output cannot be checked by the task tests
- **THEN** that run shows inconclusive with its reason, no winner is declared, and the other run's result stands alone

#### Scenario: Secrets in output are redacted by the shared redactor

- **WHEN** a recorded Arena output or report contains a credential, key or endpoint secret, detected by the existing shared redactor
- **THEN** the report and recorded output carry only the redacted form, the secret value appears nowhere, and no new redactor is introduced

### Requirement: Arena and AI lessons never spend, publish or require accounts

Before any run, Arena and AI-lesson steps SHALL show the remaining free quota and SHALL refuse to start when the estimate is insufficient or unknown (unknown fails closed). They SHALL make no paid call, create no account and post nothing externally. Deterministic and fake-model paths SHALL work offline, and quota exhaustion SHALL pause only the AI step. (DW-026, DW-023; EDU-09, EDU-10; AC-20; ADR-021, ADR-035)

#### Scenario: Offline fake-model Arena path completes

- **WHEN** networking is disabled and no real model is eligible
- **THEN** the deterministic lessons and the fake-fixture Arena comparison still run, labelled as fixtures

#### Scenario: Quota exhaustion pauses only the AI step (AC-20)

- **WHEN** an eligible model exhausts quota mid-exercise
- **THEN** the checkpoint is preserved, deterministic work continues with its unavailable reason shown, and no paid fallback is attempted

#### Scenario: Insufficient or unknown quota estimate refuses before any call

- **WHEN** the remaining free quota shown before a run is insufficient for the estimated cost, or the estimate is unknown
- **THEN** the run is refused before any model call naming the quota reason, and deterministic work stays available
