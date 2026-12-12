# Owner acceptance checklist — packaged evidence pack (prep only)

**Pack:** IMPL-AUDIT-03. **Status: PREP TEMPLATE — no step below has been
run by the owner yet; nothing here marks acceptance passed.**
**Base:** `origin/docs/foundation` @ `3e31d5e`.
**Sources:** [RELEASE-0.1-RUNBOOK](../../../../operations/RELEASE-0.1-RUNBOOK.md)
(OA-11, scenarios 8–10, #29) · [RELEASE-0.2-RUNBOOK](../../../../operations/RELEASE-0.2-RUNBOOK.md)
(OA-15, scenarios 1–4, #39) · [RELEASE-0.3-RUNBOOK](../../../../operations/RELEASE-0.3-RUNBOOK.md)
(OA-17, scenarios 6–7, #49) · [OWNER-ACTIONS](../../../../operations/OWNER-ACTIONS.md)
OA-11/15/17 · agent prechecks: [sea-notices-retest](../sea-notices-retest-2026-12-13/REPORT.md),
[app-e2e](../app-e2e-2026-12-13/REPORT.md),
[ubuntu-packaged-install](../ubuntu-packaged-install-2026-12-12/EVIDENCE.md).
Scratch paths: [SCRATCH-HOME.md](SCRATCH-HOME.md). Pass/fail and
attachments: [EXPECTED.md](EXPECTED.md).

**Hard boundaries (do not cross in this pack):** owner executes; no
agent tags, publishes, signs or merges `main`; do not force-release
OA-20; do not deliberately exhaust subscriptions; never write the real
`~/.local/share/devweft` / `~/.config/devweft` roots.

## 0. Which steps need the owner vs agents (already done)

| Step | Owner-only? | Agent-runnable precheck already done? |
|---|---|---|
| Gate commands + licence view (§A) | No — any operator | Partially: CI `check`/`sea` jobs green on `docs/foundation`; audit spot-runs recorded. Owner re-runs at tag time. |
| Scenario 8 — branch fence (§B, OA-11) | **Yes** — owner runs + judges | No packaged owner run yet |
| Scenario 9 — restart reconciliation (§C, OA-11) | **Yes** | Fixtures only (`cli.test.ts` logs -f restart test) |
| Scenario 10 — real task, bounded validation (§D, OA-11) | **Yes** — owner's runner/accounts/quota | No; APP-E2E deliberately launched no model task |
| First real `checkPush` push (§E) | **Yes** — owner's GitHub credentials/remote | No real push recorded (tests use local bare repos + stubs) |
| Packaged TUI interaction (§F) | **Yes** (hands-on) | Agent PTY pass done (APP-E2E #26 PASS, D4 non-TTY fixed in SEA-RETEST) |
| Packaged web interaction (§G) | **Yes** (hands-on) | Agent Playwright pass done (APP-E2E; APP-E2E D1/D2/D4 fixed and integrated on foundation) |
| OA-15 scenarios 1–4 (§H) | **Yes** — real accounts, quota simulation | No; code integrated, #39 closed for code only |
| OA-17 scenarios 6–7 (§I) | **Yes** — owner review/approval; scenario 7 needs OA-14 engine | No; Playwright approved under OA-14 (optional dep) |
| Tag + publish (0.1/0.2/0.3) | **Yes, owner only** | Agents never do this |

Agent prechecks in detail (evidence, not acceptance):

- **SEA-RETEST (PASS, 2026-12-13)** — bare SEA binary alone under
  `/tmp` exposes 54 real licence entries: `about --licences` exit 0,
  `--json` 54 objects, `GET /v1/about/licences` HTTP 200 with 54
  entries; non-TTY `tui` bounded exit 0. This closes the APP-E2E D2
  path on the retest build, but the owner re-verifies on the tagged
  build (§A, §G).
- **APP-E2E (2026-12-13)** — installed SEA as a new user: 28 PASS /
  2 FAIL / 1 SKIP of 32 checks (Playwright headless, real PTY, no
  mocks). Known open defects the owner must re-check in §G: **D1**
  Tasks view raw 400 with no project selected; **D2** About/licences
  501 in the earlier SEA build (recheck against SEA-RETEST fix);
  D3/D4 minor CLI/TUI papercuts. Free-model execution was **SKIPPED**
  (no quota spent) — that is exactly scenario 10's owner job.
- **Ubuntu packaged install (2026-12-12)** — isolated install +
  `sha256sum -c`, version/help/doctor, serve + client commands,
  bootstrap 303/cookie, restart persistence, real roots untouched.
  The bare-`--version`/`help` bug found there is fixed and archived.

## A. Gate commands + licence view (attach to #29)

Run from the repository root (owner machine, `docs/foundation` checkout
at the tag candidate):

```bash
npm run check
openspec validate --all --strict
node scripts/release.ts check
node scripts/release.ts build <out>   # <out> = e.g. /tmp/devweft-oa11-$USER/artefacts
( cd <out> && sha256sum -c SHA256SUMS )
node packages/devweft/src/main.ts about --licences
node packages/devweft/src/main.ts about --licences --json
```

Also run the same licence view from the **packaged SEA binary alone**
(copy only the binary into an empty `/tmp` dir — no `dist/` beside it):

```bash
$OA11_BIN/devweft about --licences            # expect real entries, exit 0 (54 at 3e31d5e lineage)
$OA11_BIN/devweft about --licences --json     # expect matching JSON array, exit 0
```

## B. Prerequisite: eligible runner (scenarios 8 & 10) — owner-written overlay

`allowedRunners` alone never makes a model eligible. The owner writes
the reviewed overlay; DevWeft never writes it. Full steps + frame in
RELEASE-0.1-RUNBOOK "Prerequisite for scenarios 8 and 10":

```bash
export DEVWEFT_HOME=/tmp/devweft-oa11-$USER/home
devweft config set allowedRunners '["local/fake-runner"]'   # adjust provider/model to your runner
devweft config get allowedRunners                            # verify
# write $DEVWEFT_HOME/config/reviewed-overlay.json (schema urn:devweft:schema:reviewed-overlay:v1,
# explicit zero cost, access local|free, toolCall true, trainsOnPrompts false, reviewedBy/At, evidence)
chmod 600 "$DEVWEFT_HOME/config/reviewed-overlay.json"      # refused wholesale otherwise
devweft doctor                                              # expect "reviewed-overlay: ok" + entry; refusal = exit 1
devweft serve                                               # restart: overlay is read once at startup
```

For scenario 10 with a gateway alias (e.g. an OmniRoute combo), every
upstream member must be verified free (priced-candidate resolution);
before that, use only a runner whose cost you verified yourself.

## C. Scenario 8 — main/target branch unchanged until human approval (OA-11)

Setup: controller running with the scratch `DEVWEFT_HOME` (§B), scratch
repo at `/tmp/devweft-oa11-$USER/repo` (`git init -b main`, one commit).

```bash
devweft project add <id> /tmp/devweft-oa11-$USER/repo        # prints onboarding choices; pick or skip
devweft task plan …                                          # plan in the scratch repo
# let the worker produce a commit on its task branch, then verify the fence:
git -C /tmp/devweft-oa11-$USER/repo log --oneline main       # expect: no new commits
git -C /tmp/devweft-oa11-$USER/repo log --oneline <task-branch>  # expect: recoverable commit present
devweft approve <gate-id>        # or: devweft task approve-merge <id>
# expect: item shown, refusal on stderr, exit 3, task unchanged
```

Evidence: both `git log` outputs + the exit-3 refusal transcript (§EXPECTED).

## D. Scenario 9 — restart reconciliation (OA-11)

```bash
# 1. With the controller running, plan a task to a leased/running state; record:
devweft task status <id>                                     # pre-restart snapshot
# 2. Restart the controller with the SAME scratch home (stop by livedata pid only):
devweft serve                                                # same DEVWEFT_HOME
# 3. Confirm reconciliation — leases/checkpoints/pending work resume, no dup writes:
devweft task status <id>                                     # post-restart snapshot
devweft logs -f                                              # id sequence across restart: no gap, no duplicate
```

Evidence: pre/post `task status` + cross-restart `logs -f` id sequence.

## E. Scenario 10 — real development task with bounded validation (OA-11)

```bash
# free-only runner from §B (never deliberately exhaust subscriptions):
devweft config set spendPolicy free-only                     # default; confirm with: devweft config get spendPolicy
devweft task plan …                                          # a REAL development task in the scratch repo,
                                                             # bounded validation (targeted tests, capped runtime)
devweft task status <id>                                     # expect: reviewable diff/commits on task branch,
                                                             # task reaches review, bounded-validation evidence recorded
```

Evidence: task id, diff summary, validation output, cost/price class
showing no paid call.

## F. First real `checkPush` push — git-remote (DW-014)

No real GitHub push through DevWeft's `checkPush` path has been
recorded yet (tests use local bare repos + stubbed runners by design).
`checkPush` is pure over the stored remote record (no git call); the
gate runs before every push: never `main`/target, only
`task/<id>-<slug>` with `push-task` or `ai/integration` with `push-ai`,
never forced. Auth is recorded by method **name** only
(`gh|credential-helper|ssh-agent|keychain-token`); git's own helper /
SSH agent does credential work. Repository settings are never changed
(`remote settings` is always refused). OA-4 (optional ruleset/token)
stays open and is not required for this step.

**Preflight dry gate — refuse-first (no push):**

```bash
export DEVWEFT_HOME=/tmp/devweft-oa11-$USER/home
devweft remote connect --project <id> --url <owner-remote-url> --auth gh --scopes push-task
devweft remote status --project <id>                          # expect: url, auth method name, scopes only
devweft remote push --project <id> --ref main --repo /tmp/devweft-oa11-$USER/repo
# expect: "push refused: protected-branch", attempts 0, NOTHING pushed
devweft remote push --project <id> --ref task/<id>-<slug> --repo /tmp/devweft-oa11-$USER/repo
# expect: backend git push runs once (this IS the real push — double-check ref/scope first)
```

**Verify the real push actually landed where the gate said it would:**

```bash
git -C /tmp/devweft-oa11-$USER/repo ls-remote <owner-remote-url> task/<id>-<slug>
# expect: commit == local task-branch commit; main on the remote unchanged
```

Record exactly one attempt per outcome: a refusal records
`remote.push-refused` (attempts 0); a failure (auth/network) records
one failed attempt with local commits intact — no retry loop. Then
`devweft remote disconnect --project <id>` when done with the trial
remote. Do not paste credentials or tokens into any transcript.

## G. Packaged TUI + web interaction pass (installed SEA, hands-on)

Build/install the candidate SEA into an isolated dir (procedure in the
Ubuntu packaged-install evidence §1 / APP-E2E "Reproduce"; Node 26
required for `--build-sea`), then:

**TUI (real terminal, packaged binary):**

```bash
DEVWEFT_HOME=/tmp/devweft-oa11-$USER/home $OA11_BIN/devweft tui --project <id>
# exercise: header counters, tabs, task list/detail, keyboard nav (↓/Enter), resize,
# Ctrl-C exits 0. Also bounded non-TTY check (D4 regression):
timeout 10 env DEVWEFT_HOME=/tmp/devweft-oa11-$USER/home $OA11_BIN/devweft tui < /dev/null; echo "exit:$?"
# expect: exit 0 within 10s (plain lines, terminates) — never streams forever
```

**Web (packaged binary, fresh bootstrap URL):**

```bash
DEVWEFT_HOME=/tmp/devweft-oa11-$USER/home $OA11_BIN/devweft serve --port <free-loopback-port>
$OA11_BIN/devweft ui        # fresh one-time URL → 303 → / , HttpOnly dw_session cookie; reuse → 401
```

Hands-on pass (attach screenshots at 1440px and 390px, light + dark):

1. Landing/onboarding state ("No projects yet", Connected) — screenshot.
2. Add the scratch project; dashboard counters populate — screenshot.
3. **Tasks with no project selected (D1 recheck):** expect guidance,
   *not* a raw "Request failed / project query parameter is required"
   400 panel. Screenshot either way.
4. **About/licences (D2 recheck):** expect real licence entries render
   (no 501, no "write handler not wired"); cross-check the count
   against `about --licences` (§A). Screenshot.
5. Sections render: Providers, Setup (Detect), Roles, Vault (locked),
   Recipes, Logs, Approvals, Skills/Plugins, Settings — screenshot each
   (or a contact sheet + one full-size per section).
6. Palette Ctrl/⌘K opens, lists sections; keyboard Tab reaches controls.
7. Mobile 390px: bottom bar + More sheet navigate; dashboard (not
   About) is the mobile capture this time — screenshot.
8. Restart persistence: stop own child (livedata pid), restart same
   home, project + task still present — transcript.

## H. OA-15 — release 0.2 scenarios 1–4 (inputs, not this pack's scope to pass)

Owner runs per [RELEASE-0.2-RUNBOOK](../../../../operations/RELEASE-0.2-RUNBOOK.md)
after its common setup (eligible architect + ≥2 eligible worker
runners; account sign-in recorded by the owner; `leader set|auto|show`).
Scenario map: 1 architect plans / two workers commit · 2 quota-exhaustion
leadership transfer (simulated via `account pause`, no real quota spent) ·
3 interrupted worker resumes · 4 free-only single-model sequential, no
paid calls. Attach per-runbook evidence to #39. This pack only fixes the
scratch-home discipline (§SCRATCH-HOME) so OA-15 runs reuse the same
isolation; it does not pre-run or pre-pass any OA-15 scenario.

## I. OA-17 — release 0.3 scenarios 6–7 (inputs)

Owner runs per [RELEASE-0.3-RUNBOOK](../../../../operations/RELEASE-0.3-RUNBOOK.md):
scenario 6 skill intake → quarantine → approve/override or reject →
registry pin → dispatch activation; unsafe/revoked paths refused with
`skill-refused` and no worker started. Scenario 7 browser checks:
until the OA-14 Playwright engine is installed/registered, the honest
expectation is `unsupported` **with a reason**, recorded as evidence
for the calling task/attempt (never reported passed); after OA-14,
real passed/failed/unsupported results with the engine named. Attach
to #49; tag only after owner acceptance. Same scratch-home discipline.

## J. Publish (owner only, after §§A–G pass)

Owner tags and publishes the artefacts from `release build <out>`.
No agent tags, publishes, signs or merges `main`. OA-20 (REVIEW
M10-06 claim held by the errored primary) is **not** joyridden by this
pack — do not force-release it.
