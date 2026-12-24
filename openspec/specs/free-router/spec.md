# free-router Specification

## Purpose
DevWeft's own free-model router (ADR-045): a loopback OpenAI-compatible service that routes chat and worker requests across free sources only — built-in keyless and keyed providers, upstream gateways and local model servers — with per-source consent, vault-held keys, health and quota tracking, automatic or user ordering, and failover. It never routes to a paid model and never sends prompts from a project without training consent to a source that may train.

## Requirements

### Requirement: Loopback OpenAI-compatible router endpoint

The system SHALL serve `GET /v1/models` and `POST /v1/chat/completions` on 127.0.0.1 at config `routerPort`, admitting only the router token. It SHALL relay streaming and tool calls and add `x-devweft-route: <source>/<model>`. A busy port SHALL leave the router off with a readable error. (DW-005, DW-011; ADR-018, ADR-045)

#### Scenario: Streaming answer through the first healthy source

- **WHEN** a client posts a streaming request with the router token and the first ordered source answers
- **THEN** the client receives that source's SSE chunks unchanged, ending with `data: [DONE]`, and the header names that source and model

#### Scenario: Wrong token

- **WHEN** a request carries the controller API token or no token
- **THEN** the router answers 401 with an OpenAI-shaped error and makes no upstream call

#### Scenario: Port in use

- **WHEN** `routerPort` is already bound by another process at start
- **THEN** the router stays off, `devweft router status` reports the port conflict, and the controller keeps running

### Requirement: Failover only before the first answer byte

The system SHALL try ordered candidates until one answers. A non-`ok` outcome before the first answer byte SHALL move to the next candidate, except `bad-request`. After the first byte the stream SHALL be relayed to its end and never retried. When all fail it SHALL answer 503 naming each tried candidate and outcome. (DW-011, DW-024; ADR-045)

#### Scenario: Rate-limited source is skipped

- **WHEN** the first candidate answers 429 with `retry-after: 30` and the second answers 200
- **THEN** the client gets the second candidate's answer and the first is cooling down for 30 seconds

#### Scenario: Error after streaming started

- **WHEN** a candidate sends two chunks and then drops the connection
- **THEN** the client receives the two chunks and an error ending, and no other candidate is called

#### Scenario: Every candidate fails

- **WHEN** all candidates answer 429, 401 or a network error
- **THEN** the client gets 503 listing each candidate with its outcome and no secret values

#### Scenario: Bad request is not retried

- **WHEN** the first candidate answers 400 for an invalid message shape
- **THEN** the router returns that error and calls no other candidate

### Requirement: Health, cooldown and usage

The system SHALL keep health per source and model and SHALL honour `retry-after` and rate-limit reset headers when cooling down. Quota exhaustion SHALL cool down until reset or the next UTC day. Auth and region failures SHALL lock the source until it is reconnected. Daily request and token usage SHALL persist in the store. (DW-024; ADR-017, ADR-045)

#### Scenario: Cooldown ends

- **WHEN** a source cooled for 30 seconds and 31 seconds pass on the injected clock
- **THEN** the source is a candidate again

#### Scenario: Auth failure locks

- **WHEN** a source answers 401 for its stored key
- **THEN** the source is locked with reason `auth`, skipped until the key is replaced, and shown as "Reconnect" in status

#### Scenario: Daily limit reached

- **WHEN** a source with `rpd: 50` has 50 requests recorded today
- **THEN** it is not a candidate until the next UTC day, and usage survives a controller restart

### Requirement: Source catalogue and connection

The system SHALL ship a reviewed source catalogue: base URL, auth kind, sign-up and key pages, free limits with verification date, data use, and restrictions. Keys SHALL be stored in the vault by a human principal. Only Kilo and local servers SHALL be enabled by default. (DW-005, DW-006, DW-021; ADR-021, ADR-045)

#### Scenario: Paste a key

- **WHEN** a person saves a Groq key from the router page
- **THEN** the key lands in the vault, the source links to it by key id, and the key value is never returned by any route

#### Scenario: A key saved for another provider is refused

- **WHEN** a person links the OpenRouter key to Groq, or pastes an API token into Cloudflare's account id
- **THEN** the change is refused with a plain reason, nothing is stored, and the connect dialog offers only keys saved for that provider plus a field to paste a new one into the vault

#### Scenario: Agent principal cannot connect

- **WHEN** an agent-scoped token tries to attach a key to a router source
- **THEN** the request is refused with the human-principal error and nothing changes

#### Scenario: Test a source

- **WHEN** a person tests a connected source
- **THEN** the system lists its free models and reports ok, latency and model count, or the classified failure

### Requirement: Consent before restricted sources

A source whose data use is `may-train` or `logged`, or that is restricted (`adult-only`, `no-eea-uk-ch`, `non-commercial`, `evaluation-only`), SHALL NOT be a candidate until the person accepts the stated terms. The acceptance SHALL be stored with the terms text it covered. (DW-023; ADR-021, ADR-045)

#### Scenario: Kilo needs consent

- **WHEN** a fresh install routes a request before the person accepted Kilo's terms
- **THEN** Kilo is skipped with reason `consent-required`, and the router page shows the terms and an Accept button

#### Scenario: Terms change invalidates consent

- **WHEN** a source's catalogue terms text changes in a new release
- **THEN** the old acceptance no longer counts and the person is asked again

### Requirement: Free only, one account per provider, no impersonation

The router SHALL route only models the catalogue marks free; unknown price is paid. It SHALL use at most one account per provider, never rotating keys to pass limits. It SHALL identify itself as DevWeft and never present another client's identity, prompts or tools. OpenCode Zen SHALL NOT be a source. (DW-006, DW-023; ADR-021, ADR-045)

#### Scenario: Paid model excluded

- **WHEN** an OpenRouter model list contains a model with non-zero price and no `:free` suffix
- **THEN** that model is never a candidate

#### Scenario: Honest headers

- **WHEN** the router calls any upstream
- **THEN** the request carries `User-Agent: DevWeft/<version>` and no header naming another client

### Requirement: Manual or automatic ordering with explanation

The person SHALL be able to set a source order, which wins. Without one, the router SHALL order by a deterministic score of availability, quota headroom, accuracy, popularity, fit and speed, with unknown parts neutral and ties in catalogue order. Every order SHALL be explainable per candidate. (DW-008, DW-024; ADR-045)

#### Scenario: Manual order wins

- **WHEN** the person orders Groq above OpenRouter
- **THEN** healthy Groq candidates are tried before any OpenRouter candidate regardless of score

#### Scenario: Reorder by dragging or by keyboard

- **WHEN** the person drags a source row in "My order" on the web page, or focuses its handle and uses the arrow keys
- **THEN** the new order is saved once on drop, and the Move up/Move down buttons still work for anyone who cannot drag (OA-50)

#### Scenario: Automatic order prefers the healthier source

- **WHEN** two sources tie on accuracy and popularity and one failed 8 of its last 10 requests
- **THEN** the other source is ordered first, and `explain` shows the availability parts

#### Scenario: Tool calls required

- **WHEN** a request carries `tools` and only some candidates are known to support tool calls
- **THEN** only those candidates are tried

### Requirement: Bundled signals, opt-in refresh, no telemetry

Accuracy and popularity SHALL come from a bundled dated snapshot with its sources and licences recorded. Refreshing it SHALL be opt-in via `routerSignalsRefresh`. The router SHALL send nothing about the person's usage to anyone but the chosen upstream. (DW-023; ADR-035, ADR-028)

#### Scenario: Refresh off by default

- **WHEN** a fresh install starts
- **THEN** no request goes to OpenRouter rankings or the LMArena dataset, and the snapshot date is shown on the router page

### Requirement: Workers use the router only when allowed

OpenCode workers SHALL reach the router through the `devweft/auto` and `devweft/coding` routes only when those keys are in `allowedRunners`; a fresh install SHALL NOT allow them silently. Setup's Free models step SHALL offer one action that adds both keys without removing existing entries, and the no-runner hints in `doctor`, `start` and the task blocker SHALL name this option first. (DW-023; ADR-045; R-V05)

#### Scenario: Fresh install offers the router to workers

- **WHEN** a fresh install has an empty `allowedRunners` and the person opens Setup's Free models step
- **THEN** the step shows "Let workers use the free router"; choosing it stores `devweft/auto` and `devweft/coding`, and a ready task then starts on the router

#### Scenario: A worker without training consent stays on no-training sources

- **WHEN** a project has not allowed training and its OpenCode worker runs on `devweft/auto` while Kilo (may train) and Ollama (no training) are both ready
- **THEN** the worker is eligible, its requests carry `x-devweft-data: no-training`, the router never calls Kilo for it, and when no no-training source is left it answers 503 saying so

#### Scenario: A project allows training once, and its workers may then use Kilo

- **WHEN** the owner adds a project with `--allow-training` (or later runs `devweft project training <id> allow`, or ticks the web checkbox)
- **THEN** the consent is stored with the project and audited, `devweft/*` workers for that project send no no-training header and may be routed to Kilo, and an agent token cannot change it
