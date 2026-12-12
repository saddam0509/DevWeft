# Release-gate refresh — evidence (2026-12-13)

**Task:** IMPL-AUDIT-06 «Release-gate output refresh report» (Agent Manager `7e90174d`).
**State: PASS for the automated gate; owner/tag/publish still open (see §7).**
**Skills applied: none** (report generation only, per task mandate — no skill loaded).
**Worker model:** `omniroute/coding-free-fallback`.

## Baseline (verified)

- Worktree reset hard to `origin/docs/foundation` before any work:
  `git reset --hard origin/docs/foundation` → HEAD
  `3e31d5eed48a4814753d9b8a4390341f444be9c8`
  («docs: reject BLA for SEA hardening; record assessment evidence»).
- `git status` clean at baseline; **no product source edited, no commit, no push,
  nothing tagged or published** in this task. Only this evidence file is written.
- This run supersedes the stale M1-13 / #29 gate notes (written against the
  `07b9bcc` tree in December's M1 phase): the bundled-component tree, the web
  build, and the SEA embed have all moved since, so the gate was re-run from
  scratch on the current `docs/foundation` tree.

## 1. Environment and prerequisites

```text
$ node --version            # default PATH node in this worktree
v24.21.0                    # ~/.nvm/versions/node/v24.21.0/bin/node
$ git rev-parse HEAD
3e31d5eed48a4814753d9b8a4390341f444be9c8
$ git status --porcelain=v1 -b
## am/impl-audit-06-gate-refresh...origin/main [ahead 563]   # clean, nothing tracked modified
$ npm ci --ignore-scripts   # per task allowance; installs into this worktree only
added 85 packages, and audited 89 packages in 2s
found 0 vulnerabilities
$ sha256sum package-lock.json
b3a55e1e705baa7e516a77aadd5e755db6c3513c130fcdc27eb0b777a60b39dc  package-lock.json
# identical to ~/Projects/DevWeft/package-lock.json at the same commit (3e31d5e),
# so the tree under test is exactly the integrated one.
```

`scripts/release.ts collect()` refuses to run without (a) every non-dev
lockfile package installed and (b) the web bundled-packages manifest, so the
web build is a hard prerequisite of the gate, not an optional extra:

```text
$ npm run web:build
vite v8.4.2 building client environment for production...
dist/index.html                           0.46 kB │ gzip:   0.29 kB
dist/assets/index-7XH7r3oj.css           35.05 kB │ gzip:   7.13 kB
dist/assets/measure-DcJuXnvF.js           2.84 kB │ gzip:   1.27 kB
dist/assets/drag-measure-D2tbN4pQ.js    14.65 kB │ gzip:   5.13 kB
dist/assets/layout-fetched-CCF6aW61.js  36.52 kB │ gzip:  11.63 kB
dist/assets/index-37eRyrat.js          609.58 kB │ gzip: 201.42 kB
✓ built in 443ms                        # exit 0
```

`packages/web/dist/` is git-ignored build output; it is not committed and is
not part of this task's diff.

## 2. Release gate — `node scripts/release.ts check`

```text
$ node scripts/release.ts check
release check: ok (54 bundled component(s), THIRD-PARTY-NOTICES.md fresh, SBOM matches)
exit:0
```

The check verifies, in one pass (`checkRelease`, ADR-028):

- the committed `THIRD-PARTY-NOTICES.md` is byte-identical to the notices
  regenerated from the installed lockfile tree (bundled set filtered by the
  Vite bundled-packages manifest for `packages/web`);
- every bundled licence passes the ADR-028 allowlist
  (MIT / Apache-2.0 / BSD / ISC / MPL-2.0) or a recorded owner exception —
  `docs/licensing/EXCEPTIONS.json` currently records **none** (`{"exceptions": []}`),
  and none was needed;
- the CycloneDX SBOM agrees component-for-component with the notices file.

## 3. Release build — `node scripts/release.ts build <out>`

Run into a scratch directory under `/tmp/opencode/` (never the repo, never
published):

```text
$ rm -rf /tmp/opencode/release-gate-06/build-out
$ node scripts/release.ts build /tmp/opencode/release-gate-06/build-out
SHA256SUMS
devweft-0.1.0.tgz
sbom.cdx.json
3191f0fe2fead3217c4e3d85e523eaba109154cffc5c2d2655eabeb099d2f33b  devweft-0.1.0.tgz
3f85be3a23d199f73e1e38579c92616597f0bcbd8aae81dc5cfe551645115ee1  sbom.cdx.json
build-exit:0
```

Artefacts (`957,739`-byte tarball, unsigned, unpublished):

| File | Bytes | SHA-256 |
|---|---:|---|
| `devweft-0.1.0.tgz` | 957739 | `3191f0fe2fead3217c4e3d85e523eaba109154cffc5c2d2655eabeb099d2f33b` |
| `sbom.cdx.json` | 13412 | `3f85be3a23d199f73e1e38579c92616597f0bcbd8aae81dc5cfe551645115ee1` |
| `SHA256SUMS` | 164 | (lists the two above; `sha256sum` format, sorted) |

Determinism verified by a second build into `build-out-2`: identical
`SHA256SUMS` (both hashes reproduced exactly). The SBOM carries no timestamp
and no serial number by design (`serialNumber` and `metadata.timestamp`
absent), so the same tree yields identical bytes.

The tarball carries the notices file exactly once, byte-identical to the
committed copy:

```text
$ tar -tzf devweft-0.1.0.tgz | grep THIRD-PARTY
package/THIRD-PARTY-NOTICES.md
$ sha256sum THIRD-PARTY-NOTICES.md        # repo root
57ca7da2017939836c5aae483ef68a1f46b83aa7849c37039f4eedf5bacdb352
$ tar -xzOf devweft-0.1.0.tgz package/THIRD-PARTY-NOTICES.md | sha256sum
57ca7da2017939836c5aae483ef68a1f46b83aa7849c37039f4eedf5bacdb352   # identical
```

## 4. Counts: notices, SBOM, licences

| Measure | Count |
|---|---:|
| `THIRD-PARTY-NOTICES.md` total lines | 122 |
| Notices table rows (bundled components) | **54** |
| Unique `name@version` keys in notices | 53 (`ansi-styles` ships at both 6.2.3 and 7.0.0) |
| SBOM components (`sbom.cdx.json`, CycloneDX 1.6) | **54** |
| Components with a `purl` | 54 / 54 |
| SBOM root component | `devweft@0.1.0` (`type: application`) |
| Notices-carrying components (verbatim `##` sections) | 3: `es-toolkit`, `playwright-core`, `playwright` |
| Notices ↔ SBOM mismatches | **none** (both directions empty) |

Bundled licences (ADR-028 allowlist; `%` corrected after an expression is
expanded in the SBOM — see note):

| Licence | Components |
|---|---:|
| MIT | 48 |
| Apache-2.0 | 2 (`playwright`, `playwright-core` 1.65.2) |
| ISC | 2 (`lucide-react`, `signal-exit`) |
| BSD-2-Clause | 1 (`entities`) |
| `(MIT OR CC0-1.0)` | 1 (`type-fest` 5.10.0) |
| **Total** | **54** |

Note on the SBOM rendering of `type-fest`: the notices file records the
lockfile expression `(MIT OR CC0-1.0)`; the SBOM renders it as a CycloneDX
`{"license": {"expression": "(MIT OR CC0-1.0)"}}` entry, which the gate's
SPDX evaluator passes via the `OR` branch (MIT is allowed). No component
relies on an owner exception.

## 5. Full gate suite from `RELEASE-0.1-RUNBOOK.md`

The runbook's four gate commands were all re-run on this tree:

```text
$ node scripts/check-boundaries.ts        # (npm run check, part 1)
boundary check: ok                          # exit 0

$ npm test                                # (npm run check, part 2)
ℹ tests 2065
ℹ pass 2037
ℹ fail 0
ℹ skipped 28
ℹ duration_ms 118374.26125                # exit 0

$ openspec validate --all --strict
✓ spec/third-party-transparency
... (45 items)
Totals: 45 passed, 0 failed (45 items)     # exit 0 (OpenSpec 1.16.1)

$ node scripts/release.ts check           # §2 above — exit 0
$ node scripts/release.ts build <out>     # §3 above — exit 0
```

Targeted gate-related suites (release / SBOM / SEA), for the record:

```text
$ node --test scripts/release.test.ts scripts/sea.test.ts scripts/sbom.test.ts
ℹ tests 59
ℹ pass 56
ℹ fail 0
ℹ skipped 3     # SEA end-to-end cases need a Node 26 binary on PATH (see §6);
                # they skip cleanly under the default Node 24 and were proven
                # separately by the SEA-RETEST evidence.
```

`npm run check` as a single command is exactly `check-boundaries.ts && npm test`
(package.json), so the two runs above are that command split for readable
evidence; both halves exited 0.

## 6. SEA notices embed — still present, unchanged

Task step 2 asked to confirm the packaged notices embed. Verified in source
on this HEAD, and unchanged since the retest:

- `scripts/sea.ts:40-42` — `SEA_NOTICES_REL = 'THIRD-PARTY-NOTICES.md'`,
  `SEA_NOTICES_ASSET_KEY = 'THIRD-PARTY-NOTICES.md'`; `noticesAssetFor()`
  (lines 135–139) maps the repo-root notices file into the sea-config
  `assets` dictionary, and `buildSea()` **refuses to write any artefact**
  when the file is missing (lines 227–230).
- `packages/devweft/src/cli/notices-sea.ts:13,27-36` — the runtime adapter:
  `embeddedNoticesText()` reads the `THIRD-PARTY-NOTICES.md` asset via
  `node:sea` `getAsset()` when `isSea()`, returning `undefined` in
  source/npm runs so the filesystem path stays authoritative there.
- Precedence is shared: `readNoticesText()` (`cli/about.ts:65-77`) tries
  injected text → embedded asset → filesystem, and returns `null` only when
  no source yields text (CLI exit 1 / API 501, never a fabricated list).
  Both `devweft about --licences` and the serve licences seam
  (`cli/serve.ts:4589-4596`, feeding `GET /v1/about/licences`) go through it.
- `git diff d551b87 HEAD -- scripts/sea.ts …/notices-sea.ts …/about.ts
  THIRD-PARTY-NOTICES.md scripts/release.ts scripts/sbom.ts` is **empty**:
  embed and gate sources are byte-identical to the tree the SEA retest
  proved, and the tarball above ships the same notices file.

Prior packaged-binary proof (cited, not re-run — rebuilding a Node 26 SEA
binary is out of this task's read-only-evidence scope):
`docs/research/evidence/sea-notices-retest-2026-12-13/REPORT.md` — SEA built
at `d551b87` with Node v26.15.0 (155,697,568 bytes, unsigned); the bare
binary alone in an empty directory returned **54** real licence entries from
`about --licences` (exit 0, and 54 objects under `--json`) and **54** entries
from live `GET /v1/about/licences` (HTTP 200).

Source-mode licence views re-run here agree exactly:

```text
$ node packages/devweft/src/main.ts about --licences
exit:0  → 54 lines
@alcalzone/ansi-tokenize 0.3.2 MIT
ansi-escapes 7.3.0 MIT
...
yoga-layout 3.2.1 MIT

$ node packages/devweft/src/main.ts about --licences --json
json-exit:0  → 54 objects
{"name":"@alcalzone/ansi-tokenize","version":"0.3.2","license":"MIT"} … {"name":"yoga-layout","version":"3.2.1","license":"MIT"}
$ node packages/devweft/src/main.ts --version
devweft 0.1.0      # exit 0
```

## 7. What still requires the owner (#29)

This refresh proves the **automated** gate only. Per
`docs/operations/RELEASE-0.1-RUNBOOK.md` and `docs/operations/OWNER-ACTIONS.md`
(OA-11), the following remain owner-held and were **not** done here:

1. **Owner acceptance scenarios 8, 9 and 10** (EXECUTION.md) against the
   integrated build — main/target branch unchanged until human approval,
   restart reconciliation, and a real development task with bounded
   validation. Evidence is to be attached to GitHub #29 by the owner.
2. **Tagging the release** (e.g. `v0.1.0`) — no agent tags. Confirmed:
   `git tag --points-at HEAD` is empty on `3e31d5e` and no `v0.*` tag exists
   in this checkout.
3. **Publishing the artefacts** built from `release.ts build <out>` — no
   agent publishes or signs (code signing is owner-held, OA-9). The
   tarball and SBOM in §3 were built into `/tmp` scratch only and are not
   release artefacts until the owner accepts them.
4. #29 was **not** edited or marked accepted by this task, per mandate.

The automated gate being green does not by itself close OA-11/OA-15/OA-17;
those stay open until the owner runs the scenarios and tags.

## Result

| Check | Result |
|---|---|
| HEAD == `origin/docs/foundation` (`3e31d5e`) | yes |
| `npm ci --ignore-scripts` (85 packages, 0 vulnerabilities) | exit 0 |
| `npm run web:build` (prerequisite manifest produced) | exit 0 |
| `node scripts/release.ts check` | **ok — 54 bundled components, notices fresh, SBOM matches (exit 0)** |
| `node scripts/release.ts build` (tarball + SBOM + SHA256SUMS, ×2 identical) | exit 0 |
| `node scripts/check-boundaries.ts` | ok (exit 0) |
| `npm test` | 2065 tests, 2037 pass, 0 fail, 28 skipped (exit 0) |
| `openspec validate --all --strict` | 45 passed, 0 failed (exit 0) |
| `about --licences` / `--json` (source) | exit 0, 54 entries each |
| SEA notices embed in source; unchanged since `d551b87` | yes (diff empty) |
| SEA bare-binary licences (prior retest evidence) | 54 entries, HTTP 200 — PASS |
| Tag / publish / #29 edit | **none — owner-held, still open** |

**Conclusion: the release gate is green on current `docs/foundation`
(`3e31d5e`) with 54 bundled components, a fresh notices file and a matching
deterministic SBOM. Nothing was tagged, published or committed; the owner
steps in §7 (scenarios 8–10, tag, publish) remain the only path to closing
#29 / OA-11.**

## Hygiene

- No secrets, credentials or private paths beyond `/tmp` scratch roots are
  recorded. No network calls were made by the gate itself (`release.ts` is
  stdlib-only and offline; `npm ci` fetched the locked tree only).
- No product files were modified: `git status` shows only this new evidence
  directory as untracked. `node_modules/` and `packages/web/dist/` are
  git-ignored build/install output from the prerequisite steps above.
