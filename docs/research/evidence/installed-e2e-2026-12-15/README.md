# R-K20: clean Ubuntu install + end-to-end run (new Web UI + TUI) — 2026-12-15

Evidence task `809b1be7` (no OpenSpec change; evidence only). Base commit
`72a88cb spec: archive webui-reaudit-fixes (R-N12)`. All work in a fresh
disposable prefix + scratch `DEVWEFT_HOME` under `/tmp/opencode/rk20-e2e/`
(scrubbed to `<scratch>` / `~` below). The owner's install in
`~/.local/opt/devweft-review` and its controller were never touched. Only
processes started by this run were stopped, by recorded PID. No product code
was edited; only this evidence folder was added.

## Environment and exact commands

```text
$ export PATH="$HOME/.nvm/versions/node/v26.15.0/bin:$PATH"   # Node 26 required for SEA
$ node --version        # v26.15.0
$ npm run sea           # sea: built devweft (156346240 bytes, unsigned) with Node v26.15.0
$ SCRATCH=/tmp/opencode/rk20-e2e
$ cp dist/devweft dist/SHA256SUMS $SCRATCH/bin/ && (cd $SCRATCH/bin && sha256sum -c SHA256SUMS)
devweft: OK   6b3bf033563a5c769c0b4df6ff66bc4e9f02e25f12b24ece7762e25b9b85f8ef
$ DEVWEFT_HOME=$SCRATCH/home $SCRATCH/bin/devweft version     # devweft 0.1.0
$ DEVWEFT_HOME=$SCRATCH/home $SCRATCH/bin/devweft doctor      # Tier 1, L0/L1/L2 available
```

Disposable git project (`$SCRATCH/repo`, branch `main`, one commit
`aebe1d8 initial demo`): `package.json` (`"test": "node --test"`), `math.js`
(`add`), `math.test.js`, `README.md`.

Setup (same route as the 2026-12-14 steering E2E; free route only):

```text
$ devweft config set allowedRunners '["omniroute/coding-free-fallback"]'
$ devweft config set sandboxToolchainPaths '["<nvm node v26 bin>","<nvm node v24 bin>"]'
$ devweft serve --port <free loopback port>        # "sandbox L1", "listening on http://127.0.0.1:<port>"
$ devweft overlay add omniroute/coding-free-fallback --access free-tier \
    --cost-input 0 --cost-output 0 --context 128000 --tools --evidence "..." --yes
$ devweft project add demo $SCRATCH/repo
$ devweft onboard --project demo skip
$ devweft roles set coder omniroute/coding-free-fallback --tools
```

Then `"trainsOnPrompts": false` was set for the scratch overlay entry in both
the scratch `reviewed-overlay.json` **and** the scratch store row
(`update overlay set trains_on_prompts=0 ...`, controller stopped) — see F2.
Tasks were planned with `devweft task plan --project demo --id tN ...`
(`t2 --depends-on t1`) and, for `t6`/`t7`, created through the Web UI form.

## Results

| Step | Result | Note |
|---|---|---|
| SEA build (Node 26) + `sha256sum -c` in fresh prefix | PASS | Binary alone; no `packages/web/dist` beside it |
| `version` / `doctor` (Tier 1, L0/L1/L2) from installed binary | PASS | Scratch-home paths only |
| Controller `serve` (L1 bubblewrap 0.11.1), `status` | PASS | Ephemeral loopback ports, own PIDs |
| `t1` real worker run on `omniroute/coding-free-fallback` | PASS*w | Attempts 1–2 `exited-without-report`, attempt 3 → `awaiting-review`; commit `406ac03 Add multiply`; `node --test` 2/2 (see F1) |
| `t2` (depends-on `t1`) | PASS | Blocked while `t1` awaiting-review (`queue-blocker` event), then ran; commit `767798a Add divide` |
| `t3` docs task | PASS | README API section, commit `7f5f535` |
| Review **pass** via Web UI (`Pass review t1`) | PASS | `t1` → `reviewed` |
| **Integrate locally** via Web UI (`Integrate locally t1`) | PASS* | Status → `integrated`. No git merge occurred (see F3) |
| Review **request changes** via Web UI (`t3` + note → `t3-r1`) | PASS | `t3` rejected, follow-up `t3-r1` created and ran |
| Create task via Web UI form (`t6`, blank template) | PASS | Screenshot `act4-newtask-form.png` |
| **Cancel** running task via Web UI (`Confirm cancel task` on `t6`) | PASS | `running -> cancelled (owner-cancel)`; worker stopped |
| **Retry** cancelled task via Web UI (`Retry task` on `t6`) | PASS | Follow-up `t6-r1` created (`task-command retry`) and ran |
| **Edit** task via Web UI (`t7` draft) | FAIL (raced) | Form opened, save clicked, but server refused: `edit refused: task t7 is running; only draft, ready or blocked tasks can be edited` (scheduler promoted it first). Title unchanged. See F6 |
| Accounts view (Providers ▸ Accounts tab; CLI `account list`) | PASS | `(no accounts)` — expected, no accounts registered in scratch home |
| Leadership view (Agents ▸ Workers; CLI `leader show`) | PASS* | Holder `omniroute/coding-free-fallback`, epoch advancing (lease-expired transfers). Visual defect F4 |
| Knowledge search (UI + CLI `knowledge search --project demo multiply/add/task`) | PASS (empty) | Search ran; `(no results)` / “No matches” for this tiny repo (F5) |
| TUI non-TTY (`devweft tui --project demo`, exit 0) | PASS | 120-line bounded event replay (`transcripts/clean-tui-plain.txt`) |
| TUI interactive (tmux/`script` PTY captures) | PASS* | Overview + Tasks views render live state (`transcripts/clean-tui-tmux-*.txt`). `R` retry key sent after `j`-navigation; selection-dependent, not separately confirmed — retry is verified in the Web UI instead |
| Restart persistence (kill own PID, re-serve same home) | PASS | All tasks/branches preserved; `t6-r1`, `t7` resumed as attempt 2 |

\* with the finding noted.

Final task states at capture: `t1 integrated`, `t2/t3-r1/t4/t5 awaiting-review`,
`t3 rejected`, `t6 cancelled`, `t6-r1` + `t7` running (attempt 2, re-leased
after the restart check).

## Failures / findings (with reproduction)

- **F1 — MCP server binary under `/tmp` is invisible inside the L1 sandbox.**
  Repro: install the SEA under `/tmp/.../bin/devweft`, plan a task. The
  generated `opencode.json` points the `devweft` MCP server at that path, but
  L1 does `--tmpfs /tmp` (`packages/devweft/src/sandbox/index.ts:1016`), so
  workers reported “the configured binary … does not exist”, exited 0 without
  `task_complete` (attempts 1–2 → `retryable (exited-without-report)`), and
  only attempt 3 completed by calling the attempt socket directly. Fix
  direction: install outside `/tmp`, or bind the MCP binary path into L1.
- **F2 — `trainsOnPrompts` file edit alone is shadowed by the stored overlay
  row.** After editing scratch `reviewed-overlay.json`, `roles preview` still
  showed `training-consent-missing` until the scratch DB row was also updated:
  `evidenceFor` prefers the stored row over the reviewed file
  (`packages/devweft/src/cli/candidates.ts:222`). The Dec-13 steering note
  (“edit file + restart”) no longer suffices on this base. Also, `overlay add`
  has no flag to state training use. Scratch-only workaround used here; the
  claim itself (free route does not train) was not independently verified.
- **F3 — “Integrate locally” changes status only; no git merge.** After
  `t1` → `integrated`, repo `main` and branch `task/t1-t1` in the *source*
  repo still point at `aebe1d8`; the work commit `406ac03` lives only in the
  task checkout/branch object store. `controller.integrate` is a bare
  transition (`packages/devweft/src/controller/controller.ts:760`). If the
  spec’s “integrate reviewed work into `ai/integration`” is meant literally,
  this is a gap; if local-integrate is intentionally just a marker, the UI
  label should say so.
- **F4 — Leadership-history table columns overlap at 1440px.**
  `screenshots/07-agents-1440-dark.png`: Holder / From→to / Time text collide.
- **F5 — Knowledge search returned no matches** for `multiply`, `add`, `task`
  (UI and CLI) in a repo whose code/README contain those words. Either the
  index excludes this content or indexing had not run; not otherwise verified.
- **F6 — Edit raced the scheduler.** A just-created draft was promoted to
  `running` before the UI save landed; the server refused the edit (correct
  guard, poor timing). Editing a `draft`/`ready`/`blocked` task was not
  re-verified with a held task.
- **F7 — `npm` broken inside L1 sandboxes** (workers: sandbox bind-mounts
  Node `bin/` symlinks, not `lib/node_modules/npm/`). Workers ran the exact
  `test` script (`node --test`) directly; results unaffected.

## Cleanup

Own controller stopped by recorded PID (`home/data/livedata.json` pid) at the
end; tmux session `rk20tui` quit; no `pkill` used; no leftover processes from
this run. Scratch data under `/tmp/opencode/rk20-e2e/` was left in place for
the architect but is not part of the repo. Screenshots were taken at
1440×900 dark via Playwright (existing `node_modules/playwright`), driven by
scripts kept in the scratch dir (not committed). No macOS/Windows behaviour is
claimed — Ubuntu/Linux Tier 1 only.
