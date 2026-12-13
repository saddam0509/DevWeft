# Design: host-git-hardening (R-M03, #114)

## Context and evidence

Two host-side call sites run `git` with the task checkout as its working tree, outside the sandbox:

| Site | Invocation today | Agent-writable? |
|---|---|---|
| `checkout/index.ts:179` resume | `git -C <checkout> rev-parse --abbrev-ref HEAD` | yes — the worker's clone |
| `vault/leak-guard.ts:97` `scanBranchDiff` | `git -C <checkout> diff --no-color <base>...HEAD` | yes — the worker's clone |

Empirical probes (git 2.53.0, throwaway repo under `/tmp/opencode/`; no test fixtures touched):

- `core.fsmonitor=<script>` in the checkout's `.git/config` **fires on plain `git status`** (marker created). Suppressed by `-c core.fsmonitor=false`.
- `core.hooksPath=<dir>` with a `reference-transaction` hook **fires on `git update-ref`**; suppressed by `-c core.hooksPath=/dev/null`.
- `diff.external=<script>` **fires on `git diff`**; `--no-ext-diff` suppresses it and still produces a normal internal diff. `-c diff.external=` (empty) does **not** neutralize it — git tries to exec the empty string and the diff fails (`fatal: external diff died`). The task brief's prepend list included `-c diff.external=`; probe evidence overrides that entry with the `--no-ext-diff` flag (recorded here as the required adjust/justify).
- `-c` options prepended before `-C` and the subcommand are honoured (`git -c core.fsmonitor=false -C <dir> rev-parse …`).

Git also reads `~/.gitconfig` and system config, and honours `GIT_*` env knobs. An agent cannot write the host user's `~/.gitconfig` (home is hidden at L1; at L0 the env is cleared), but the host process's own environment and config are still a needless execution surface for an untrusted checkout: `core.sshCommand`/`protocol.ext.allow` from the checkout's local config drive fetch/push-time command execution, and a pager config would pull in a program for interactive output (our runs are piped, so pager risk is latent, not live).

## Decision: one shared hardened helper in `checkout/`

`packages/devweft/src/checkout/index.ts` gains exported pure helpers (no new dependency, Node built-ins only):

- `hardenedGitArgs(args, { diff })` → `['-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=<nullDevice>', '-c', 'core.sshCommand=false', '-c', 'core.pager=cat', …(diff ? ['--no-ext-diff', '--no-textconv'] : []), ...args]`. Null device: `/dev/null` on POSIX, `NUL` on Windows (`process.platform === 'win32'`), per ADR-023.
- `hardenedGitEnv(baseEnv)` → base env plus `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=<nullDevice>`, `GIT_TERMINAL_PROMPT=0`, `GIT_OPTIONAL_LOCKS=0`.
- `validateCheckoutGitDir(checkoutPath, repositoryPath)` → throws a clear error unless the checkout's `.git` is (a) a real directory (via `lstat`, never following a symlink) that is a git dir DevWeft created for this task (contains `HEAD`, `objects/info/alternates` pointing at the repository's object store), or (b) a regular `gitdir:` pointer file whose target resolves inside `<repositoryPath>/.git/worktrees/` (or `<repositoryPath>/worktrees/` for a bare repo) — the area `git worktree add` records. Any symlink at `.git`, any other shape, or a pointer escaping that area fails closed.

Why `-c` prepends rather than env-only: `-c` values outrank local config for every key git consults, including keys the agent set in the checkout's own `.git/config`. `GIT_CONFIG_GLOBAL`/`GIT_CONFIG_NOSYSTEM` remove the host user's global/system config from the picture for these invocations; the local config of an untrusted checkout is still read (it is the repo), so the `-c` overrides are the load-bearing defence.

Why pointer validation *in addition to* `-c` overrides: a redirected `.git` (pointer file or replaced directory) changes which config and hooks git loads *before* any `-c` is parsed? No — `-c` is parsed before config load and wins. But a pointer to a foreign git dir can also point the object store and refs elsewhere (data integrity: the resume path could be handed a checkout whose HEAD is not the task branch's history, and the leak guard could diff foreign history and miss a secret). Validation keeps the host operating only on the checkout DevWeft created, using the same alternates check `create()` already performs after clone.

## Wiring

- **Checkout provider (`checkout/index.ts`)**: `create()` validates the existing clone in the resume path *before* the first git call, then runs the resume `rev-parse` through the hardened helper. The clone creation call (`git clone --shared …`) also runs hardened (the source repository is trusted, but the destination path/config it writes must not inherit a hostile global config). The trusted-repo calls (`rev-parse`, `update-ref` on `repositoryPath`) stay on the plain runner — the user's own repo, user's own config, user's own hooks (boundary below).
- **Leak guard (`vault/leak-guard.ts`)**: `scanBranchDiff` runs `diff` through `hardenedGitArgs(args, { diff: true })` and passes `hardenedGitEnv` to the runner when it has an env seam. The default `VaultCommandRunner` (`backends.ts:22-26`) spawns with the inherited env and no `env` option; overriding it is a one-line, behaviour-preserving change (`env: process.env`-equivalent plus the hardening map). The injected-runner seam and signature stay unchanged, so existing tests keep passing; the diff text and findings are unchanged. A tampered pointer makes `scanBranchDiff` return no findings *and* is surfaced by the checkout validation path on next resume — fail closed, never a silent clean scan of a foreign repo. (Decision: `scanBranchDiff` itself does not throw; its contract is "never invent a leak". Pointer refusal is enforced where git output is trusted for state — checkout resume — and the hardened argv/env make the scan safe regardless.)
- **Boundary (trusted vs agent-writable)** — hardened: checkout resume `rev-parse`, leak-guard `diff`. Deliberately **not** hardened (trusted/user-owned; user hooks must still run for the user's own repo): checkout creation's trusted-repo `rev-parse`/`update-ref`, remote push (`remote/remote.ts` `push()` runs on the registered project repository; `ls-remote` has no `-C`), `isGitWorkTree` registration probe (`cli/serve.ts:4284`, on the user-registered canonical path), plugin clone pinning (`agentplugins/install.ts` clones from fixed URLs into DevWeft's data root pinning reviewed commits — not agent-writable), EGM review folder `git init` on a fresh DevWeft-created directory (`egmreview/runner.ts:146`). These are recorded, not changed; if any of them is ever pointed at an agent-writable path, the helper is the one-line fix.

## Alternatives considered

- **Env-only hardening (`GIT_CONFIG_COUNT`/`GIT_CONFIG_KEY_*`)**: env config also outranks local config, but it pollutes the child env visible to hooks we still allow (trusted-repo calls) and is invisible in recorded argv. Rejected: argv `-c` is auditable in the existing recording tests.
- **`GIT_CONFIG_NOSYSTEM` + `-c include.path=`**: system/global config is already neutralized by the env map; `include.path` in the checkout's local config can still pull a config file from inside the checkout — but every key that names a program is overridden by `-c`, so includes cannot reintroduce execution. No extra knob needed.
- **Refusing `gitdir:` files outright**: DevWeft creates shared clones (`.git` directory), never worktrees, so a pointer file is always either tampering or user surgery. The brief requires accepting a pointer that resolves inside the repository's `worktrees/` area recorded at creation; implemented as specified, failing closed otherwise.
- **Hardening trusted-repo calls too**: rejected — it would silently break the user's own hooks (e.g. a commit-msg hook on their main repo during branch creation) for no security gain; the threat model is agent-writable checkouts only.

## Platform differences (ADR-023)

- Null device: `/dev/null` (Linux/macOS) vs `NUL` (Windows) for `core.hooksPath` and `GIT_CONFIG_GLOBAL`.
- `lstat`/`realpath` semantics: symlink checks use `lstatSync` (never follows); the `gitdir:` target is resolved with `resolve()` + containment check, then `lstat`-verified as a directory before acceptance.
- Windows path containment uses the same `sep`-aware prefix check the module already uses.

## Not covered (explicit)

- `.gitattributes` filter drivers (`filter.<name>.clean/smudge`, `diff.<driver>.command`): a driver *command* must be defined in config (overridden keys above cover `diff.external` only). A checkout-local config defining `filter.x.clean=<script>` plus a committed `.gitattributes` using it would still execute on a host `git checkout`/`add` — but no host call site currently runs checkout/add/stash on a task checkout (resume is `rev-parse`, guard is `diff`). Recorded as residual risk for any future host call site; the helper's `-c` list can grow.
- `.husky`/repo hooks and `package.json` scripts executed by *later* npm/git commands inside the checkout (by the worker in-sandbox, or by a human later): outside the host-git boundary.
- Contents of the checkout working tree itself (files the agent wrote are data until a program runs them).

## Open questions

- None blocking. If the architect wants `scanBranchDiff` to fail the completion transition closed on a tampered pointer (rather than returning no findings), that is a `controller.ts` + `serve.ts` change owned outside this task's file scope — flagged in the finish report.
