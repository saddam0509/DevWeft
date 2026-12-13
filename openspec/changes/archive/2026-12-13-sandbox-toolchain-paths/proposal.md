## Why

In the first real OpenCode run (2026-12-13), the agent could not run the project's tests inside L1. The sandbox hides home, and the owner's `node` and `npm` come from nvm under home, so `npm test` failed with "node: command not found". The agent then searched the machine and ran the tests with a Node.js bundled inside an unrelated desktop app. Every user with a home-installed toolchain (nvm, pyenv, rustup, SDKs) hits this, and an agent hunting for random binaries is unsafe.

## What Changes

- **New user-only setting `sandboxToolchainPaths`:** absolute folders bound read-only at L1/L2. A repository config can never set or widen it.
- **Validation:** each entry must exist and be a folder, and must not be home or an ancestor of home (a symlink to home counts as home). Any bad entry refuses the start, before any per-attempt state is created.
- **`devweft doctor`:** a `toolchain (L1/L2)` block lists the configured folders and suggests home-installed project tools found on PATH (node, python, cargo, go, java…), as a ready-made `devweft config set` command. It suggests a tool root (such as an nvm version folder) only when that is at least three levels below home; otherwise it suggests only the tool's own folder. It never auto-exposes anything.

## Impact

- `execution/index.ts`, `cli/serve.ts`, `cli/doctor.ts`, `config/schema.ts`; tests in `l1-paths.test.ts` (real bubblewrap) and `doctor.test.ts`; `FIRST-10-MINUTES.md`.
- Register R-L03 (new); Gate C; ADR-022 (home hidden by default; this is explicit owner opt-in).
