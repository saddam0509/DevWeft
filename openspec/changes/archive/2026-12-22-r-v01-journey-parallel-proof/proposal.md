## Why
R-V01 (a044a999): `journey-e2e.test.ts` failed on docs/foundation. Its stand-in agents proved parallelism through a shared marker folder under /tmp, but workers now run in the L1 sandbox with a private /tmp and home (sandbox/index.ts `--tmpfs /tmp`), so each saw only its own marker and committed "alone". The sandbox is correct; the proof method was not. The assigned worker exhausted its recoveries without a fix (two debug lines only); the lead architect made this small test correction.

## What Changes
- The journey's parallel-worker proof uses the controller's own events: both first attempts launched before either exited. No file sharing between sandboxed workers.

## Impact
`packages/devweft/src/cli/journey-e2e.test.ts` only. No product code change.
