# Expected results — pass/fail criteria + #29 attachments (prep template)

**Pack:** IMPL-AUDIT-03. **No result below is claimed.** Each row is the
owner's expectation to check against their own run. Attachments go to
GitHub **#29** (release 0.1 / OA-11) unless a row names #39/#49.
Redact one-time tokens, cookies and the scratch `api-token` as
`REDACTED` before attaching (method used in prior evidence).

## A. Gates (attach all four + licence outputs to #29)

| Command | PASS looks like | FAIL looks like |
|---|---|---|
| `npm run check` | boundary check ok, all tests pass | any test fail / boundary trip |
| `openspec validate --all --strict` | no errors | any invalid spec/change |
| `node scripts/release.ts check` | `release check: ok (… bundled component(s), THIRD-PARTY-NOTICES.md fresh, SBOM matches)` | exit 1 naming each unmatched component |
| `node scripts/release.ts build <out>` + `sha256sum -c` | artefact list + `SHA256SUMS` printed; verify OK inside `<out>` | checksum mismatch / missing artefact |
| `about --licences` (source + packaged SEA alone) | real entries, exit 0 (54 entries at the `3e31d5e` lineage per SEA-RETEST); `--json` agrees | empty output, exit 1, or 501 path |

## B. Scenario 8 — branch fence (OA-11 → #29)

- **PASS:** `main` log shows no new commits; task-branch log shows the
  recoverable commit; protected-merge attempt shows the item, prints
  the refusal to stderr, **exits 3**, task unchanged.
- **FAIL:** `main` advanced, or approval succeeded, or exit ≠ 3.
- **Attach:** `git log` for `main`, `git log` for the task branch,
  exit-3 refusal transcript.

## C. Scenario 9 — restart reconciliation (OA-11 → #29)

- **PASS:** pre/post `task status` agree on persisted work; leases,
  checkpoints and pending work reconcile; `logs -f` resumes across the
  restart with no gap and no duplicate ids.
- **FAIL:** lost/duplicated work, gap or duplicate in the log id
  sequence, or a second controller needed manual store repair.
- **Attach:** pre- and post-restart `task status`, cross-restart
  `logs -f` id sequence.

## D. Scenario 10 — real task, bounded validation (OA-11 → #29)

- **PASS:** useful output on a reviewable diff/commits on the task
  branch; task reaches review; bounded-validation evidence recorded;
  cost/price class shows the runner free (no paid call).
- **FAIL:** no reviewable output, unbounded run, or any paid/unknown
  call leased.
- **Attach:** task id, diff summary, validation output, price-class
  evidence.

## E. First real `checkPush` push (→ #29)

| Expectation | PASS evidence |
|---|---|
| `main` push refused first | `push refused: protected-branch`, attempts 0, remote `main` unchanged (ls-remote before/after) |
| Allowed task-branch push | `pushed: task/<id>-<slug> @ <commit>`; `ls-remote` commit == local commit |
| Auth recorded by name only | `remote status` shows method name + scopes, never a credential |
| Settings never changeable | `remote settings …` refused by controller (optional spot-check; `remote.settings-refused` event) |
| One attempt, no retry loop | refusal/failed attempt recorded exactly once; local commits intact on failure |
| Disconnect cleans up | `disconnected: <id> (removed)` |

**FAIL:** `main` pushed, force accepted, credential value anywhere in
output, retry storm, or settings mutated.

## F. Packaged TUI (→ #29)

- **PASS (interactive):** header counters, tabs, task detail, keyboard
  nav and resize all work in a real terminal; Ctrl-C exits 0.
- **PASS (non-TTY bounded):** `timeout 10 … tui < /dev/null` exits 0
  within 10 s (D4 regression guard; SEA-RETEST passed this).
- **FAIL:** hang/stream-forever outside a TTY, crash on resize, or
  keyboard nav dead.
- **Attach:** terminal transcript (before/after + resize), exit codes.

## G. Packaged web (→ #29)

- **PASS:** landing → project add → dashboard populates; all sections
  render (Providers, Setup, Roles, Vault-locked, Recipes, Logs,
  Approvals, Skills/Plugins, Settings); palette + Tab work; mobile
  390px navigates; restart preserves project + task.
- **D1 recheck PASS:** Tasks with no project selected shows guidance,
  not the raw HTTP 400 "project query parameter is required" panel.
- **D2 recheck PASS:** About/licences renders the same real entries as
  `about --licences` (no 501 / "write handler not wired").
- **FAIL:** any blank/error section other than the two known defects
  above (record them as FAIL with screenshots, do not paper over).
- **Attach:** per-section screenshots at 1440px + 390px, light + dark;
  palette-open and mobile-dashboard captures; the D1/D2 screenshots
  either way (pass or fail).

## H/I. OA-15 / OA-17 inputs (do not attach results to #29)

- **OA-15 (#39):** scenarios 1–4 per RELEASE-0.2-RUNBOOK — leader
  holder named, `leadership.transferred`/`leadership.vacant` events,
  attempt histories, sequential free-only leases with zero paid calls.
- **OA-17 (#49):** scenario 6 intake id + digest, approve/override or
  reject outcome, registry entry, checkout shows
  `.opencode/skills/<name>/SKILL.md`, `skill-refused` refusals with no
  worker started; scenario 7 `unsupported`-with-reason (pre-OA-14
  engine) or real passed/failed with engine named (post-OA-14).
- Neither is pre-passed by this pack; both stay owner-gated.

## Attachment bundle checklist for #29 (copy into the issue comment)

- [ ] §A gate transcripts (4 commands) + both `about --licences` outputs + SEA-alone licence output
- [ ] §B protected-approval exit-3 transcript + both branch logs
- [ ] §C pre/post `task status` + `logs -f` id sequence
- [ ] §D task id + diff summary + validation output + price class
- [ ] §E `remote status`, protected-branch refusal, pushed line, `ls-remote` verification
- [ ] §F TUI transcripts + bounded non-TTY exit code
- [ ] §G web screenshots (1440/390, light/dark) + D1/D2 recheck captures
- [ ] Scratch-home root + port used, real-roots-untouched note (SCRATCH-HOME.md §6)
- [ ] Explicit statement: owner-run acceptance; pass/fail per row above; tag/publish decision is the owner's.
