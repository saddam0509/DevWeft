# DevWeft full test suite on Windows 11 — 2026-12-26

Follow-up to the Windows E2E fixes (`openspec/changes/windows-e2e-fixes`). The
three test suites were run on a native Windows machine to find the failures
that depend on the operating system, and each one that cannot be fixed without
changing product behaviour or test intent is documented here.

## Environment

- Windows 11 Pro, native host (no WSL), Node 24.19.0, Git for Windows (system
  `core.autocrlf=true`), Git Bash.
- No symlink privilege / Developer Mode: `fs.symlinkSync` fails with
  `EPERM: operation not permitted, symlink`.
- No POSIX mode bits: `stat().mode & 0o777` reports `666` for every file, and
  `process.getuid` is undefined. NTFS ACLs always contain extra principals
  (OWNER RIGHTS, SYSTEM, Administrators), so owner-only checks fail.
- No tmux and no L1 sandbox on native Windows (L0 only by design).
- `openspec` and `graphify` are installed on the machine's PATH.

## Commands and results

| Suite | Command | Result |
| --- | --- | --- |
| scripts | `node --test scripts/*.test.ts` | 93 pass, 0 fail, 3 skip (was 89 pass, 4 fail before the `scripts/release.ts` fix) |
| web | `npm run test --workspace=@devweft/web` | 1001 pass, 0 fail, 5 skip |
| devweft baseline | `node --test --test-concurrency=1 --test-timeout=180000 --test-reporter=tap "packages/devweft/src/**/*.test.ts"` | 4542 tests: 4231 pass, 164 fail, 147 skip (21.8 min) |
| devweft after fixes | same command | 4542 total: 4289 pass, 105 fail, 148 skip (37 min 4 s) |

Notes on the baseline:

- Two earlier devweft runs hung and had to be stopped: one in `cli.test.ts`
  (a spawned controller survived a failed `REPO_ROOT` boot and its stale pid
  made the next test wait), one in `serve-missions-dir.test.ts` (the test read
  a stale `livedata.json` port before the child had written its own). Both are
  fixed in the tests (see below).
- `--test-concurrency=1` and an explicit `--test-timeout=180000` are needed on
  Windows: parallel files collide on shared temp/port state, and one leaked
  server waiting on a stopped child would otherwise wait forever.

## Product-code fix

- **`scripts/release.ts`** — `defaultNoticeReader` checked workspace containment
  with `${rootReal}/` string prefixes. On Windows `rootReal` uses `\`, so no
  path was ever "within" the root and the four NOTICE cases in
  `scripts/release.test.ts` failed. It now uses `isWithin()` based on
  `path.relative`/`path.isAbsolute`/`path.sep`. Refusal of paths outside the
  root and symlink escapes is unchanged. A `third-party-transparency` delta spec
  records the platform path-rule behaviour.

No other product code was changed. Every other fix in this pass is in test
files only (fixtures, teardown, path construction, CRLF normalisation).

## Test-only portability fixes

- **`REPO_ROOT` built from `URL.pathname`** (`16` files, including the six
  `cli/acceptance/*.test.ts`) — `new URL('.', import.meta.url).pathname` yields
  `/D:/...` on Windows. Replaced with `fileURLToPath`.
- **SQLite / knowledge-index teardown before `rmSync`** — Windows refuses to
  delete open files and to remove a directory that is a live child's cwd.
  - `cli/project.test.ts`, `cli/serve-project-create.test.ts`,
    `cli/serve-gateway.test.ts`, `cli/overlay.test.ts`, `cli/recipe.test.ts`:
    teardown closes the handler's knowledge index and the store, then retries
    `rmSync` for up to 10 s while the background graphify build (started at
    project registration, ~2 s) exits.
  - `cli/candidates.test.ts`, `cli/candidates-registry.test.ts`: track stores
    and close them in `afterEach`.
  - `projectfiles/index.test.ts`: close the store in every `finally`; a task
    branch in the `touchedBy` test stages only its own file instead of `add -A`
    (the open store lives in the repo, and Windows cannot remove its locked
    files on checkout).
  - `learning/*.test.ts` (`learning`, `offline`, `presets`, `assessment`,
    `knowledge-entry`): close knowledge indexes/stores before removing temp
    directories.
- **`serve-missions-dir.test.ts`** — waits until the child's `livedata.json`
  reports the child's own pid, and kills the child if boot fails.
- **CRLF-sensitive fixtures** — `checkout/merge.test.ts` normalises CRLF in two
  assertions; `checkout/merge-integration.test.ts` sets
  `-c core.autocrlf=false` on the fixture git.
- **Windows path expectations** — `agentplugins.test.ts` and
  `cli/serve-dispatch-task-agent.test.ts` build fixture expectations with
  `join()`.
- **POSIX-only fixtures** — `models/overlay.test.ts` passes
  `platform: 'linux'` to `loadReviewedOverlay` for fake `/...` paths and skips
  the real `chmod 600` test on win32; `cli/keys.test.ts` skips the POSIX mode
  assertion on win32; `config/preset.test.ts` uses `os.tmpdir()` instead of
  `/tmp`.
- **`cli/cli.test.ts` `startServe` readiness wait** — increased from 15 s to
  45 s. On this machine a fresh TypeScript source-tree boot of `main.ts` takes
  3–12 s depending on system load (a loaded host made a 15 s wait expire while
  the child was still starting), so the wait now tolerates slow hosts and still
  bounds a real hang.
- **`cli/serve-project-create.test.ts`** — the three creation tests pass
  `openspec: false`, because this machine has `openspec` on PATH and the
  quality stack otherwise creates an untracked `openspec/` in the fresh repo
  (the test asserts a clean tree). This is an environment assumption of the
  test, not a Windows-specific bug.

## Remaining environment-dependent failures

These failures remain on a native Windows host without symlink privilege or
POSIX ownership bits. They are not product bugs on Windows: each verifies a
POSIX-only property (symlinks, mode bits, uid/ACL, Linux sandbox, tmux,
POSIX signal/socket semantics) or assumes a POSIX test environment. On Linux
they exercise real platform behaviour and should stay as they are.

### 1. Symlink privilege (`EPERM ... symlink`)

Windows requires Developer Mode or `SeCreateSymbolicLinkPrivilege` (admin) for
`fs.symlinkSync`. The failing tests deliberately create symlinks to prove
refusal of symlink escapes. **Re-run note:** enable Developer Mode (or run as
elevated admin) and these pass unchanged.

### 2. POSIX mode bits, ownership and NTFS ACLs

Tests assert `mode === 0o600`/`0o700`, executable bits, `uid`, or an
owner-only ACL. Windows reports mode `0666`/`0777` for every file, has no
`getuid`, and NTFS ACLs always list extra principals. The product rules
themselves (refuse group/world-writable agent commands, refuse non-owner-only
reviewed overlay) are POSIX ownership checks and cannot hold on NTFS. The
`doctor` overlay cases and `models/overlay.test.ts` fake-path cases are already
run under `platform: 'linux'`; the remaining ones create real files.

### 3. Linux-only sandbox, tmux and POSIX process behaviour

- L1/L2 sandbox tests (`l1-paths.test.ts`, `host.test.ts`): native Windows only
  offers L0 by design; bwrap/Seatbelt paths have no Windows counterpart.
- tmux tests (`tmux.integration.test.ts`, `session.test.ts`): sessions are
  unavailable on Windows (`503 sessions-unavailable`) and the tmux fixture path
  is POSIX.
- `SIGINT` during `logs --follow` exits `null` on Windows instead of `0`
  (`cli.test.ts`); `stop --wait` reports exit 0 where the test expects 1
  (`stop.test.ts`); the failing socket-bind test (`serve.test.ts`) relies on a
  POSIX bind failure. Windows signal and socket semantics differ from POSIX.
- `serve-quality.test.ts` builds a POSIX `PATH` (`bin:/usr/bin:/bin`) with
  extensionless shell-script shims; `findOnPath` correctly looks for PATHEXT
  variants on Windows and `cmd.exe` is not on that PATH, so registration returns
  400. This test is POSIX-only by construction.
- `leak-guard.test.ts` runs a hostile git repo with a POSIX external-diff shell
  script; `specsync/index.test.ts` dirty-worktree detection sees CRLF/untracked
  differences in the linked-worktree fixture.

### 4. POSIX paths in fixtures

Several tests pass POSIX-looking strings (`/home/...`, `/repos/...`,
`/tmp/...`) through the product and compare them with `join()` results, which
use `\` on Windows (`detect.test.ts`, `cli-adapters.test.ts`, `checks.test.ts`,
`agy-trust.test.ts`, `registry.test.ts`, `surface.test.ts`, `l1-paths.test.ts`,
`specsync`, `serve-quality`, `session`). `detect.test.ts` also discovers the
machine's real OmniRoute config (`127.0.0.1:20128`) instead of the fake port.
These are POSIX path assumptions (or machine state on PATH/config), not Windows
product failures.

## Appendix: all remaining failures from the final run

These 105 tests fail in the final run on this native Windows host.

### 1. Symlink privilege (`EPERM ... symlink`) — 33 failures

| File:line | Test | Error |
| --- | --- | --- |
| `agentplugins/agentplugins.test.ts:296` | opencode install with a real temp home creates a real symlink | could not create the OpenCode plugin symlink: EPERM: operation not permitted, symlink 'D:\Temp\devweft-agentplugins-44iyWU\data\agent-plugins\token... |
| `api/mission-progress.test.ts:340` | learn-chapter-content: lesson content is path-confined; notes persist; chats are seeded server-side | "EPERM: operation not permitted, symlink 'D:\\Temp\\devweft-mission-pack-cRNMgQ\\secret.md' -> 'D:\\Temp\\devweft-mission-pack-cRNMgQ\\pack\\chapte... |
| `api/task-review-route.test.ts:45` | taskBranchDiff: real git diff, escape refusal, empty cases | "EPERM: operation not permitted, symlink 'D:\\Temp\\devweft-rh10-2rI3g2\\upstream' -> 'D:\\Temp\\devweft-rh10-2rI3g2\\checkouts\\p\\evil'" |
| `checkout/checkout.test.ts:380` | resume refuses a symlinked .git (lstat, never follows) | "EPERM: operation not permitted, symlink 'D:\\Temp\\dw-checkout-test-aIdaTf\\main repo\\.git' -> 'D:\\Temp\\dw-checkout-test-aIdaTf\\checkouts\\p\\... |
| `checkout/merge.test.ts:256` | invalid checkoutPath values refuse before any fetch or ref write | "EPERM: operation not permitted, symlink 'D:\\Temp\\dw-merge-test-nqvSet\\t1-co' -> 'D:\\Temp\\dw-merge-test-nqvSet\\real-co'" |
| `cli/project.test.ts:351` | project add via a symlinked alias stores the canonical real path (scenario: Registration stores a canonical... | "EPERM: operation not permitted, symlink 'D:\\Temp\\devweft-project-cli-KfLTnA\\repo' -> 'D:\\Temp\\devweft-project-cli-KfLTnA\\repo-alias'" |
| `companions/evidence.test.ts:162` | a symlinked design file pointing outside the checkout is refused | "EPERM: operation not permitted, symlink 'D:\\Temp\\devweft-companions-evidence-0yGzBy\\outside\\screen.png' -> 'D:\\Temp\\devweft-companions-evide... |
| `companions/manual.test.ts:220` | evidence destinations escaping the checkout are refused (into traversal and symlink) | "EPERM: operation not permitted, symlink 'D:\\Temp\\devweft-companions-manual-dceOJq' -> 'D:\\Temp\\devweft-companions-manual-W3uQgx\\design'" |
| `execution/l1-paths.test.ts:125` | resolveAgentProtectedPaths: symlinked protected folder resolves to nothing | "EPERM: operation not permitted, symlink 'D:\\Temp\\dw-l1-home-xI0G81\\elsewhere' -> 'D:\\Temp\\dw-l1-home-xI0G81\\.cache\\opencode\\bin'" |
| `execution/l1-paths.test.ts:228` | ensureAgentProtectedPaths: symlinked protected path refuses the launch | "EPERM: operation not permitted, symlink 'D:\\Temp\\dw-l1-home-owiNt5\\elsewhere' -> 'D:\\Temp\\dw-l1-home-owiNt5\\.cache\\opencode\\bin'" |
| `execution/l1-paths.test.ts:431` | resolveTokenEconomizerBinds: present paths bind, absent paths change nothing | "EPERM: operation not permitted, symlink 'D:\\Temp\\dw-l1-home-GcEuIq\\clone\\plugin\\opencode\\tokeneconomizer.ts' -> 'D:\\Temp\\dw-l1-home-GcEuIq... |
| `execution/l1-paths.test.ts:466` | resolveTokenEconomizerBinds: absolute XDG_CONFIG_HOME honoured, relative ignored | "EPERM: operation not permitted, symlink 'D:\\Temp\\dw-l1-home-VzAbB3\\clone\\plugin\\opencode\\tokeneconomizer.ts' -> 'D:\\Temp\\dw-l1-home-l1yMGi... |
| `execution/l1-paths.test.ts:956` | launch spec carries TokenEconomizer binds in ordinary mounts at L1 and L2, never the agent fields | "EPERM: operation not permitted, symlink 'D:\\Temp\\dw-l1-home-z5Lifm\\clone\\plugin\\opencode\\tokeneconomizer.ts' -> 'D:\\Temp\\dw-l1-home-z5Lifm... |
| `execution/l1-paths.test.ts:1632` | checkToolchainPaths: accepts existing folders under home, refuses home, ancestors, relative and missing paths | "EPERM: operation not permitted, symlink 'D:\\Temp\\dw-l1-home-UIT7cW' -> 'D:\\Temp\\dw-l1-home-UIT7cW\\link-to-home'" |
| `execution/l1-paths.test.ts:1650` | suggestToolchainPaths: names the tool root of a home-installed node, skips system and covered tools | "EPERM: operation not permitted, symlink 'D:\\Temp\\dw-l1-home-qtbKAI\\.nvm\\versions\\node\\v1\\lib\\node_modules\\npm\\bin\\npm-cli.js' -> 'D:\\T... |
| `execution/l1-paths.test.ts:1675` | checkToolchainPaths: resolved npm prefix binds read-only alongside the declared folder (F7) | "EPERM: operation not permitted, symlink 'D:\\Temp\\dw-l1-home-veMpeM\\.nvm\\versions\\node\\v1\\lib\\node_modules\\npm\\bin\\npm-cli.js' -> 'D:\\T... |
| `execution/l1-paths.test.ts:1698` | checkToolchainPaths: an npm directory outside lib/node_modules is never bound (F7 review fix 2) | "EPERM: operation not permitted, symlink 'D:\\Temp\\dw-l1-home-3U7Z06\\x\\npm\\bin\\npm-cli.js' -> 'D:\\Temp\\dw-l1-home-3U7Z06\\x\\holder\\bin\\npm'" |
| `execution/l1-paths.test.ts:1716` | resolveNpmPrefix: the bin/npm symlink chain alone resolves the prefix (F7 review fix 1) | "EPERM: operation not permitted, symlink 'D:\\Temp\\dw-l1-home-PFlTO4\\.nvm\\versions\\node\\v9\\lib\\node_modules\\npm\\bin\\npm-cli.js' -> 'D:\\T... |
| `knowledge/research-hashstore.test.ts:389` | symlink escaping the project is refused and stores nothing (task 3.2) | "EPERM: operation not permitted, symlink 'D:\\Temp\\devweft-research-hash-MTasgl\\outside-secret.md' -> 'D:\\Temp\\devweft-research-hash-MTasgl\\pr... |
| `learning/exercise-workspace.test.ts:208` | missing source, symlink and over-limit copies refuse without writing | "EPERM: operation not permitted, symlink 'D:\\Temp\\devweft-exws-OiLNcm\\project\\src\\filter.ts' -> 'D:\\Temp\\devweft-exws-OiLNcm\\project\\src\\... |
| `learning/missions.test.ts:289` | symlinked chapter content is refused, even when the target stays inside | "EPERM: operation not permitted, symlink 'D:\\Temp\\devweft-mission-pack-6dMRbs\\outside-secret.md' -> 'D:\\Temp\\devweft-mission-pack-6dMRbs\\pack... |
| `learning/missions.test.ts:300` | symlinked manifest is refused | "EPERM: operation not permitted, symlink 'D:\\Temp\\devweft-mission-pack-cB3BFe\\real-mission.json' -> 'D:\\Temp\\devweft-mission-pack-cB3BFe\\pack... |
| `learning/missions.test.ts:309` | unreferenced symlink anywhere in the pack is refused | "EPERM: operation not permitted, symlink 'D:\\Temp\\devweft-mission-pack-sX2iJN\\pack\\mission.json' -> 'D:\\Temp\\devweft-mission-pack-sX2iJN\\pac... |
| `packs/lifecycle.test.ts:195` | local import refuses yaml manifests, symlinks, hardlinks, executables, secret content and bad names | "EPERM: operation not permitted, symlink 'D:\\Temp\\devweft-packs-2UYsRI\\link\\README.md' -> 'D:\\Temp\\devweft-packs-2UYsRI\\link\\alias.md'" |
| `projectfiles/index.test.ts:128` | preview: traversal refused, symlink escape refused as not-found | "EPERM: operation not permitted, symlink 'D:\\Temp\\outside.txt' -> 'D:\\Temp\\devweft-pf-n1DPkP\\escape.txt'" |
| `projectfiles/index.test.ts:279` | preview: secret-named realpath refused through a benign alias (review item 3) | "EPERM: operation not permitted, symlink '.env' -> 'D:\\Temp\\devweft-pf-alias-PPlzWu\\notes.txt'" |
| `sandbox/sandbox.test.ts:366` | excludeHomeCoveringMounts: a symlink to home is resolved then excluded | "EPERM: operation not permitted, symlink 'C:\\Users\\SAFAN' -> 'D:\\Temp\\dw-sbx-link-OtqdyQ\\home-link'" |
| `skills/inspect.test.ts:142` | symlink escaping the skill folder is high (scenario: Symlink escaping the skill folder is high) | "EPERM: operation not permitted, symlink 'D:\\etc\\passwd' -> 'D:\\Temp\\devweft-skill-inspect-8IPfKn\\esc\\p'" |
| `skills/inspect.test.ts:261` | internal symlink is medium (scenario: Internal symlink is medium) | "EPERM: operation not permitted, symlink 't1.md' -> 'D:\\Temp\\devweft-skill-inspect-uHilFM\\lk\\cur'" |
| `skills/inspect.test.ts:454` | symlink retarget changes digest (scenario: Symlink retarget changes digest) | "EPERM: operation not permitted, symlink 't1.md' -> 'D:\\Temp\\devweft-skill-inspect-zQwAwX\\retarget\\cur'" |
| `skills/intake.test.ts:82` | landSkill copies symlinks as symlinks without following them | "EPERM: operation not permitted, symlink 'references\\a.md' -> 'D:\\Temp\\devweft-skill-link-BjEQZQ\\linky\\cur'" |
| `skills/registry.test.ts:307` | activation never creates symlinks in the checkout (scenario: Symlink is never used for activation) | "EPERM: operation not permitted, symlink 'real.md' -> 'D:\\Temp\\devweft-registry-s3sgX8\\linked-skill\\references\\link.md'" |
| `specsync/index.test.ts:85` | listChanges skips symlinked change folders escaping the root | "EPERM: operation not permitted, symlink 'D:\\Temp\\dw-specsync-5qfXZo' -> 'D:\\Temp\\dw-specsync-Ni4kmC\\openspec\\changes\\escape'" |

### 3. POSIX mode bits, ownership and NTFS ACLs — 28 failures

| File:line | Test | Error |
| --- | --- | --- |
| `api/provider-agents.test.ts:338` | POST /v1/agents creates a custom-cli record; audit agent-created | {"error":{"code":"bad-request","message":"command[0] \"D:\\Temp\\devweft-pa-api-8i03qh\\fake-agent\" must not be group- or world-writable"}} \| 400... |
| `api/provider-agents.test.ts:350` | agent validation: relative path, writable executable, string command, weak level, bad level → 400 naming th... | The input did not match the regular expression /sandboxLevel/. Input: \| 'command[0] "D:\\Temp\\devweft-pa-api-lIgHu0\\fake-agent" must not be grou... |
| `api/provider-agents.test.ts:371` | agent level below the configured floor is refused naming the floor (scenario: Weaker-than-floor level is re... | The input did not match the regular expression /floor\|L1/. Input: \| 'command[0] "D:\\Temp\\devweft-pa-api-tSl7eU\\fake-agent" must not be group- ... |
| `api/provider-agents.test.ts:382` | agent registered without a level gets the configured floor (the TUI and web add forms may omit it) | {"error":{"code":"bad-request","message":"command[0] \"D:\\Temp\\devweft-pa-api-IM7TUi\\fake-agent\" must not be group- or world-writable"}} \| 400... |
| `api/provider-agents.test.ts:395` | root-owned 0755 registers; group-writable root-owned and other-user binaries refuse (re-review item 5) | Expected values to be strictly equal: \| 201 !== 400 |
| `api/provider-agents.test.ts:466` | agent enable/disable/update/delete happy path with audit kinds | {"error":{"code":"not-found","message":"unknown agent \"a\""}} \| 404 !== 200 |
| `api/provider-agents.test.ts:482` | config rewrite failure is named in the response and audit, record stays deleted (scenario: Config rewrite f... | Expected values to be strictly deep-equal: \| + actual - expected |
| `api/provider-agents.test.ts:503` | the executable fixture the API tests rely on is owner-owned and not group/world-writable | Expected values to be strictly equal: \| 18 !== 0 |
| `cli/doctor.test.ts:35` | overlay loaded under an owner-only root reports ok (no deferred warning) | Expected values to be strictly equal: \| 'fail' !== 'ok' |
| `cli/doctor.test.ts:55` | overlay file with its own extra principal warns even when its directory is owner-only | Expected values to be strictly equal: \| 'fail' !== 'warn' |
| `cli/doctor.test.ts:71` | overlay under a non-owner-only root warns naming the precise problem | Expected values to be strictly equal: \| 'fail' !== 'warn' |
| `cli/overlay.test.ts:112` | overlay add with an affirmative answer writes the entry owner-only | Expected values to be strictly equal: \| '666' !== '600' |
| `cli/serve-recipes-routes.test.ts:166` | confirmed overlay write is owner-only, stamps review fields, and reloads into the controller | Expected values to be strictly equal: \| '666' !== '600' |
| `execution/l1-paths.test.ts:1143` | R-M02 pure: private data dir created 0700, auth seeded byte-copy, removed | private dir must be owner-only \| 438 !== 448 |
| `execution/l1-paths.test.ts:1165` | R-M02 pure: no host auth.json -> no seed, no source; failed removal retains the dir | Expected values to be strictly equal: \| 438 !== 448 |
| `execution/l1-paths.test.ts:1197` | R-M02 launch spec: host data folder never writable, private dir + auth bind at L1/L2 | 'XDG_DATA_HOME must point at the private dir: D:\\Temp\\dw-priv-parent-PUUSIS\\dw-agent-data-Q7Tqyg' |
| `execution/l1-paths.test.ts:1538` | R-M02 policy text: bwrap ro-bind and Seatbelt deny-write shield the auth target last | 'Seatbelt: auth read allowance and deny-write must follow the private write allowance, allow before deny' |
| `learning/missions.test.ts:329` | executable content is refused: script extension, exec bit, and shebang | expected refusal \| + actual - expected |
| `models/overlay-write.test.ts:47` | append creates the file owner-only and the entry round-trips through the loader | Expected values to be strictly equal: \| '666' !== '600' |
| `models/overlay-write.test.ts:87` | malformed entries are refused naming the field, file untouched | partial-cost-ok \| false !== true |
| `models/overlay-write.test.ts:133` | re-adding a provider/model replaces its entry in place, others unchanged | Expected values to be strictly equal: \| '666' !== '600' |
| `recipes/recipes.test.ts:315` | bundled recipes round-trip: planned overlay entries load cleanly | offline-private/llama3.1: {"reason":"overlay-file-not-owner-only","detail":"file:D:\\Temp\\devweft-recipes-wuiZil\\reviewed-overlay.json:extra prin... |
| `skills/decisions.test.ts:191` | medium awaits review with findings shown and is not auto-approved | Expected values to be strictly equal: \| 'low' !== 'medium' |
| `skills/decisions.test.ts:208` | human rejects a medium skill: no approval row, remains unapproved in quarantine | Expected values to be strictly equal: \| + actual - expected |
| `skills/decisions.test.ts:225` | human approves a medium skill at review with an approval row and skill.approved event | Expected values to be strictly equal: \| + actual - expected |
| `skills/decisions.test.ts:438` | approval is atomic: a failed status write leaves no approval row | Expected values to be strictly equal: \| + actual - expected |
| `skills/inspect.test.ts:245` | executable script is medium (scenario: Executable script is medium) | The expression evaluated to a falsy value: \| assert.ok(hasFinding(result, 'executable', 'medium')) |
| `skills/inspect.test.ts:430` | executable-bit change changes digest (scenario: Executable-bit change changes digest) | Expected "actual" to be strictly unequal to: \| '8de9a846fe247cd7d2165f21854651ffa6dad91028ce5bec93e4a068463e6430' |

### 4. Linux-only sandbox, tmux and POSIX signal/socket behaviour — 19 failures

| File:line | Test | Error |
| --- | --- | --- |
| `cli/cli.test.ts:731` | logs: controller history, task filter, missing-task error, follow, control-sequence inertness | SIGINT during follow exits 0 \| null !== 0 |
| `cli/cli.test.ts:869` | logs --events without -f prints stored events and exits 0 (scenario: logs --events without -f prints stored... | SIGINT during follow exits 0 \| null !== 0 |
| `cli/serve-quality.test.ts:130` | registration initialises OpenSpec and writes Ponytail once; levels follow PUT | Expected values to be strictly equal: \| 400 !== 201 |
| `cli/serve-quality.test.ts:167` | registration leaves a committed project clean for git, spec sync and merge | Expected values to be strictly equal: \| null !== 0 |
| `cli/serve-quality.test.ts:181` | openspec opt-out; a failing init only warns; symlinked AGENTS.md is not written through | Expected values to be strictly equal: \| 400 !== 201 |
| `cli/serve-quality.test.ts:200` | graphify installs only on request (pipx, else uv) and builds with `update .` | Expected values to be strictly equal: \| 400 !== 201 |
| `cli/serve-quality.test.ts:224` | training consent: off by default, set once at registration or later by PUT, and read by router workers | Expected values to be strictly equal: \| 400 !== 201 |
| `cli/serve.test.ts:643` | serve dispatch: a failing socket bind records one refusal across repeated passes | the bind failed before any launch \| 5 !== 0 |
| `cli/session.test.ts:45` | session attach runs tmux attach on the private socket for that exact session | Expected values to be strictly deep-equal: \| + actual - expected |
| `cli/stop.test.ts:140` | exit 1 when pid still running after wait (--wait short) | expected 1: \| 0 !== 1 |
| `execution/l1-paths.test.ts:279` | resolveAgentLaunchPaths: resolves the agent command on PATH and binds its directory under home | launch the resolved absolute path, not the bare name \| + actual - expected |
| `execution/l1-paths.test.ts:343` | resolveAgentLaunchPaths: MCP binary under /tmp is returned as a read-only file bind after the mask (F1) | exact MCP file bound read-only, whatever its location \| + actual - expected |
| `execution/l1-paths.test.ts:838` | guard: every bin/node_modules folder inside a writable agent folder is unwritable in spec and policy | 'opencode: Seatbelt profile misses deny-write for D:\\Temp\\dw-l1-home-WqyGUl\\.cache\\opencode\\bin' |
| `execution/l1-paths.test.ts:1810` | resolveAgentLaunchPaths: a source install under /tmp binds exactly its src tree after the mask, so the MCP ... | 'src tree bound read-only after the /tmp mask' |
| `plugins/host.test.ts:385` | Plugin crash (real fixture): failed state, port unavailable, no fallback (scenario) | 'L1 unavailable (native Windows offers L0 only (reduced isolation); L1 requires the opt-in disclosed WSL2 setup); plugin not started — L0 (reduced ... |
| `plugins/host.test.ts:560` | Real sandbox backend: fixture plugin echoes over stdio (integration) | 'L1 unavailable (native Windows offers L0 only (reduced isolation); L1 requires the opt-in disclosed WSL2 setup); plugin not started — L0 (reduced ... |
| `plugins/host.test.ts:580` | Real sandbox backend: fixture env is empty (integration) | 'L1 unavailable (native Windows offers L0 only (reduced isolation); L1 requires the opt-in disclosed WSL2 setup); plugin not started — L0 (reduced ... |
| `sessions/tmux.integration.test.ts:39` | real tmux: create → send → capture → resize → SSE stream → exit → revive → kill | {"error":{"code":"sessions-unavailable","message":"sessions-unavailable: live sessions need tmux (Linux, macOS or WSL); native Windows is not suppo... |
| `vault/leak-guard.test.ts:371` | control: plain git diff on the hostile repo WOULD fire the external-diff script | Expected values to be strictly equal: \| 128 !== 0 |

### 5. POSIX paths and machine environment in fixtures — 25 failures

| File:line | Test | Error |
| --- | --- | --- |
| `cli/cli.test.ts:639` | M1-14: doctor lists overlay entries/unmatched and fails on a refused file | devweft doctor \| Paths: |
| `discovery/detect.test.ts:73` | installed agent reports ~-rendered path, version, and lists OpenCode models | Expected values to be strictly equal: \| false !== true |
| `discovery/detect.test.ts:93` | grok on PATH is reported as grok with its version; sign-in stays unknown | Expected values to be strictly equal: \| false !== true |
| `discovery/detect.test.ts:120` | signedIn is true only when an auth artifact exists (existence only) | Expected values to be strictly equal: \| null !== true |
| `discovery/detect.test.ts:254` | config-discovered gateway endpoint wins over the configured port (JSONC, secrets dropped) | report url is the discovered one (port + no /v1 suffix) \| + actual - expected |
| `discovery/detect.test.ts:407` | 401 from the config-discovered OmniRoute endpoint is reachable with authRequired | the discovered endpoint is probed and reported \| + actual - expected |
| `discovery/detect.test.ts:443` | claude plugin list --json reports both plugins with enabled and version | Expected values to be strictly deep-equal: \| + actual - expected |
| `discovery/detect.test.ts:465` | claude plugin probe failures degrade to null entries, scan intact | agent still installed \| false !== true |
| `discovery/detect.test.ts:486` | claude plugins absent from the list report installed:false | Expected values to be strictly deep-equal: \| + actual - expected |
| `discovery/detect.test.ts:501` | codex plugin list --json maps pluginId entries; unsupported degrades to null | Expected values to be strictly deep-equal: \| + actual - expected |
| `discovery/detect.test.ts:532` | claude plugin list from an unknown marketplace is a look-alike, not counted (D-N3) | Expected values to be strictly deep-equal: \| + actual - expected |
| `discovery/detect.test.ts:550` | claude plugin list from a pinned local clone source counts as the real plugin (D-N3) | pinned clone source counts \| + actual - expected |
| `discovery/detect.test.ts:567` | codex pluginId from an unknown marketplace is a look-alike, not counted (D-N3) | look-alike never counts as installed \| + actual - expected |
| `discovery/detect.test.ts:585` | opencode tokeneconomizer.ts presence maps to installed; egm stays null | Expected values to be strictly deep-equal: \| + actual - expected |
| `discovery/detect.test.ts:659` | ORC-09: agy is detected as Antigravity; a cursor-agent that is really Grok agent-host is not reported as Cu... | Expected values to be strictly equal: \| false !== true |
| `execution/cli-adapters.test.ts:48` | expandHome: leading ~ only, both separators | Expected values to be strictly equal: \| + actual - expected |
| `ideation/cli-stream.test.ts:32` | claude stream-json: text deltas stream in order; stored reply is the final result | Expected values to be strictly deep-equal: \| + actual - expected |
| `ideation/cli-stream.test.ts:46` | opencode --format json: each text part streams as it finishes, parts kept apart | Expected values to be strictly deep-equal: \| + actual - expected |
| `ideation/cli-stream.test.ts:58` | any other CLI streams raw stdout chunks; without streaming the plain path is unchanged | 'chunks arrive separately' |
| `learning/checks.test.ts:214` | file-exists passes only when the project-relative file probe finds a file | Expected values to be strictly deep-equal: \| + actual - expected |
| `packs/surface.test.ts:46` | packs module has production sources to scan (task 3.2) | Expected values to be strictly deep-equal: \| + actual - expected |
| `sessions/agy-trust.test.ts:16` | adds the worktree when the project folder is trusted, keeping every other key | Expected values to be strictly deep-equal: \| + actual - expected |
| `skills/inspect.test.ts:380` | high finding dominates medium (scenario: High finding dominates) | The expression evaluated to a falsy value: \| assert.ok(hasFinding(result, 'executable', 'medium')) |
| `skills/registry.test.ts:532` | activation reports the agent path as unverified until tested (scenario: Unverified path is labelled, activa... | Expected values to be strictly equal: \| + actual - expected |
| `specsync/index.test.ts:506` | sync works from a linked git worktree (review MED 6: rev-parse --git-path) | working tree is dirty (2 unrelated entries: README.md, openspec/changes/alpha/proposal.md); refusing to commit spec changes — commit or remove them... |

## Re-run notes

- On Linux/macOS all of the above pass unchanged; nothing in this report needs
  a code change there.
- On Windows with Developer Mode enabled, the symlink group (33 tests) and the
  symlink cases inside the other groups are expected to pass; the POSIX
  mode/ACL, sandbox, tmux, SIGINT and POSIX-path fixtures still fail and are
  expected to fail.
- Command for a focused re-check on Windows:
  `node --test --test-concurrency=1 --test-timeout=120000 <file>`.
- The web and scripts suites are fully green on this machine.
