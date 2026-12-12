# IMPL-GIT-REMOTE-PUSH — disposable real `checkPush` evidence

**Task:** IMPL-GIT-REMOTE-PUSH (Agent Manager `ca93c4f9`) — *"Record a real
git push through DevWeft's checkPush path using a disposable local bare
remote and disposable project home"* (MATRIX, unverified git-remote row).
**Date:** 2026-12-13 · **Baseline:** `origin/docs/foundation` @ `c34555d`
**Scope:** research evidence only (exempt from OpenSpec per ADR-036). No
product behaviour changed; no commit/push of this repo by this worker.
Evidence is left untracked for the architect.

## Verdict

**PASS — 16/16 live checks.** A real `checkPush`-gated push through the
installed DevWeft binary (`/tmp/devweft-sea-reinstall-sadi/bin/devweft`,
`devweft 0.1.0`) moved a commit from a disposable work repo into a
disposable bare remote, and the bare ref equals the local commit. Three
deliberate failure cases — protected branch, missing remote path, and no
remote connected — each refused/fFailed exactly per the living spec, with
local commits intact and the refusal/failure recorded as a store event.
No GitHub credential, no owner remote, and no network remote was touched.

## Skills applied

- **graphify** — invoked before reading any remote source:
  `graphify query "git remote checkPush"` (BFS, 95 nodes; start nodes
  `checkPush()`, `git()`, `REMOTE`). Key nodes used:
  `checkPush()` (`packages/devweft/src/remote/remote.ts:305`),
  `push()` (`remote.ts:330`), `createRemoteService()` (`remote.ts:238`),
  `githubOp()` (`remote.ts:370`), `.remoteService()`
  (`packages/devweft/src/cli/serve.ts:3904`). Every graph finding was then
  verified against the cited source line before use (ADR-037). A follow-up
  `graphify query "serve livedata DEVWEFT_HOME port"` (227 nodes) located
  the `livedata.json` discovery path used to run the throwaway controller.

## The real product path (verified in source)

| Hop | File / line | What happens |
|---|---|---|
| Gate | `packages/devweft/src/remote/remote.ts:305` `checkPush` | Pure over the stored remote row: `no-remote` → `protected-branch` (`main`) → `force` → `push-ai` for `ai/integration` / `push-task` for `task/<id>-<slug>` → else `scope-missing` / `unknown-branch`. No git call. |
| Push | `remote.ts:330` `push` | Runs `checkPush` first; refusals record `remote.push-refused` with `attempts: 0`. Otherwise one fast-forward check (`ls-remote` + `merge-base --is-ancestor`) then exactly one `git push -- <url> <branch>:<branch>` (URL after `--`, never forced). Success records `remote.push`; a failed attempt records `remote.push-failed` with `attempts: 1` — no retry loop. |
| Service | `remote.ts:238` `createRemoteService` | Default git runner is `execFile` argv (no shell); events are redacted before append. |
| CLI | `packages/devweft/src/cli/remote.ts:218` `push` | `devweft remote push --project <id> --ref <branch> --repo <path>` → `POST /v1/projects/:id/push` via `LoopbackClient` (never opens the store). |
| Serve | `packages/devweft/src/cli/serve.ts` (`runServe`, `port: options.port ?? 0`) | Binds an **ephemeral** loopback port and writes `<data>/livedata.json`; the CLI discovers it per invocation. |

There is no standalone HTTP *"checkPush"* endpoint: the gate is exposed
only as the admission step of `push`. This evidence therefore proves the
gate through the real push path (refusals return `attempts: 0`; success
returns `attempts: 1`), which is the user-visible behaviour the spec
requires. Pure gate unit coverage already exists in
`packages/devweft/src/remote/remote.test.ts` (e.g. *"allowed task branch
push"*, *"push to the default branch refused as protected"*) — this run
adds the missing **installed-binary, real-process** proof.

## Live evidence — `run-remote-push.mjs`

Driver: [`run-remote-push.mjs`](run-remote-push.mjs) · Transcript:
[`transcript.txt`](transcript.txt) (`node docs/research/evidence/git-remote-push-2026-12-13/run-remote-push.mjs`, exit 0).
Binary: installed SEA `/tmp/devweft-sea-reinstall-sadi/bin/devweft`
(fallback `node packages/devweft/src/main.ts` when absent — not needed).
Throwaways: `/tmp/opencode/git-remote-push-<pid>/` (`home/` as
`DEVWEFT_HOME`, `work/` work repo, `remote.git` bare), removed on success.
The driver strips ambient `DEVWEFT_HOME`/`XDG_*` and sets a disposable
git identity (`GIT_CONFIG_NOSYSTEM=1`, `evidence@example.invalid`), so
the owner `~/.gitconfig` is neither read for identity nor written.

| Case | Action | Observed |
|---|---|---|
| S0 setup | bare `init`, work repo on `main`, commit `task/t1-work`, push `main` to bare by hand | local task `e3da6335…bb6`, main `ef9328cc…4938`; bare task ref absent before the DevWeft push |
| SERVE | `devweft serve` under throwaway home | `listening on http://127.0.0.1:38479` — ephemeral, not `:4173`/`:44851` |
| S1-connect | `remote connect --project p1 --url <bare> --auth gh --scopes push-task` | exit 0; prints `p1 url: …/remote.git`, `auth: gh`, `scopes: push-task` |
| S1-push | `--json remote push --project p1 --ref task/t1-work --repo <work>` | `{"ok":true,"ref":"task/t1-work","commit":"e3da6335…bb6","attempts":1}` |
| S1-bare | `git -C remote.git rev-parse refs/heads/task/t1-work` | `e3da6335…bb6` == local commit |
| S1-push2 | human `remote push …` again | `pushed: task/t1-work @ e3da6335…bb6` (idempotent) |
| F1-protected | `--json remote push … --ref main` (deliberate failure) | `{"ok":false,"reason":"protected-branch","attempts":0}`; bare `main` unchanged |
| F2-network | project `p2` → missing bare path, then push (deliberate failure) | `{"ok":false,"kind":"network","detail":"fatal: '…does-not-exist.git' does not appear to be a git repository…","attempts":1}`; local commit intact |
| F3-no-remote | push for never-connected project `p3` (deliberate failure) | `{"ok":false,"reason":"no-remote","attempts":0}` |
| EV-* | `devweft logs --events` | `remote.connected` ×2, `remote.push` (commit `e3da6335…`), `remote.push-refused {reason:"protected-branch"}`, `remote.push-failed {kind:"network"}`, `remote.push-refused {reason:"no-remote"}` |
| STATUS | `--json remote status --project p1` | `{"projectId":"p1","url":"…/remote.git","scopes":["push-task"],"auth":"gh","keychainRef":null,…}` |

## Safety boundary (honoured throughout)

- All state lived under `/tmp/opencode/git-remote-push-<pid>/` and was
  removed after the run (`ls /tmp/opencode/git-remote-push-*` → none).
- Remote URLs were absolute local paths only (bare + a deliberately
  missing path). No `https://github.com…`, no SSH, no credential helper,
  no `gh` call: `auth: gh` records the method *name* only (ADR-021/028).
- Preserved listeners verified before and after: website `:4173`
  (vite preview, pid 171391) and app `:44851`
  (`devweft serve`, pid 381933) — both still listening, same pids.
- Owner state untouched: `~/.config/devweft/api-token` (mtime
  2026-12-10), `~/.local/share/devweft/livedata.json` (mtime 2026-12-11),
  and `~/.gitconfig` (md5 `78bce3ea…`, mtime 2026-11-25) unchanged.
- This repo: only the evidence directory is untracked
  (`?? docs/research/evidence/git-remote-push-2026-12-13/`); an untracked
  `node_modules` symlink (to `~/Projects/DevWeft/node_modules`, per repo
  operating manual) was created for local runs and not committed. M10-06
  untouched.

## Reproduce

```bash
git fetch origin docs/foundation && git reset --hard origin/docs/foundation
node docs/research/evidence/git-remote-push-2026-12-13/run-remote-push.mjs
# expect: 16/16 checks PASS, exit 0, throwaways removed
```

## Limits

- Proves the *local-path* remote transport only. The same `push` code
  drives `https://`/`ssh://` URLs, but no network remote (and no GitHub
  credential) was exercised — by design for this task.
- `ai/integration` + `push-ai` follows the identical gate branch and is
  unit-covered in `remote.test.ts`; the live run used `task/t1-work` +
  `push-task` (the MATRIX row's "real checkPush" proof).
