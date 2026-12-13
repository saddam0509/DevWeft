## Why

The first real OpenCode run (2026-12-13, free route `omniroute/coding-free-fallback`, scratch install) showed a sandbox escape. OpenCode 2.4.x `opencode run` sends the run to the user's background OpenCode service unless `--standalone` is passed. That service runs outside DevWeft's sandbox, so the agent's file tools read paths the sandbox hides:
- the controller data folder, including the one-time UI link with its token;
- the DevWeft repository.

The agent then used the user's global browser MCP to call the controller API with that token. A sandbox replay shows those paths are hidden inside the sandbox, so the tools ran outside it.

The sandbox also mounted the OpenCode state folder writable. That folder holds `service.json` (the service URL and password), so even a standalone agent could reach the service over the shared network on purpose.

## What Changes

- The shipped OpenCode definition always passes `--standalone`.
- A definition may list masked home files. At L1/L2, each one that exists is covered by an empty, owner-only, read-only file from the per-attempt private data folder. OpenCode masks `state/opencode/service.json`. If the file exists but cannot be masked, the start is refused.

## Impact

- `packages/devweft/src/execution/index.ts`; tests in `execution.test.ts` and `l1-paths.test.ts` (real bubblewrap).
- Register R-M06 (new, P0 security); Gate C and Gate F; ADR-022 L1; ADR-042.
