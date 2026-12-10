# Design

## Context

See proposal.md for motivation. ADR-016 (as amended by ADR-020) fixes the
distribution shape: the single executable embeds Node 26 LTS, is built with
`node --build-sea` and an ES module entry (`"mainFormat": "module"`), because
Node 24 SEA accepts only a CommonJS main script and Ink 8 needs top-level
`await`; the npm package (Node 24+) stays first-class as the fallback and the
only path for macOS x64. ADR-020's TUI gate already proved this shape on
Node 26.14.0 (`docs/research/evidence/tui-gate/`): a 393 KB ES module bundle
built into one executable in 3.2 s, run from an empty folder with no `PATH`
or `node_modules`.

Constraints: no new dependency without owner approval (ADR-028; the task
body repeats it); unsigned builds only (signing is owner-held, OA-9); tests
stay install-free (the living `repository-build` spec); CI uploads nothing.
Platforms (ADR-023): SEA on Linux (glibc, not Alpine/s390x), Windows and
macOS arm64 only; macOS x64 keeps the npm path with no SEA and no CI promise.

## Goals / Non-Goals

**Goals:**

- A deterministic `scripts/sea.ts` that builds the SEA from the `devweft`
  CLI entry, writes SHA-256 checksums beside the artefact, and is wired as
  `npm run sea`.
- A CI `sea` job on ubuntu-latest that builds with Node 26 and smoke-tests
  `<binary> --version` and `<binary> doctor --json`, uploading nothing.
- The SEA proven locally on Linux: build commands and outputs recorded here.
- Unsupported platforms and missing prerequisites fail cleanly, naming the
  npm fallback; the npm path is untouched.

**Non-Goals:**

- Code signing, uploading, publishing or tagging anything (OA-9; release
  process stays with `scripts/release.ts`).
- Embedding web UI assets or the optional Playwright engine in the SEA.
- Windows/macOS SEA builds in CI (documented as the ADR-023 path; CI-gating
  them is a later owner decision).
- Any change to `packages/devweft` runtime code.

## Decisions

1. **Injection: Node 26 built-in `--build-sea`; no `postject`.** The task
   allows `postject` only if it is already an approved dependency; it is not
   (no reference in any `package.json`, `docs/technology-register/`, ADR or
   CI). Node v24.21.0 exposes only `--experimental-sea-config` (blob
   generation) and rejects `--build-sea`; Node v26.15.0 exposes both, and
   `--build-sea <config>` performs blob generation **and** injection in one
   step — the flag is the documented Node 25+ replacement for the
   `postject` step (verified by the probe and the full build below). So no
   new dependency is needed and none is added. The script still runs
   `--experimental-sea-config` first (the task-named step), then
   `--build-sea` with the same config. If a future Node removes the built-in,
   adding `postject` needs owner approval (new dependency, ADR-028).
2. **Bundling: the already-approved Vite, not a new bundler.** The SEA main
   must be one self-contained ES module (a probe showed SEA rejects relative
   imports inside the blob with `ERR_UNKNOWN_BUILTIN_MODULE`), and
   `packages/devweft/src/main.ts` imports the whole CLI/TUI graph. Vite
   (devDependency of `@devweft/web`, ADR-019/ADR-028) bundles it exactly as
   the ADR-020 TUI gate did: `ssr`/`noExternal`, `inlineDynamicImports`,
   `format: 'es'`, `NODE_ENV=production`. The generated config imports Vite
   by absolute path so the temporary work directory needs no `node_modules`
   of its own. TypeScript sources are handled by Vite/esbuild directly, as
   the web build already does; no `tsc` emit step is added.
3. **Playwright stays external.** It is an optional dependency
   (`packages/devweft/package.json`) loaded only through the dynamic
   `import('playwright')` in `src/browser/playwright/driver.ts`, and the
   living sources forbid a static import. The bundle externalizes
   `playwright`/`playwright-core`; inside the SEA that import fails as it
   does on any uninstalled npm run, and the adapter already degrades
   honestly. Browser binaries were never going to fit a single executable.
4. **Runtime is Node 26; build Node must match.** Per ADR-020 the SEA embeds
   Node 26 LTS and "build and target Node binaries must match", so the job
   and the local build use a Node 26 binary. The script defaults to the
   running `process.execPath` and accepts `--node <binary>`; locally Node 26
   was used via `DEVWEFT_SEA_NODE` / `--node` while the test suite itself
   runs on Node 24. `--build-sea` with the running Node 24 binary fails
   loudly ("bad option"), which the script pre-checks and turns into an
   install-Node-26 message naming the npm fallback.
5. **Checksums in the release-gate format.** `SHA256SUMS` beside the binary
   uses `<sha256>  <name>` lines (the format `scripts/release.ts` writes,
   ADR-028), deterministic for a given artefact. The ~154 MB binary itself
   is gitignored build output (`dist/`), never committed.
6. **Unsigned, unuploaded.** Nothing in `scripts/sea.ts` signs, tags or
   uploads; the CI job has no upload step and the workflow's read-only
   `contents` permission is unchanged. Signing remains OA-9.

### Local evidence (this worktree, Linux x64)

Node versions checked with `node --help`:

- Node **v24.21.0** (the suite's runtime): `--experimental-sea-config` listed;
  `node --build-sea --help` → `node: bad option: --build-sea`.
- Node **v26.15.0** (nvm, this machine): both `--experimental-sea-config` and
  `--build-sea=...` listed ("Build a Node.js single executable application").

`postject`: not present in `package.json` / `packages/*/package.json` /
`docs/technology-register/REGISTER.md` / any ADR — not an approved
dependency, so it was not used (the task's stop condition does not trigger
because the built-in flag covers injection).

Build and smoke commands actually run:

```
$ node scripts/sea.ts --out /tmp/opencode/sea-test-out --node ~/.nvm/versions/node/v26.15.0/bin/node
sea: built devweft (154466688 bytes, unsigned) with Node v26.15.0
sea: checksums in SHA256SUMS

$ cat /tmp/opencode/sea-test-out/SHA256SUMS
346aff86477fbe21958dec752c436fa63c8f8e2cfa4ef820c6f3e3b8dfeda391  devweft
$ sha256sum /tmp/opencode/sea-test-out/devweft   # matches exactly

$ /tmp/opencode/sea-test-out/devweft --version   # prints usage, exit 0
$ /tmp/opencode/sea-test-out/devweft version     # devweft 0.1.0  (exit 0)
$ /tmp/opencode/sea-test-out/devweft doctor --json
{"supported":true,"paths":{"config":"/home/sadi/.config/devweft",…}}  (exit 0)

$ cd /tmp/opencode/sea-empty && env -i PATH=/usr/bin:/bin ./devweft version
devweft 0.1.0  (exit 0 — no node_modules, no inherited environment)
```

Note on `--version`: the CLI treats a bare `--version` as a help request
(`cli/index.ts` dispatches on the `version` subcommand; a global
`--version` prints usage and exits 0), so the CI smoke step uses it exactly
as the task specifies while the end-to-end test asserts the `version`
subcommand output. Both exit 0 inside the SEA.

Focused test run: `DEVWEFT_SEA_NODE=~/.nvm/versions/node/v26.15.0/bin/node
node --test scripts/sea.test.ts` → 8 pass, 0 fail (the end-to-end build test
took ~4.9 s). Without Vite or Node 26 it skips with a reason, keeping
`npm test` install-free.

## Alternatives considered

- **`postject` injection.** Rejected: not an approved dependency; adding it
  needs owner approval (ADR-028), and Node 26's built-in flag makes it
  unnecessary.
- **Raw TypeScript entry as the SEA main.** Rejected: SEA mains cannot
  import relative files from the blob, and the CLI graph is many files;
  bundling to one ES module is required (same finding as the ADR-020 gate).
- **A new bundler (esbuild/rollup/tsup).** Rejected: Vite is already
  approved and locked; a new tool is a new dependency for no benefit.
- **Node 24 SEA with a CommonJS entry.** Rejected by ADR-020 itself: Ink 8
  uses top-level `await`, so no CommonJS bundle exists.

## Open questions

- None blocking. Windows/macOS-arm64 SEA builds in CI, SEA signing (OA-9)
  and embedding web UI assets remain later, owner-gated work (ADR-023,
  ADR-019); the operations doc records them as such.

## Architect review (2026-12-10)

Reviewed the diff. No new dependency: Node 26's built-in `--build-sea` with the already-approved Vite bundle; postject is not used. The build calls processes with argument arrays only and uploads nothing; artefacts are unsigned (signing stays owner-held, OA-9) and written to `dist/`, which the worker added to `.gitignore` (outside its file list, accepted: it keeps the 154 MB artefact out of Git). npm stays the fallback. The CI `sea` job uses the already-pinned action SHAs. Reran: `tsc` 0 errors; `npm run check` (CI=true) 1427 pass / 0 fail / 5 skipped; `openspec validate --strict` valid; local `npm run sea` on Node v26.15.0 built a 154,502,672-byte binary; `devweft version` printed `devweft 0.1.0`; `doctor --json` exited 0; `sha256sum -c SHA256SUMS` passed.
