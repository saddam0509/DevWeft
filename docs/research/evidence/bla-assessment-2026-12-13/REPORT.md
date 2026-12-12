# BLA (qybaihe/bla) assessment for optional DevWeft SEA hardening

**Task:** Agent Manager `a1c30da5` (IMPL BLA-ASSESS) — technical + security assessment of https://github.com/qybaihe/bla (Blind LLM Agents) for optional build-time hardening of DevWeft SEA artifacts.
**Verdict:** **Reject** — not eligible for optional integration; no clear safe build-time benefit for open-source SEA; conflicts with standing constraints.

**Date:** 2026-12-13 · **Assessment basis:** read-only clone into `/tmp/opencode/bla-inspect-2026-12-13` only (never vendored into DevWeft); baseline `docs/foundation` HEAD `ef7a1db` == `origin/docs/foundation` on branch `am/bla-assess`; DevWeft SEA build `scripts/sea.ts` read via local graphify (read-only, no graph rewrite).

---

## Verdict

**Reject.**

Do not add `bla-agents` as a dependency, do not harden DevWeft build output with BLA, and do not open an OpenSpec change or technology-register entry for optional BLA integration. The assessment finds:

1. **Forbidden runtime hooks ship by default.** BLA's JS AST shield emits a runtime-deception snippet that detects `--inspect`, Node Inspector (`node:inspector.url()`), Chromium/CDP, Playwright, Puppeteer, Frida and `navigator.webdriver` at *every* intensity, including `stealth` (verified in hardened output, lines 771–781 and 1282 of `.bla-hardened-balanced/dist/main.js`; `enableRuntimeShield !== false` default in `src/shields/javascript/ast-shield.ts:3815`). DevWeft prohibits anti-debugger/WebDriver/telemetry. BLA's `self-seal` mode *hard-fails* under `--inspect` with `Error: integrity check failed` (exit 1) — directly breaking DevWeft QA/support debugging.
2. **No Node SEA support whatsoever.** BLA has zero references to `sea`, `--experimental-sea-config`, `--build-sea` or `postject` anywhere in `src/` or docs. Its "native binary" path (`src/shields/formats/native.ts`) weaves ELF/Mach-O/PE format sections — it cannot harden a Node `--build-sea` single executable, and DevWeft's SEA pipeline (`scripts/sea.ts`: Vite bundle `minify:false`, Node 26 `--build-sea`, embedded `THIRD-PARTY-NOTICES.md`, checksums) is already complete and owner-approved (ADR-016/020/023/028; SEA-RETEST passed 2026-12-13, 54 licence entries).
3. **No clear benefit for open-source SEA.** BLA itself states no client-side protection guarantees secrecy against a determined analyst, and DevWeft's SEA artifacts are open-source (MIT) with full source public on GitHub; SEA targets local install, not secret concealment. Shipping BLA's deception decoys (simulated TEE/SGX attestation manifests, honey source maps) inside an open-source binary also conflicts with DevWeft's third-party-transparency contract (notices file lists *every* bundled component exactly once; `about --licences` must match).
4. **Reproducibility conflict.** BLA mints a per-project random seed persisted in `.blarc`/config unless pinned; DevWeft release artefacts are deterministic and checksummed (ADR-028 `scripts/release.ts` `checkRelease`, `SEA_SHA256SUMS_NAME`). Deterministic builds require pinning `--seed` on every rebuild — an extra, unapproved build step with no offsetting benefit.
5. **Policy violations.** Task body: "Do NOT enable in main build. Do NOT install as runtime dependency. No anti-debugger/WebDriver/telemetry." BLA harden `--apply` overwrites build output in place (originals kept only for `--restore`), which is a build-pipeline change, not evidence-only research.

A scoped, offline **`bla-readonly` source-map exposure audit** (separate MIT package, no runtime deps, no writes, no network) could be revisited later as a read-only evidence-gathering tool if the owner wants it — but that is not BLA hardening, is not requested here, and requires a separate owner decision.

---

## Scope and method

- Clone: `https://github.com/qybaihe/bla` read-only, depth 50, into `/tmp/opencode/bla-inspect-2026-12-13` (disposable, outside DevWeft; not vendored).
- Pin verified: working tree `f39f557` == annotated tag `v3.10.5` (commit `f39f557 chore(release): bla-agents v3.10.5`, 2026-12-12); `git diff v3.10.5..HEAD` empty; `HEAD` and tag are mutual ancestors. Subject line, SHA and date all match.
- Build: `npm ci --ignore-scripts` + `npm run build` (tsc, make-executable, link-self-bin) — exit 0, `dist/cli.js` reports `3.10.5`.
- Dry-run: `bla harden . --dry-run` — zero writes (`nothing written`, `.bla-hardened` absent), exit 0.
- Apply (disposable synthetic fixture, 845 B ESM CLI + `node:sqlite` store, never DevWeft source):
  - `balanced`: 845 B → 101 KB (120×), score 92, equivalence OK
  - `bankrupt`: 845 B → 363 KB (429×), score 92, equivalence OK
  - `stealth`: 845 B → 69 KB (81×), score 92, equivalence OK
  - `balanced --self-seal`: 845 B → 112 KB (132×), score 93; **fails exit 1 under `node --inspect`** ("integrity check failed"); normal run equivalence OK
  - Startup delta on this scale: noise (~30–43 ms total process); not a meaningful regression signal but no benefit either.
- Hardened output contains detector strings (`frida`, `playwright`, `__puppeteer`, `navigator.webdriver`, `--inspect`, `inspector`, `cdp`) and decoy telemetry-shaped functions (`_flushTelemetryBufferQuotaS`); `fetch()` decoy routes appear inside an opaque-predicate-guarded, never-called function (inert, but network-shaped code lands in output).
- Skills applied: **graphify** (read-only queries against the existing local DevWeft graph for SEA packaging / third-party-transparency context; no graph rewrite, per DevWeft rules workers never commit `graphify-out/`); **none other required** per task body. No Context7 lookup needed (all facts from the BLA checkout and local DevWeft source/specs).

---

## Evidence inventory

### Licence
- `LICENSE` (read from the clone): **MIT**, Copyright 2026 BLA Contributors — matches `package.json` `"license": "MIT"`. Verified against the actual file, not just the README claim.
- `bla-readonly` subpackage (separate MIT package, `packages/bla-readonly`): MIT, no runtime deps, no install hooks.
- Register row `docs/technology-register/REGISTER.md` already lists BLA as "Specialist security | Optional | MIT per README | Software protection; specialised, authorised only" — licence label now confirmed accurate against the actual LICENSE file.
- No licence file missing/undetectable; passes DevWeft ADR-028 allowlist (MIT).

### Dependencies / engines
- Runtime deps: `@babel/generator`, `@babel/parser`, `@babel/traverse`, `@babel/types` (^8.1.0) only. DevDeps: rollup, tsx, typescript, vitest + @types/node ^25.9.12.
- Engines: Node `^22.23.4 || >=24.0.0`. DevWeft target for SEA is Node 26 LTS (`SEA_MIN_NODE_MAJOR = 26`, `scripts/sea.ts:35`); BLA runs on Node 24/26 — engine compatible.
- No Sea/postject dependency. No `postject` anywhere in the repo.

### Maintenance
- Release cadence active: tags `bla-agents-3.8.x` → `3.9.x` → `3.10.x`, latest `3.10.5` on 2026-12-12; weekly-ish cadence visible in CHANGELOG/STATE.md.
- Tests: 390 test files under `tests/`; changelog claims 2,307 tests passing at 3.10.5.
- CI matrix `.github/workflows/ci.yml`: ubuntu/macos/windows, Node 22.23.4 and 24 (`node-version-file: .nvmrc` = 24).
- Dependabot for Babel/Rollup (`dependabot/npm_and_yarn/*` merges visible in log).
- npm publishing with provenance (`--provenance --access public`) in `.github/workflows/release.yml` — provenance available but not pinned to a reviewed commit by DevWeft policy.
- Supported versions: only latest minor line (3.10.x); 3.9.x and earlier unsupported (`SECURITY.md`).

### Formats (26 claimed)
JavaScript/TypeScript, Electron ASAR, WebAssembly, Python, SQLite, Safetensors, GGUF, native ELF/Mach-O/PE, Android DEX, .NET JVM, EVM, PCAP, GPU PTX, firmware UF2, archive ZIP, APK, IL2CPP, BEAM, plist, etc.
- **Notably absent:** Node.js single-executable (SEA) / Node binary injection. No `sea`, `--experimental-sea`, `--build-sea`, `postject`.
- `src/shields/formats/sqlite.ts`: honey tables + opt-in `--sqlite-eval-trap` eval columns that break `PRAGMA integrity_check`, `VACUUM`, dump/restore by design (stock honey tables stay usable). DevWeft uses `node:sqlite` (`src/core/sqlite-runtime.ts`, ADR-017 durable store) — enabling BLA SQLite traps would corrupt DevWeft's own store verification.

### Anti-RE vs reproducibility / debug / Playwright
- Runtime deception snippet (`src/shields/runtime/runtime-shield.ts`) classified `"decorative-deception-signal"`; `revokesDebuggerAttach: false`, `protectsClientPlaintextSecrets: false`.
- Detects at runtime: `process.getBuiltinModule("node:inspector").url()`, `--inspect`, `--remote-debugging`, `__playwright`, `__puppeteer_evaluation_script__`, `frida`, `_frida_`, `navigator.webdriver`.
- `self-seal` hard-fails under `--inspect`/`NODE_OPTIONS=--require/--import/-r` unless `--self-seal-allow-inspector` (opt-out). Verified exit 1.
- Bundler plugin (`blaVitePlugin`/`blaRollupPlugin`, `src/bundler/index.ts`): `renderChunk` transform, `failBuildOnError:false` default (warn + ship unprotected), honey source maps default on.

### Open-source transparency tradeoffs
- BLA is itself MIT open-source with a public "Defensive Use Only" disclaimer; code is readable and reproducible. Its protections are deception/exhaustion, not cryptography ("no white-box cryptographic secrecy"; "does not stop every analyzer or raised-budget retry").
- DevWeft SEA already ships `THIRD-PARTY-NOTICES.md` embedded and `about --licences` (54 entries, SEA-RETEST passed 2026-12-13). Adding BLA decoy manifests/honey tables would add unlisted "components" to a binary whose transparency contract requires every bundled component listed exactly once.

### Size / startup / build measurement (disposable /tmp only)
| Variant | Size (from 845 B fixture) | Startup | Self-seal under --inspect |
|---|---|---|---|
| baseline | 845 B | ~30 ms | n/a |
| stealth | 69 KB (81×) | ~30 ms | detector present |
| balanced | 101 KB (120×) | ~30 ms | detector present |
| bankrupt | 363 KB (429×) | ~34 ms | detector present |
| balanced --self-seal | 112 KB (132×) | ~30 ms | **exit 1, integrity check failed** |

All hardened variants produced identical program output to baseline (`[{"id":"t1","title":"hello"}]` + sha256), so equivalence held on this fixture — but there is no offsetting benefit for open-source SEA, and DevWeft's SEA binary is already a 155.7 MB single executable (`/tmp/devweft-sea-reinstall-sadi/bin/devweft`) whose build is deterministic and checksummed.

---

## Skills applied

- **graphify** (read-only): queried the existing local DevWeft knowledge graph for SEA packaging (`scripts/sea.ts`, `SEA_MIN_NODE_MAJOR`, `about --licences`, 54 entries, third-party-transparency spec) before reading files — no graph rewrite, no `graphify-out/` commit, per DevWeft graphify rules.
- No other skills required by the task body; none loaded beyond graphify.

---

## Recommendation

**Reject** BLA for DevWeft SEA hardening. No OpenSpec change draft and no technology-register addition are made (evidence-only, per task preference). If the owner later wants a read-only source-map exposure audit of build output, evaluate `bla-readonly` separately as a stand-alone tool — not BLA hardening, not product enablement, and not part of this task.
