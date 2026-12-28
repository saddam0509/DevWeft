# provider-eligibility Specification

## Purpose
Lets the DevWeft controller decide, deterministically and without any model call, whether a given model is eligible for a role in a project, and which other providers are available for recovery. It owns the `eligible()` contract, the closed Reason set, price classes and spend policy, the training-consent rule, allow/deny lists, and `recoveryCandidates()` (ADR-021; DW-005, DW-006, DW-007, DW-008, DW-023).

## Requirements

### Requirement: The eligibility filter is a pure deterministic function with canonical reason order
The system SHALL implement `eligible(candidate, ctx)` returning `{ eligible: boolean, reasons: Reason[] }`, true exactly when `reasons` is empty. It SHALL be pure, perform no I/O and no model calls, and SHALL return reasons in the canonical declared order of the Reason set (ADR-021; DW-007).

#### Scenario: Free tool model is eligible for a worker under free-only
- **WHEN** a candidate has authorised access (`api-key`), is listed, has zero price, `entry.tool_call === true`, context ≥ `ctx.minContext`, account signed in and not paused, and the project has no deny entry for it
- **THEN** `eligible()` returns `{ eligible: true, reasons: [] }`

#### Scenario: Same inputs give the same result on repeated calls
- **WHEN** `eligible()` is called twice with identical candidate and context
- **THEN** both results are identical, including the order of reasons

#### Scenario: Eligibility makes no network or model calls
- **WHEN** `eligible()` is run against a candidate whose provider is unreachable
- **THEN** the function still returns purely from the supplied candidate and context, with no call attempted

### Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free
The system SHALL classify price as `free` when access is `local` or cost input and output are both zero, `paid` when any stated cost is positive, and `unknown` when cost is missing or partial. A missing or partial price SHALL never classify as `free` (ADR-021; DW-023).

#### Scenario: Local model with no price data is free
- **WHEN** a candidate has access `local` and no cost data
- **THEN** its price class is `free` and no `spend-*` reason appears

#### Scenario: Missing price classifies as unknown, not free
- **WHEN** a candidate has access `api-key` and no cost data
- **THEN** its price class is `unknown`

#### Scenario: Partial price classifies as unknown
- **WHEN** a candidate has a cost input but no cost output
- **THEN** its price class is `unknown`

### Requirement: Spend policy gates price classes; unknown under budget needs approval
The system SHALL, under `free-only`, exclude non-free models (`spend-paid`, `spend-unknown`); under `budget`, SHALL exclude an unknown-price model unless its `provider/model` key is in `policy.approvedUnknown` (`price-unknown-unapproved`). A paid model under `budget` SHALL get no spend reason (ADR-021; DW-023).

#### Scenario: Paid model excluded under free-only
- **WHEN** a candidate's price class is `paid` and `ctx.policy.spend` is `free-only`
- **THEN** reasons include `spend-paid`

#### Scenario: Unknown-price model excluded under free-only
- **WHEN** a candidate's price class is `unknown` and `ctx.policy.spend` is `free-only`
- **THEN** reasons include `spend-unknown`

#### Scenario: Unknown-price model excluded under budget without approval
- **WHEN** a candidate's price class is `unknown`, `ctx.policy.spend` is `budget`, and the key is not in `policy.approvedUnknown`
- **THEN** reasons include `price-unknown-unapproved`

#### Scenario: Unknown-price model allowed under budget with approval
- **WHEN** a candidate's price class is `unknown`, `ctx.policy.spend` is `budget`, and the key is in `policy.approvedUnknown`
- **THEN** no price reason appears

#### Scenario: Paid model under budget gets no spend reason
- **WHEN** a candidate's price class is `paid` and `ctx.policy.spend` is `budget`
- **THEN** neither `spend-paid`, `spend-unknown` nor `price-unknown-unapproved` appears

### Requirement: Only authorised access classes are eligible; approval before verification is a reviewed local overlay entry
The system SHALL require overlay access in `local`, `api-key`, `free-tier` or `subscription-cli`; missing, unverified or `web-session` access yields `access-unverified`. Before upstream overlay verification, a model is explicitly approved only via a human-reviewed local overlay entry; no extra candidate field is added (ADR-021; DW-006).

#### Scenario: Provider without overlay entry is unverified
- **WHEN** `candidate.overlay` is undefined
- **THEN** reasons include `access-unverified`

#### Scenario: Web-session access is never authorised
- **WHEN** the overlay access is `web-session`
- **THEN** reasons include `access-unverified` even if the model is free and listed

#### Scenario: Human-reviewed local overlay entry approves a model before upstream verification
- **WHEN** no verified upstream overlay entry exists, AND a human has reviewed and added a local overlay entry giving an authorised access class
- **THEN** `access-unverified` does not appear, provided all other checks pass

### Requirement: Only listed models are eligible
The system SHALL report `not-listed` for a candidate whose live listing (`candidate.listed`) is false; only listed models can be chosen (ADR-021; DW-005).

#### Scenario: Unlisted model is excluded
- **WHEN** `candidate.listed` is false
- **THEN** reasons include `not-listed`

### Requirement: Capability fits the role
The system SHALL require `entry.tool_call === true` for role `worker` (`no-tool-calls`); SHALL require `(entry.limit.context ?? 0) >= ctx.minContext` (`context-too-small`); SHALL require `entry.reasoning === true` when `ctx.requireReasoning` is set (`no-reasoning`); architects SHALL NOT be rejected for lacking tool calls by `eligible()` itself, though a role's `requireToolCalls` rule may exclude them in the roles composition (ADR-021; DW-007, DW-008).

#### Scenario: Worker needs tool calls
- **WHEN** `ctx.role` is `worker` and `entry.tool_call` is not true
- **THEN** reasons include `no-tool-calls`

#### Scenario: Architect without tool calls is allowed
- **WHEN** `ctx.role` is `architect` and `entry.tool_call` is false
- **THEN** `no-tool-calls` does not appear

#### Scenario: Small context is excluded
- **WHEN** the entry context is below `ctx.minContext`
- **THEN** reasons include `context-too-small`

#### Scenario: Missing reasoning when required
- **WHEN** `ctx.requireReasoning` is true and `entry.reasoning` is not true
- **THEN** reasons include `no-reasoning`

### Requirement: Training on prompts requires per-project consent, asked once at setup
The system SHALL treat a provider as may-train when the overlay states `trainsOnPrompts` is true, and SHALL treat free-tier providers with no training statement as may-train. When may-train and `ctx.project.trainingConsent` is false, the reason SHALL be `training-consent-missing` (ADR-021; DW-023).

#### Scenario: Free tier without statement needs consent
- **WHEN** a candidate has access `free-tier`, no `trainsOnPrompts` statement, and the project has not consented
- **THEN** reasons include `training-consent-missing`

#### Scenario: Overlay-stated training on an api-key provider needs consent
- **WHEN** a candidate has access `api-key` with overlay `trainsOnPrompts: true`, and the project has not consented
- **THEN** reasons include `training-consent-missing`

#### Scenario: Consent given makes the model eligible
- **WHEN** the same may-train candidate is evaluated with `project.trainingConsent` true
- **THEN** `training-consent-missing` does not appear

#### Scenario: Consent is asked once at project setup
- **WHEN** a new project is created
- **THEN** training consent is asked once and stored in the project context, and later task runs do not ask again

### Requirement: Account state gates eligibility
The system SHALL report `signed-out` when the candidate's account is present and not signed in, and `limit-paused` while `account.pausedUntil` is greater than `ctx.now`; an expired pause SHALL NOT block eligibility; an absent account SHALL NOT by itself produce an account reason (ADR-021; DW-006, DW-010).

#### Scenario: Signed-out account is excluded
- **WHEN** `candidate.account.signedIn` is false
- **THEN** reasons include `signed-out`

#### Scenario: Limit-paused account is excluded
- **WHEN** `account.pausedUntil` is after `ctx.now`
- **THEN** reasons include `limit-paused`

#### Scenario: Expired pause is eligible
- **WHEN** `account.pausedUntil` is at or before `ctx.now`
- **THEN** `limit-paused` does not appear

#### Scenario: Absent account produces no account reason
- **WHEN** `candidate.account` is undefined and every other check passes
- **THEN** neither `signed-out` nor `limit-paused` appears

#### Scenario: Stored pause joins into the candidate unchanged
- **WHEN** an account has a `limit_pauses` row and is otherwise eligible
- **THEN** the joined `pausedUntil` is the stored value, and eligibility reports `limit-paused` exactly while it is after `ctx.now`

### Requirement: Project allow and deny lists filter eligibility, deny wins
The system SHALL report `denied` when the `provider/model` key is in `ctx.project.deny`; SHALL report `not-allowed` when `ctx.project.allow` is non-empty, the key is not in it, and the key is not denied. Deny SHALL win over allow (ADR-021; DW-007).

#### Scenario: Deny list excludes
- **WHEN** the key is in the deny list
- **THEN** reasons include `denied`

#### Scenario: Key in both allow and deny gives denied
- **WHEN** the key is in both `deny` and `allow`
- **THEN** reasons include `denied` and do not include `not-allowed`

#### Scenario: Allow list restricts
- **WHEN** `ctx.project.allow` is non-empty and does not contain the key
- **THEN** reasons include `not-allowed`

### Requirement: Reasons form a closed set, are all reported, in canonical order
The system SHALL produce reasons only from the closed set `access-unverified | not-listed | spend-paid | spend-unknown | price-unknown-unapproved | no-tool-calls | context-too-small | no-reasoning | training-consent-missing | signed-out | provider-disabled | limit-paused | denied | not-allowed`, SHALL report every applicable reason in one call, and SHALL order them as declared here (ADR-021).

#### Scenario: Multiple failures reported together in canonical order
- **WHEN** a candidate is unlisted, paid under `free-only`, and signed out
- **THEN** reasons are exactly `[not-listed, spend-paid, signed-out]` in that order

#### Scenario: All applicable reasons reported together
- **WHEN** a candidate fails access, listing, spend, capability, consent, account and list checks at once
- **THEN** every applicable reason appears in the one result, in canonical order, and no reason outside the closed set appears

#### Scenario: Disabled provider reports provider-disabled in position

- **WHEN** a candidate is otherwise eligible, signed out, and its provider is disabled
- **THEN** reasons are exactly `[signed-out, provider-disabled]` in that order

### Requirement: Recovery candidates are eligible models on a different provider
The system SHALL implement `recoveryCandidates(failed, candidates, ctx)` returning exactly the eligible candidates whose `provider` differs from `failed.provider`, so recovery never moves work to another account of the same provider (ADR-021; DW-006, DW-010).

#### Scenario: Recovery skips same-provider other account
- **WHEN** the failed task's provider matches another candidate's provider on a different account
- **THEN** that candidate is not in the recovery set

#### Scenario: Recovery allows another provider
- **WHEN** an eligible candidate on a different provider is supplied
- **THEN** it is in the recovery set

#### Scenario: No recovery candidates when all are ineligible or same provider
- **WHEN** no candidate is eligible on a different provider
- **THEN** the recovery set is empty and the scheduler reports all ineligible rather than failing over within the provider

### Requirement: Budget amounts and per-task cost ceilings are enforced outside eligible()
The system SHALL NOT enforce budget amounts or per-task cost ceilings inside `eligible()`; `ctx.policy` carries only the spend mode and approved-unknown keys. Amount and ceiling enforcement is owned by the scheduler and, for role chains, by the roles preview composition in change `m9-04-roles` (ADR-021; DW-023).

#### Scenario: Paid model under budget has no spend reason regardless of ceiling
- **WHEN** a paid candidate is evaluated under `budget`
- **THEN** `eligible()` reports no price reason, and any ceiling decision is left to the scheduler

### Requirement: Merit ranking runs only on the eligible set
The system SHALL NOT include merit scoring in `eligible()`; DW-008 merit ranking SHALL run only on models already judged eligible (ADR-021; DW-008).

#### Scenario: High-merit but ineligible model stays ineligible
- **WHEN** a model would merit-rank first but has a deny entry
- **THEN** `eligible()` reports `denied` regardless of merit

### Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
DevWeft SHALL read reviewed overlay entries only from the user-level `reviewed-overlay.json`, written only after explicit UI/CLI confirmation. Each stated field (access, price, limit, tools, listing, trains-on-prompts) wins over stored evidence; stored rows are rebuilt from the file at `serve` start and reload. The whole file SHALL be refused (no overlay candidates; `doctor` fails) if not owner-only or valid, missing `reviewedBy`/`reviewedAt`/`evidence`, or naming a gateway route. (ADR-021/041)

#### Scenario: Owner-only reviewed entry makes an allowed runner eligible
- **WHEN** the owner-only file has a reviewed `local` entry with zero cost for a runner in `allowedRunners`
- **THEN** `eligible()` passes that candidate under free-only and the scheduler can lease to it

#### Scenario: World-readable file is refused
- **WHEN** the file mode grants any group or other permission
- **THEN** no overlay candidate is produced and `doctor` reports the refusal

#### Scenario: Entry without review evidence is refused
- **WHEN** an entry lacks `reviewedBy`, `reviewedAt` or `evidence`
- **THEN** the file is refused and the runner stays ineligible

#### Scenario: Gateway route needs M2 route evidence
- **WHEN** an entry declares `gateway: true`
- **THEN** the file is refused with reason `gateway-route-evidence-required`

#### Scenario: Missing cost stays unknown
- **WHEN** a reviewed entry has no `cost`
- **THEN** its price class is `unknown` and free-only mode keeps it ineligible

#### Scenario: Reviewed file evidence fills missing stored evidence without a catalogue snapshot
- **WHEN** no catalogue snapshot or overlay rows are stored, AND the owner-only reviewed file has a zero-cost `local` entry with tool calls for a runner in `allowedRunners`, AND the live listing lists it
- **THEN** the rebuilt candidate carries the file's cost, limit, tool-call and access evidence and is eligible under free-only

#### Scenario: Stored evidence wins over reviewed file evidence
- **WHEN** stored catalogue or overlay-row evidence states any field NOT stated by the reviewed file entry for a runner
- **THEN** the rebuilt candidate carries the stored value for that field, and the reviewed file value wins for every field it states

#### Scenario: Reviewed file evidence wins over stored evidence (F2)
- **WHEN** stored catalogue or overlay-row evidence states a field for a runner AND the reviewed file entry states a different value for the same field
- **THEN** the rebuilt candidate carries the file value and the stored value is ignored for that field

#### Scenario: File edit plus restart takes effect without a manual store edit (F2)
- **WHEN** the owner edits `trainsOnPrompts` in `reviewed-overlay.json` and `serve` restarts
- **THEN** stored overlay rows are rebuilt from the file and `roles preview` no longer reports `training-consent-missing` for a `no` statement

#### Scenario: Confirmed write stores the entry owner-only and the controller reloads it
- **WHEN** a user confirms an overlay entry through the UI or CLI write path
- **THEN** the file is written atomically at owner-only permissions with `reviewedBy`, `reviewedAt` and `evidence` from the confirmation, and the running controller uses the entry on its next scheduling pass without a restart

#### Scenario: Unconfirmed or gateway entries are never written
- **WHEN** a write lacks the explicit acknowledgement, or the entry declares a gateway route
- **THEN** nothing is written and the existing file is unchanged

### Requirement: Eligibility candidates are backed by provider evidence
The resolver SHALL derive candidate capability, access and cost only from the catalogue, live listing and reviewed overlay evidence. A free-only gateway route SHALL be eligible only if each upstream member it can select is eligible under the current policy. (ADR-021, ADR-038; DW-005, DW-011, DW-023)

#### Scenario: Configured model has missing evidence
- **WHEN** a configured model has missing cost or approved access evidence
- **THEN** the resolver yields the corresponding ineligibility and does not infer local or free access

#### Scenario: Gateway alias hides an unverified fallback
- **WHEN** a gateway alias can pick an upstream member with paid, missing or unverified eligibility evidence
- **THEN** the free-only route is ineligible

#### Scenario: Verified gateway members pass the same policy
- **WHEN** every route member is identified with verified eligibility under the current free-only policy
- **THEN** the resolver returns the eligible members and their evidence

### Requirement: Gateway adapter evidence feeds the resolver without guessing topology
The OmniRoute adapter SHALL feed `resolveGatewayRoute` only members it can state completely from the gateway's own read response; incomplete evidence SHALL surface as unknown topology, and an explicitly empty combo SHALL surface as an empty route (ADR-015; ADR-021; DW-005, DW-011).

#### Scenario: Adapter members resolve through the existing policy
- **WHEN** the adapter returns complete members for an alias
- **THEN** `resolveGatewayRoute` applies the current policy to each member exactly as for fixture evidence

#### Scenario: Adapter unknown topology blocks the route
- **WHEN** the adapter cannot state complete topology for an alias
- **THEN** the route is ineligible with reason `gateway-topology-unknown`

#### Scenario: Adapter empty combo blocks as empty route
- **WHEN** the gateway states a combo with no models
- **THEN** the route is ineligible with reason `gateway-route-empty`

### Requirement: Controller candidates are built from stored evidence and ranked
The running controller SHALL build each scheduler candidate for an `allowedRunners` entry from the stored catalogue snapshot, overlay rows, account state, live-listing evidence and the startup-loaded reviewed overlay file evidence through the resolver, and SHALL order the eligible set with merit ranking. Absent evidence SHALL stay absent, never inferred (ADR-021; DW-005, DW-008, DW-023).

#### Scenario: Evidence-backed candidate is eligible and ranked
- **WHEN** an allowed runner has a free-priced catalogue entry, a reviewed overlay access class and a live listing
- **THEN** the controller's candidate is eligible and appears in ranked order

#### Scenario: Missing listing keeps the candidate ineligible
- **WHEN** an allowed runner has catalogue and overlay evidence but no listing source lists it
- **THEN** the candidate is ineligible with reason `not-listed`, recorded in the scheduler event

#### Scenario: Limit pause from the accounts store applies
- **WHEN** the account bound to an allowed runner has a live limit pause in `limit_pauses`
- **THEN** that candidate is ineligible for the pause duration and the task stays `ready` or moves to another eligible candidate

#### Scenario: Evidence changes take effect without restart
- **WHEN** the catalogue is refreshed, the overlay reloaded or an account state changes through the controller
- **THEN** the next scheduling pass uses the rebuilt candidates

#### Scenario: Reviewed file evidence makes the documented owner path eligible
- **WHEN** `allowedRunners` names a runner, no snapshot or overlay rows are stored, AND the owner-only reviewed file has a reviewed entry for it
- **THEN** the controller's candidate is eligible under free-only and the task leases to it without any catalogue refresh

### Requirement: Live listing comes from the runner and the gateway
Live-listing evidence SHALL come from a `ListingSource` port: the runner's own model list (OpenCode `opencode models`, read-only, with a 30 s bounded timeout) and, for gateway aliases, the gateway's routes. A reviewed overlay entry also counts, recorded with source `overlay`, whether it reached the controller as a stored overlay row or as startup-loaded reviewed-file evidence. A failed listing source lists nothing (ADR-021; DW-005, DW-011).

#### Scenario: Runner model list marks models listed
- **WHEN** the OpenCode listing returns `acme/model-a`
- **THEN** the candidate `acme/model-a` has listing evidence with source `runner`

#### Scenario: Listing source failure lists nothing
- **WHEN** the runner listing times out, exits non-zero or prints malformed output
- **THEN** no model gains listing evidence from it, the failure is recorded as an event, and the controller keeps running

#### Scenario: Slow first listing on Windows still lists models
- **WHEN** the first `opencode models` call on Windows takes longer than 10 s while the OpenCode background service initializes, but completes within 30 s
- **THEN** the listing succeeds, models gain listing evidence with source `runner`, and no `listing-failed` event is recorded

#### Scenario: Reviewed overlay entry still counts as listed
- **WHEN** an allowed runner has a reviewed overlay entry and no runner listing
- **THEN** the candidate has listing evidence with source `overlay`, so release 0.1 setups stay eligible

### Requirement: API keys are accessed only through the settling keychain method
Provider API keys SHALL be stored and read only through the OS keychain method settled by ADR-041 decision 2 (Linux `secret-tool`, macOS `/usr/bin/security`, Windows DPAPI via `powershell.exe`), invoked with argv arrays at absolute paths and secrets only on stdin, falling back to a warned AES-256-GCM encrypted file (scrypt, owner-only) with no new dependency. Only metadata is held in the database; detection is reported to the user. (ADR-021 as amended by ADR-041 decision 2; DW-006)

#### Scenario: Keychain access method is detected and reported
- **WHEN** the controller starts on a host with a usable OS keychain tool
- **THEN** vault status reports that backend by name, and no fallback file is used

#### Scenario: Fallback is warned, never silent
- **WHEN** no OS keychain tool is usable and an encrypted-file fallback with a user passphrase is active
- **THEN** vault status reports `encrypted-file` with a detail warning, and keys still round-trip

#### Scenario: No backend means no storage
- **WHEN** neither an OS keychain tool nor a fallback passphrase is available
- **THEN** adding a key is refused, nothing is stored in the database or on disk, and eligibility evidence is unchanged

### Requirement: Overlay writes reuse the loader rules atomically
Every overlay write SHALL validate the entry with the same rules the loader enforces (authorised access, required review fields, finite costs, positive context), SHALL refuse gateway routes, and SHALL replace the file atomically (temp plus rename) keeping it owner-only. (ADR-041 decision 3; ADR-021; DW-006)

#### Scenario: Malformed entry is refused without touching the file
- **WHEN** an entry to write has a bad access class, a negative cost, or a missing review field
- **THEN** the write is refused naming the field and the existing file stays byte-identical

#### Scenario: Re-adding a provider/model replaces its entry in place
- **WHEN** an entry for an already-stored provider/model is confirmed and written
- **THEN** the file holds exactly one entry for that provider/model with the new values, and other entries are unchanged

#### Scenario: trains-on-prompts flag states training use; unknown keeps the consent reason (F2)
- **WHEN** `overlay add --trains-on-prompts no|yes|unknown` is confirmed
- **THEN** the reviewed entry carries `trainsOnPrompts` false/true/absent, and `unknown` keeps `training-consent-missing`

### Requirement: Disabled providers are withheld from eligibility and recovery

A candidate whose provider is disabled SHALL be ineligible with reason `provider-disabled`; `providerEnabled` is supplied by the caller, keeping `eligible()` pure. Re-enabling restores ordinary evaluation, and disabling never kills a running task. (UF-07; DW-005, DW-010, DW-023; ADR-021)

#### Scenario: Otherwise-eligible model on a disabled provider is withheld

- **WHEN** a free, listed, tool-calling candidate carries `providerEnabled: false`
- **THEN** `eligible()` returns exactly `{ eligible: false, reasons: [provider-disabled] }`

#### Scenario: Recovery never moves work to a disabled provider

- **WHEN** the failed provider differs from a disabled provider's eligible-looking candidate
- **THEN** that candidate is absent from `recoveryCandidates()`

#### Scenario: Re-enabled provider evaluates normally again

- **WHEN** the same candidate is re-evaluated with `providerEnabled: true` and all other checks pass
- **THEN** `eligible()` returns eligible with no reasons

#### Scenario: Disable racing the lease is rechecked in the lease transaction

- **WHEN** a provider is disabled between candidate build and lease commit
- **THEN** the lease transaction re-reads `enabled` and refuses the lease, so no new work starts on the disabled provider

### Requirement: Custom provider models are unpriced until owner-attested

Models declared on a custom provider SHALL be stored as listing evidence with no cost (price class `unknown`); under free-only they stay ineligible until a human principal attests cost `0/0` through the existing `appendOverlayEntry` path (explicit confirmation, `reviewedBy`, `reviewedAt`, `evidence`), audited like any overlay write. A `baseUrl` change SHALL invalidate the attestation. `eligible()` itself is unchanged. (UF-07; DW-023, DW-005; ADR-021, ADR-041)

#### Scenario: Declared custom model is unknown-priced under free-only

- **WHEN** a custom provider declares a model with no stated cost and the run is free-only
- **THEN** its candidate carries `spend-unknown` and is not leased

#### Scenario: Registration alone never routes

- **WHEN** a custom provider record exists with no catalogue, overlay or listing evidence
- **THEN** no candidate for it is eligible and no model call is made

#### Scenario: Owner attestation makes the model routable

- **WHEN** a human confirms `appendOverlayEntry` with cost `0/0`, `reviewedBy`, and evidence for the custom model
- **THEN** the entry is written owner-only, one audit event is appended, and the candidate loses the spend reason on the next pass

#### Scenario: Base URL change invalidates the attestation

- **WHEN** the provider's `baseUrl` changes after an attestation
- **THEN** the model's candidate returns to `spend-unknown` until attested again

### Requirement: A reviewed overlay entry rescues a gateway route the gateway cannot evaluate

When a gateway route's members cannot be resolved (the listing is refused, e.g. HTTP 401 without a token), a reviewed overlay entry for that route in `allowedRunners` that declares tool calls SHALL list the route with `listingSource: overlay` and the entry's own cost, context and access. When the gateway returns members and judges them ineligible, its verdict SHALL stand. (DW-005; ADR-017)

#### Scenario: Gateway refuses the listing

- **WHEN** `gatewayBaseUrl` answers 401 and `omniroute/coding-free-fallback` has a reviewed overlay entry with `toolCall: true` and is in `allowedRunners`
- **THEN** the candidate is listed from the overlay with a finite cost, passes `eligible()`, and a planned task launches

#### Scenario: Gateway reports an ineligible member

- **WHEN** the gateway resolves the route to a paid or otherwise ineligible member
- **THEN** the candidate stays not listed even with the overlay entry

#### Scenario: Entry outside allowedRunners

- **WHEN** the overlay entry's key is not in `allowedRunners`
- **THEN** no candidate is created for it
