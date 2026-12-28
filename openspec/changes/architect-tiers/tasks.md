# Tasks

Small tasks, one owner each. A box is ticked only with the proof named beside
it. This change was implemented in one session on the chat branch; the Windows
and macOS runs are open.

## 1. Research and evidence

- [x] 1.1 Read the magpie documentation (gateway, routing groups, fallback, intent routing) and note what belongs to a request gateway and what belongs to an orchestrator: `docs/research/architect-tiers-provider-stops.md`
- [x] 1.2 Collect the published limit messages of Claude Code, Codex CLI, Cursor, Grok and Antigravity, with links, dates and the exact strings: same file
- [x] 1.3 Record the limit that the user reported: a limit message can look like a question to the user; list the purchase and wait phrases: same file
- [x] 1.4 Record the decision not to proxy model traffic (magpie's layer) and to read the agent output instead: design D1/D5

## 2. Provider stop detection (`src/architect/profiles.ts`)

- [x] 2.1 `detectStopSignal(lines, {now, provider?})` with a narrow per-provider rule list; proof `architect/architect.test.ts` (6 tests)
- [x] 2.2 Normalise curly apostrophes before matching; proof the Codex test uses the curly form
- [x] 2.3 Mark `disguised` when the same line offers a purchase, upgrade or wait; proof Codex, Cursor and Antigravity cases
- [x] 2.4 `parseResetTime` for `resets 3:45pm`, `try again at 3:42 PM`, `Dec 7th, 2026 10:03 AM`, `Mon 12:00am`, `143h57m55s`, hours/minutes and days; proof reset-time test
- [x] 2.5 A line without a limit phrase is not a stop; proof ordinary-output test
- [x] 2.6 `providerMatchesFamily` / `familyForProvider` for account matching (anthropic↔claude, openai↔codex, google↔gemini/antigravity); proof pause test and serve wiring

## 3. Architecture tiers (`src/architect/tiers.ts`)

- [x] 3.1 `TaskWeight`, `ModelStep`, `WEIGHT_ORDER` types
- [x] 3.2 `classifyTaskWeight` with every signal and a reason list; proof three weight tests
- [x] 3.3 `TierDefinition` with a `light` / `standard` / `deep` ladder
- [x] 3.4 `defaultArchitecture`: Claude primary, Codex backup, OpenCode free worker, reviewer chain; proof default test
- [x] 3.5 `validateArchitecture` names every issue; invalid input is refused, not half-applied; proof default test and CLI refusal test path
- [x] 3.6 `coerceArchitecture`, `tierById`, `stepForWeight`
- [x] 3.7 `pickModelForStep` falls back along the ladder and returns `not-listed`; proof unlisted test

## 4. Failover planning (`src/architect/failover.ts`)

- [x] 4.1 `PauseState`, `TierStatus`, `ArchitecturePlan` types
- [x] 4.2 `planArchitecture` picks the primary, else the first available backup; proof failover test
- [x] 4.3 `handbackAt` equals the primary's pause end while a backup runs; proof failover test
- [x] 4.4 The primary returns by itself once the clock passes the reset; proof returned test
- [x] 4.5 One-line note names the active architect, the reason, the backup and the hand-back time; proof note assertions
- [x] 4.6 No available architect yields `activeArchitect: null` and an honest note; proof unlisted test

## 5. Runtime wiring

- [x] 5.1 `cli/serve.ts`: run the detector on the existing per-attempt `onOutput` hook
- [x] 5.2 Record one `provider-stop-detected` event per attempt with token, attempt, provider, kind, window, disguised, reset time and evidence
- [x] 5.3 Pause every matching account until the reported reset through `store.setLimitPause`; no reset means no pause
- [x] 5.4 A repeated line in the same attempt records nothing more (`stopSignalRecorded`)
- [x] 5.5 A worked example of the routing and failover: `docs/operations/ARCHITECT-TIERS.md`

## 6. CLI

- [x] 6.1 `cli/architect.ts` `status [--weight <w>] [--json]`: architecture source, plan, statuses, hand-back, note
- [x] 6.2 Read `architecture.json` from the config root; absent means the built-in starting point; invalid means issues plus exit failure
- [x] 6.3 Read-only pause query over `limit_pauses` joined to `accounts`
- [x] 6.4 `cli/index.ts`: dispatch, `COMMAND_USAGE`, global help line
- [x] 6.5 Proof: `cli/architect.test.ts` runs `architect status` through `runCli` (text, JSON, unknown weight, unknown argument, invalid config refusal)

## 7. Import conflict refusal (owner request; `src/store/portable.ts`)

- [x] 7.1 Compare each exported row with the target by primary key
- [x] 7.2 Skip identical rows and count them as `unchangedRows`
- [x] 7.3 Refuse a differing row with table, key and differing columns before any write; `ImportConflictError`
- [x] 7.4 `--replace-conflicts` allows the replacement and reports `replacedRows`
- [x] 7.5 A refused import removes the fresh target, so nothing half-written remains
- [x] 7.6 `cli/store.ts`: flag, clear refusal text, JSON `{error, conflicts}`; help updated
- [x] 7.7 Proof: `store/recovery.test.ts` "import refuses a row that would replace existing data, and reports it"
- [x] 7.8 Proof: the same conflict through the CLI, refused text and `--replace-conflicts`, in `cli/store-recovery.test.ts`

## 8. Real serve start restores a damaged store

- [x] 8.1 Boot the real `runServe` with `dispatch: null` in a temporary home
- [x] 8.2 Seed a project and task, take a verified pre-migration snapshot, then damage the store
- [x] 8.3 Assert serve starts, reports the snapshot and the kept damaged file, and publishes `livedata.json`
- [x] 8.4 Assert the restored store holds the snapshot task and the damaged bytes are kept beside it
- [x] 8.5 Proof: `cli/serve-recovery-start.test.ts` passes

## 9. Documents

- [x] 9.1 `docs/operations/ARCHITECT-TIERS.md`: tiers, weight table, failover, limit lines, import conflict rule, commands
- [x] 9.2 `docs/research/architect-tiers-provider-stops.md`: magpie findings, provider messages, links, limits
- [x] 9.3 `README.md`: capability row
- [x] 9.4 `PROJECT-STATUS.md` and `SESSION-HANDOVER.md`: what changed and what is unverified

## 10. Verification

- [x] 10.1 `npm run typecheck` exit 0 after the change
- [x] 10.2 `node --test` for `architect/architect.test.ts`, `store/recovery.test.ts`, `cli/store-recovery.test.ts`, `cli/serve-recovery-start.test.ts`, `cli/serve-dispatch.test.ts`
- [x] 10.3 `openspec validate architect-tiers --strict` valid; `--all --strict` 68/68
- [x] 10.4 Lint: `oxlint --deny-warnings packages/*/src scripts` 0 warnings, 0 errors on 826 files
- [x] 10.5 Windows run (2026-12-28, Windows 11): `architect.test.ts`, `store/recovery.test.ts`, `cli/store-recovery.test.ts`, `cli/serve-recovery-start.test.ts`, `cli/serve-dispatch.test.ts` 29 pass / 0 fail / 5 skip
- [ ] 10.5b macOS run (owner)
- [ ] 10.6 Owner confirms or edits the ladder model keys in `architecture.json`

## 11. Dispatch uses the plan (follow-up, 2026-12-20)

- [x] 11.1 Pure `chooseArchitectModel(config, signals, input)`: weight picks the step, the active architect (primary or backup) picks the tier, null when nothing is listed; proof `architect/architect.test.ts`
- [x] 11.2 Read `architecture.json` and the current pauses through one shared reader (`cli/architecture.ts`), used by `architect status` and by serve dispatch
- [x] 11.3 `serve` launch for `architect`/`reviewer` tasks uses the plan, records one `architect-launch` event (tier, model, weight, step, onBackup, handbackAt) and refuses an invalid file or an unlisted model (`architecture-config-invalid`, `no-architect-model`); proof `cli/serve-dispatch.test.ts` (backup launch, primary after the pause, no-model refusal)
- [x] 11.4 A launch stays on the lease-owner/coder-chain path for every other role
- [x] 11.5 Docs: `docs/operations/ARCHITECT-TIERS.md` "What the plan does to real work"; controller delta requirement and scenarios; README row

## 12. Plan surfaces in the TUI and Web (2026-12-20)

- [x] 12.1 Read-scope `GET /v1/architecture` over an injected seam: 501 unwired, 503 with `architecture-unavailable` when it throws, 401 without a token; proof `api/architecture-route.test.ts`
- [x] 12.2 `serve` builds the view from the same `architecture.json` reader, `allowedRunners` keys and recorded pauses; the plan is rebuilt per request, so a passed pause shows the primary again
- [x] 12.3 TUI: `tui/architecture.ts` formats the plan as bounded lines; palette action `architect` opens one read-only overlay, Esc closes it; proof `tui/architecture.test.ts` and the TUI suites
- [x] 12.4 Web: `architecture-view.ts` builds the plan facts and `architecture-panel.tsx` shows them under Settings beside store recovery; proof `web/test/architecture-view.test.ts`
- [x] 12.5 Honest absence: a failed or unwired read shows a message, never a guessed architect or time
- [x] 12.6 Docs: ARCHITECT-TIERS "Where to see the plan"; client-api, tui and web-ui deltas; README row

## Open follow-ups (not required for this change to work)

- Start a long-running architect process of its own (today the leased worker
  runs on the architect model; the controller remains the only launcher).
- A per-provider reset cache instead of writing `limit_pauses` for every
  detected stop (the write is already once per attempt).
