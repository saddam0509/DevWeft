# Baseline security review — installed review prefix + source trust boundaries

**Task:** IMPL R-M01 (`fe920c69`) — MASTER-PROGRAMME workstream M / MM-19.
**Date:** 2026-12-13 · **Baseline:** `f9afcdfa0cbe17f7b4554082cbdae3cf0593b7ff`
(`docs/planning: persist owner master mandate…`), branch
`task/r-m01-security-review`, worktree
`/home/sadi/Projects/DevWeft-worktrees/r-m01-security-review`.
**Scope:** read-only review of the *installed* prefix
`~/.local/opt/devweft-review` plus foundation source trust boundaries.
No product code changed; no commit/push by this worker. BLA is **not**
re-litigated: it stays **Rejected** per
[`bla-assessment-2026-12-13/REPORT.md`](../bla-assessment-2026-12-13/REPORT.md)
(forbidden runtime-deception hooks, no Node SEA support, reproducibility
conflict) — mapped here only as MM-19 Gate G context.

Skills applied: **graphify** (queries before deep reads — see §1),
**security-and-hardening** (threat-model-first, STRIDE over each boundary),
**code-review-and-quality** (five-axis review, severity-labelled findings),
**documentation-and-adrs** (decision/context-preserving report structure;
no new ADR proposed — fixes route through existing OpenSpec/MASTER items).

> **Secrets handling:** no token, password or key value was printed in this
> review. File sizes are cited only to prove a token file exists and is
> non-empty; contents were never read. The live `serve` on port 42957
> recorded in `serve.log` was already stopped at review time (no
> `livedata.json`, no process); nothing was started, killed or signalled.

---

## 1. Method and sources

Graphify first (ADR-037), all four mandated queries:

```text
graphify query "api token admission"        → 944 nodes (admit.ts, token.ts, api.ts)
graphify query "sandbox protected paths"    → 467 nodes (sandbox/index.ts, execution/index.ts)
graphify query "vault encrypt"              → 235 nodes (vault/crypto.ts, backends.ts, detect.ts)
graphify query "skill intake quarantine"    → 193 nodes (skills/intake.ts, inspect.ts)
```

Every graph finding was then verified against the cited source file/line
or the live installed prefix before use. Sources read in full or part:

- Installed prefix (~/.local/opt/devweft-review): directory modes via
  `stat`/`find`, `release/SHA256SUMS`, `npm-prefix/package.json`,
  `serve.log`, `devweft-home/logs/controller.jsonl` (2 lines, no secrets),
  binary `file`/`readelf` metadata. Prior install records:
  [`ubuntu-sea-reinstall-2026-12-13/EVIDENCE.md`](../ubuntu-sea-reinstall-2026-12-13/EVIDENCE.md),
  [`ubuntu-packaged-install-2026-12-12/EVIDENCE.md`](../ubuntu-packaged-install-2026-12-12/EVIDENCE.md).
  (The task's named `user-local-install-2026-12-13/INSTALL-RECORD` does not
  exist in this worktree; the two evidence packs above are the install
  record of the shipped binary lineage. Flagged in §6.)
- Architecture audit:
  [`product-capability-audit-2026-12-12/FINDINGS.md`](../product-capability-audit-2026-12-12/FINDINGS.md)
  (F1 = M10-06 sandbox hole) and
  [`m10-06-reconcile-2026-12-12/FINDINGS.md`](../m10-06-reconcile-2026-12-12/FINDINGS.md).
- Vault failure matrix:
  [`vault-failure-matrix-2026-12-13/REPORT.md`](../vault-failure-matrix-2026-12-13/REPORT.md) (18/18 live checks).
- Source: `api/api.ts`, `api/admit.ts`, `api/token.ts`, `sandbox/index.ts`,
  `execution/index.ts`, `vault/crypto.ts`, `vault/backends.ts`,
  `vault/detect.ts`, `skills/intake.ts`, `skills/inspect.ts`,
  `log/redactor.ts`, `plugins/host.ts`, `plugins/manifest.ts`, `cli/serve.ts`.

Threat model (security-and-hardening): **assets** = bearer token, vault
secrets, host-executed agent binaries (`~/.cache/opencode/bin/rg`,
`opencode-pty`, `bin/te`), the `devweft-home` store, and the host user
account itself (any sandboxed worker runs as `sadi`). **Boundaries** =
HTTP admission, serve bind, sandbox mounts, vault backends, skill/plugin
intake, filesystem paths derived from request/project data, and log/output
redaction. STRIDE applied per boundary in §3; severity follows
code-review-and-quality (Critical blocks merge; Required = must fix;
Optional/Consider; FYI).

## 2. Installed prefix — factual state (2026-12-13, sudo-less inspection)

```
~/.local/opt/devweft-review/            775  sadi:sadi
  bin/devweft                           755  ELF 64-bit, 155,683,792 bytes
        sha256 f73b90a29034a7b…          (matches nothing in release/ — see F-04)
  release/SHA256SUMS                    664
        devweft-0.1.0.tgz  38392573c61d… (verified: sha256sum matches)
        sbom.cdx.json      3f85be3a23d… (verified: sha256sum matches)
  npm-prefix/package.json               { "devweft": "file:../release/devweft-0.1.0.tgz" }
  website/dist/                         (static build, 775 dirs)
  disposable-repo/                      (git repo, README.md 13 bytes)
  serve.log                             664  (3 lines: sandbox L1, playwright note, listening 127.0.0.1:42957)
  devweft-home/                         700
    config/api-token                    600  44 bytes (32-byte base64url + newline; contents never read)
    data/devweft.db                     600  274,432 bytes
    logs/controller.jsonl               664  214 bytes, 2 lines (sandbox level selected; controller started port 42957)
    cache/                              700
```

Binary provenance: `file` reports *"with debug_info, not stripped"* —
the SEA ships DWARF symbols (see F-05). `scripts/sea.ts` confirms the
output is *"unsigned-only (code signing is owner-held, OA-9)"* — expected
for 0.1.0, tracked in §5.

Both release checksums verify; the `bin/devweft` SEA hash
(`f73b90a2…`) has **no corresponding entry** in `release/SHA256SUMS`
(which covers only the `.tgz` and SBOM) — the SEA checksum lives in the
build's own `dist/SHA256SUMS` per the reinstall evidence (`e6c54632…` at
`9603c6e`), a different build from this prefix's binary. Cross-checking
the installed SEA against its release record is therefore impossible from
the prefix alone (F-04).

## 3. Findings (severity-ranked)

### F-01 — **Critical:** sandbox host-exec path hole (OA-20 / M10-06, #92) is still open on foundation

**Boundary:** sandboxed worker → host-executed binaries in writable agent
folders. **STRIDE:** Elevation of privilege / Tampering.

Verified at `f9afcdf` (this worktree):

```text
$ grep -rn protectedPaths packages/devweft/src/sandbox/ packages/devweft/src/execution/
exit:1 (no hits)
$ git merge-base --is-ancestor dd376b4 HEAD   → exit 1 (fix not integrated)
$ ls openspec/changes/archive/ | grep m10-06  → exit 1 (no archive entry)
```

The TE sibling is fixed (`resolveTokenEconomizerBinds`,
`execution/index.ts:356`, `572114f` on foundation — `~/.tokeneconomizer`
binds read-only because it holds host-executed `bin/te`), but the OpenCode
cache `bin/` (`rg`, `opencode-pty`) inside the writable
`~/.cache/opencode` declared folder is **not** protected: no
`protectedPaths` mechanism exists in `sandbox/index.ts` +
`execution/index.ts`. A sandboxed agent that can write the writable cache
folder can overwrite `bin/rg` and have the host execute it later — the
identical class to the fixed TE bug. The complete fix (12 files, +921,
bwrap re-bind read-only after writable mounts, Seatbelt trailing
deny-write, Windows-L0 advisory) exists only on
`task/m10-06-protected-exec-paths` @ `7250371` (PR #97, draft, CI green),
blocked procedurally by OA-20 (REVIEW `f7f40df3` held by errored primary
`92f67aac`; only the holder can release; recovery 2/2 exhausted). One
macOS Seatbelt proof test (+53 lines) remains **uncommitted** in that
worktree and has never run on macOS.

**Remediation:** unchanged — OA-20 release by its holder, then architect
REVIEW (`INTEGRATE-PLAN.md` in
[`m10-06-reconcile-2026-12-12/`](../m10-06-reconcile-2026-12-12/FINDINGS.md)),
commit the macOS test, read `sandbox-os (macos-latest)` at a SHA containing
it, archive `m10-06-protected-exec-paths`, merge, close #92/PR #97.
Maps to MASTER **MM-08 / R-D01**; until then Gate C stays open and any
claim "host-exec paths are protected" is false for the OpenCode cache path.

**Epistemic note:** the foundation `sandbox/index.ts` audited here has
`sandboxSpecFor` only in `plugins/host.ts:136` (plugin sandbox specs);
the agent-launch wiring lives in `execution/index.ts`. The hole is in the
*lack* of a mechanism, which grep proves directly.

### F-02 — **Required:** installed prefix directory modes are group/world-readable outside `devweft-home`

**Boundary:** local filesystem → other local users/processes.
**STRIDE:** Information disclosure.

`bin/`, `release/`, `npm-prefix/`, `website/`, `disposable-repo/` and the
prefix root are all `775` (group-writable, world-readable); `serve.log`
is `664`. Under umask `0002` this came from the host session, not from
DevWeft (which creates `devweft-home` `700`). The sensitive contents are
correctly locked (`config/api-token` `600`, `data/devweft.db` `600`, all
`devweft-home` dirs `700` — verified above), so this is not a secret leak
today. But `serve.log` at `664` plus a group-writable prefix means any
group member can replace `bin/devweft` — and the next `serve` run trusts
it as the controller. On this single-user workstation the practical risk
is low; as an *install pattern* it teaches the wrong default.

**Remediation:** tighten the prefix to `750` (or `700` for `bin/`) in the
MM-17 install record/runbook; `serve.log` to `640`. No code change needed
— the product's own roots are already correct. Maps to **MM-17 / R-K01**
(install record) and OA-11 owner acceptance prep.

### F-03 — **Required (defence-in-depth):** `controller.jsonl` is `664` inside a `700` directory

Same boundary, smaller surface. The log dir (`700`) protects the file,
but the file itself is group-readable (`664`), inconsistent with the
`600` used for `api-token`, `devweft.db`, `livedata.json` and `ui-url.txt`
(`serve.ts:4621-4623` all `mode: 0o600`). Logs pass the redactor (F-07)
so today's content is benign (2 lines, no secrets), but a future log line
carrying a URL or path would inherit the wider mode.

**Remediation:** create logs `0o600` like every other state file
(one-line change in the logger's file creation; verify with a mode test).
Maps to **MM-19** follow-up IMPL; not owner-gated.

### F-04 — **Required:** SEA binary in the prefix cannot be verified against `release/SHA256SUMS`

**Boundary:** supply chain → installed code. **STRIDE:** Tampering /
Repudiation.

`release/SHA256SUMS` covers `devweft-0.1.0.tgz` and `sbom.cdx.json` only
(both verified above). The installed `bin/devweft` SEA
(`f73b90a2…`, 155 MB) has no entry anywhere in the prefix, so an auditor
(or the owner) cannot answer "is this binary the one the release gate
produced?" from the prefix. The reinstall evidence shows the build-time
`dist/SHA256SUMS` pattern works (`e6c54632…`, `sha256sum -c` OK) — it
just wasn't carried into this prefix.

**Remediation:** ship the SEA's own `SHA256SUMS` beside `bin/devweft`
(or one combined sums file) in the MM-17 install, and record the reinstall
command in the install record. Deterministic-build verification is
already a release-gate property (AUDIT-06 refresh); this is packaging
hygiene, not a new gate. Maps to **MM-17**; code-signing itself stays
**OA-9** (owner).

### F-05 — **Optional:** SEA ships unstripped with debug info

`file` confirms *“with debug_info, not stripped”* on the installed
binary. For an open-source MIT release this leaks nothing beyond the
public source, but it inflates the artifact (~156 MB) and exposes symbol
names to anyone with the file. BLA would not fix this (Rejected — and it
has no SEA support at all).

**Remediation:** consider `strip` in `scripts/sea.ts` as a size/integrity
nicety under MM-17 packaging; explicitly **not** a security blocker.
Owner may decline — open-source transparency cuts the other way.

### F-06 — **FYI / no defect:** loopback admission design is sound

**Boundary:** HTTP → controller. **STRIDE:** Spoofing, Elevation.

Verified in source (not re-tested live — the review `serve` was stopped):

- **Bind:** `createApiServer` defaults host `127.0.0.1` and *throws* on any
  non-loopback host (`api.ts:1028-1030`); `listen()` binds that host only
  (`api.ts:2398`). Remote mode (ADR-027) never widens the bind — it only
  admits exact `Host` values *through* the loopback listener; the
  allowlist comes from serve-time flag/env only (`serve.ts:188-216`,
  never a config file, ADR-031).
- **Admission order:** Host (421 `bad-host` / 403 `remote-host`) → Origin
  (403) → credential (401; bearer-on-remote-Host 403) → scope (403;
  no-scope route refused) — one pure `admit()` (`admit.ts:54-153`),
  constant-time token compare (`timingSafeEqual`, `admit.ts:19-25`).
  Bearer is never accepted on a remote Host; remote principals never
  receive `local` scope (`remoteScopes()` strips it,
  defence-in-depth, `admit.ts:41-44`); cookie-authenticated mutations
  require same-origin (`ui-origin-required`, `admit.ts:134-137`).
- **Token file:** `requireBearerToken` creates `0600` with parent `0700`,
  tightens a wider pre-existing mode on POSIX, refuses an empty file
  rather than regenerating silently (`token.ts:30-79`) — matches the
  installed `600`/`700` observed. Token entropy: 32 random bytes,
  base64url (44 chars incl. newline — matches the installed file size;
  content never read).
- **Bootstrap:** single-use, replaced on each mint, hashed session id in
  store, `HttpOnly; SameSite=Strict; Path=/` cookie, 401 guidance page
  with `default-src 'none'` and no token echo (`api.ts:1339-1358`).
  `ui-url.txt` and `livedata.json` are written `0o600` (`serve.ts:4621-4623`).

Residual considerations (not findings): any local process running as
`sadi` that can read the `600` token already owns the account — loopback
admission correctly assumes the OS user boundary, it does not try to
defeat same-user malware. DNS-rebinding is handled by exact-authority
Host matching (`api.ts:1035`), the right control.

### F-07 — **FYI / no defect:** redaction covers logs, API bodies, SSE and plugin output

**Boundary:** output → logs/SSE/callers. **STRIDE:** Information disclosure.

One shared redactor (ADR-033, `log/redactor.ts:1-45`): exact-match
registered secrets first (longest-first), then built-in shapes
(private-key blocks, `Authorization: Bearer`, `sk-…`, GitHub/Slack/AWS
tokens). Applied at: the JSON logger (values *and* keys, `logger.ts:103-179`),
API envelope/body writes and SSE frames (`api.ts:803-806`, every
`writeJson`/`writeEnvelope` takes the redactor), vault request fields
(`secret`/`passphrase` registered before use, `api.ts:1118-1123`),
plugin host RPC results and error text (`plugins/host.ts:222-280`), and
knowledge indexing (redacted before storage). The installed
`controller.jsonl` (2 lines) and `serve.log` (3 lines) contain no secret
material — consistent.

Limits (honest): shape-based redaction cannot catch an arbitrary novel
secret format; the registered-secret set is only as complete as callers'
registration discipline. The vault path registers correctly; a future
endpoint accepting a new secret-shaped field must do the same. Recommend
keeping the `leak-guard` test as the regression pin.

### F-08 — **FYI / no defect:** vault locked/bad-cred behaviour verified (18/18)

**Boundary:** vault backends → secrets at rest. **STRIDE:** Information
disclosure, Tampering.

Already evidenced by
[`vault-failure-matrix-2026-12-13/REPORT.md`](../vault-failure-matrix-2026-12-13/REPORT.md)
(baseline `3313248`, unchanged in substance at `f9afcdf`): locked store
refuses `get`/`put` and writes nothing; empty passphrase never silently
downgrades; wrong passphrase fails GCM authentication
(`vault/crypto.ts:45-65`, AES-256-GCM + scrypt N=16384) and surfaces as a
secret-free `VaultError`; corrupt `.enc` entries refuse cleanly;
secret-service outage post-detection refuses all ops; HTTP maps locked
to `503 unavailable` with no secret echoed; CLI without a controller
exits 4. Encrypted-file fallback writes `0600` files under a `0700` dir
(`backends.ts:257-291`) and warns it is *"weaker than the OS keychain"*.
Detection (`detect.ts:34-55`): Linux `secret-tool` → encrypted-file
fallback (passphrase from `DEVWEFT_VAULT_PASSPHRASE` env, never a file)
→ `unavailable` (refuses everything, `backends.ts:294-306`).

Honest limits carried over: macOS Keychain / Windows DPAPI locked cells
are CI-only (`sandbox-os` job); this host has no `secret-tool`. Nothing
in the installed prefix exercises the vault yet (no `vault/` dir under
`devweft-home/data`) — the code path is sound; the prefix simply has no
keys.

### F-09 — **FYI / no defect:** skill/plugin intake trust model is quarantine-first

**Boundary:** untrusted skill/plugin trees → agent skill paths.
**STRIDE:** Tampering, Elevation.

- **Skills:** `landSkill` copies into `<data>/quarantine/<intake-id>/`
  (outside every agent path), recreating symlinks without following them,
  under entry/total caps (10k entries / 100 MiB defaults), aborting and
  removing the partial tree on breach or if the destination lies inside
  the source (`intake.ts:86-92`); dirs `0700` (`mkdir0700`). Inspection
  reads only — never executes, imports or evaluates — and inventories
  symlinks, executables, binaries, install scripts (`setup.py`,
  `install.sh/ps1`) and npm lifecycle hooks (`preinstall`/`install`/
  `postinstall`/`prepare`) (`inspect.ts:1-16`). Nothing runs from
  quarantine; landing requires the controller (single writer, ADR-017).
- **Plugins:** manifest capabilities are validated before approval —
  `paths.read/write` must be absolute without `..`, origins must be
  http(s)/ws(s) without wildcards, memory/time bounded
  (`manifest.ts:175-218`). Declared origins trigger a mandatory
  full-network acknowledgement (DevWeft cannot restrict traffic to the
  declared origins — stated honestly at approval,
  `plugins/intake.ts:97-137`). The running plugin gets an empty env
  *"by construction"* — no controller secret, token or store handle
  (`plugins/host.ts:136-153`) — and only its declared paths/origins/
  limits reach the sandbox.
- **Trust statement:** intake trusts the *human approver*, not the tree.
  Findings are advisory; approval is local-only and explicit. This is the
  correct posture for ADR-024/DW-012. Residual risk is inherent: an
  approved plugin runs code — the sandbox (F-01's hole aside) and env
  isolation are the containment, and they are the right controls.

### F-10 — **FYI / no defect:** path traversal on project roots and UI serving

**Boundary:** request/project-derived paths → filesystem. **STRIDE:**
Tampering, Information disclosure.

- **UI assets:** `resolveUiPath` decodes, rejects backslash/NUL/`..`
  segments, and proves containment under the resolved dist root
  (`api.ts:827-842`); the embedded-asset resolver mirrors the same rules
  against the key set, never a filesystem path (`api.ts:915-930`).
  Traversal answers the 404 envelope (no existence oracle); traversal
  tests exist for both paths (`web-ui.test.ts:133,405`).
- **Project roots:** knowledge/onboarding reads are confined —
  `isPathInside` (realpath-compared, `skills/inspect.ts:364-367`) gates
  quarantine verification (`intake.ts:196`), onboarding refuses
  symlinked spec files and `../` paths outside the project root
  (`onboarding.ts:236`, test at `onboarding.test.ts:406`), and the
  knowledge indexfile rejects project ids that escape the data root
  (`indexfile.ts:41`, test `indexfile.test.ts:139`).
- **Sandbox mounts:** L2 sealed mounts that cover home are excluded
  after realpath resolution (`sandbox/index.ts:139-168`) — a broad
  caller-supplied path cannot re-expose home inside a sealed run. (L1
  honours caller mounts by design; the F-01 hole is about *writable*
  mounts containing host-exec subpaths, a different axis.)

### F-11 — **FYI:** SEA asset embed (binary-alone UI) — trusted correctly

The installed SEA serves the SPA from embedded assets (reinstall evidence
§5: `GET /` 200, `<title>DevWeft</title>`, byte-identical hashed assets,
no `index.html` beside the binary). Security-relevant facts verified in
source: embedded serving sits behind the same `admit()` gate (read scope,
before any asset existence is revealed, `api.ts:1363-1400`); an on-disk
dist wins over the embedded set (source installs unaffected); strict CSP
(`default-src 'self'` …, `api.ts:810`), `nosniff`, `no-cache` for HTML,
immutable caching only for hashed assets. The embed set is exactly the
manifested build output — no dynamic inclusion. Upload/SSRF surfaces do
not exist in this path. **No finding.**

## 4. Trust-boundary map (summary)

| Boundary | Control (verified) | Residual |
|---|---|---|
| HTTP → controller | loopback bind (throws otherwise), Host/Origin/credential/scope `admit()`, constant-time compare | same-user processes are inside the OS boundary by design |
| Bootstrap → session cookie | single-use token, hashed sid, HttpOnly+Strict | `ui-url.txt` is `600` — correct |
| Sandbox → host bins | TE read-only bind (fixed); **OpenCode cache bins unprotected (F-01)** | **Critical — OA-20** |
| Vault → secrets at rest | AES-256-GCM/scrypt, locked refuses, `600` files, env passphrase only | macOS/Windows locked cells CI-only |
| Intake → agent paths | quarantine, no symlink follow, caps, read-only inspection, explicit approval, empty plugin env | approved plugins run code (by design) |
| Paths → filesystem | realpath containment, `..`/backslash/NUL refusal, 404-not-oracle | — |
| Output → logs/SSE | one redactor, registered secrets + shapes, keys redacted too | novel secret shapes need registration discipline |
| Prefix → code integrity | tarball+SBOM checksums verify; **SEA hash absent from prefix (F-04)**; unsigned (OA-9) | packaging hygiene |

## 5. Remediation roadmap (mapped to MASTER / OWNER-ACTIONS)

| # | Action | Owner/gate | Maps to |
|---|---|---|---|
| 1 | Release REVIEW `f7f40df3` (holder only), architect REVIEW of `dd376b4`+`7250371`, commit +53-line macOS test, green `sandbox-os (macos-latest)` at containing SHA, archive, merge, close #92/PR #97 | OA-20 → architect | MM-08, R-D01; unblocks Gate C |
| 2 | Tighten prefix modes (`750`/`700` bin, `640` serve.log) in the MM-17 install record + runbook | worker IMPL (docs) | MM-17, R-K01 |
| 3 | Log files `0o600` + mode test | worker IMPL (code+test, OpenSpec if behaviour change) | MM-19 |
| 4 | Ship SEA `SHA256SUMS` beside `bin/devweft` in the prefix; record verify command | worker IMPL (packaging) | MM-17 |
| 5 | Optional `strip` in `scripts/sea.ts` | architect decides | MM-17 |
| 6 | Code signing; SkillSpector/XERJ/Lightpanda/remote transports/keychain edges | **owner** | OA-9 |
| 7 | Release acceptance scenarios 8–10 (0.1), 1–4 (0.2), 6–7 (0.3), tagging | **owner** | OA-11/15/17, #29 |
| 8 | BLA | **Rejected — do not reopen without new evidence** | MM-19, Gate G |

Nothing above requires a new dependency, spend, or protected-setting
change; items 2–5 are routine under the continuous-development mandate
(item 1 is procedural, not technical — the merge is mechanically clean
per `merge-tree` dry-run in the reconcile findings).

## 6. Gaps, unknowns and honest limits

- **No live exercise this session.** The review `serve` (port 42957 per
  `serve.log`) was already stopped; no process was started to avoid
  touching shared state. Admission/token claims rest on source +
  prior live evidence (reinstall §4–5: 401 unauthenticated, 303+cookie,
  single-use bootstrap; vault matrix 18/18), each re-verified against
  `f9afcdf` source. A live re-run is a cheap follow-up if the architect
  wants it (disposable `DEVWEFT_HOME`, own-port only).
- **Missing named install record.** The task names
  `docs/research/evidence/user-local-install-2026-12-13/INSTALL-RECORD`;
  no such directory exists at `f9afcdf`. The shipped lineage is covered
  by the 2026-12-12 packaged-install and 2026-12-13 SEA-reinstall packs.
  If MM-17 creates a `user-local-install` pack, it should supersede —
  not duplicate — those records.
- **Prefix ≠ current foundation tip.** The installed SEA predates
  `f9afcdf` (release tarball built earlier; binary hash differs from the
  reinstall build). Findings about the *prefix* (modes, checksums) are
  about the artifact as found; findings about *source* are at `f9afcdf`.
  Rebuilding the prefix from `f9afcdf` belongs to R-K01/MM-17.
- **macOS/Windows cells** (Seatbelt protected-bin proof, Keychain/DPAPI
  locked behaviour, Windows L0 advisory-only) remain CI/out-of-host
  evidence; Linux results here are never presented as cross-platform proof.
- **`typecheck`/`lint` not run** in this evidence-only worktree (same
  documented limitation as the vault pack); the architect's integration
  gate owns them.

## 7. Verdict

The installed prefix and foundation source present **one Critical
(F-01, the known OA-20 sandbox hole — fix complete on branch, blocked
procedurally), three Required hygiene items (F-02 modes, F-03 log mode,
F-04 SEA checksum custody), one Optional (F-05 strip), and six verified-
no-defect boundaries (F-06…F-11)**. Loopback admission, token custody,
vault failure behaviour, intake quarantine, path containment, redaction
and the SEA embed are sound and consistent with ADR-017/018/019/022/024/
027/033/041. **BLA stays Rejected.** Gate G (Security) can record:
*baseline review complete; F-01 remediation (OA-20) and F-02…F-04 hygiene
items open; no other security blocker found.* No release is accepted by
this review — OA-11/15/17 and #29 remain owner-held.
