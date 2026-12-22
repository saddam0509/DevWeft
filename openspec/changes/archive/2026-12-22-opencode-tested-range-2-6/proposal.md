## Why
Live M01 on build 8641b35: the first task finally leased (`eligible:omniroute/coding-free-fallback`) but the launch was refused: "agent CLI opencode version 2.6.6 is outside tested range >=2.4.0 <2.6.0". The owner's machine runs OpenCode 2.6.6.

## What Changes
- `opencodeDefinition().testedRange` becomes `>=2.4.0 <2.7.0`.

## Impact
`packages/devweft/src/execution/index.ts`, `execution.test.ts`. Evidence: `opencode run --help` (2.6.6) still offers `--standalone` (private server inside the sandbox), `--format json`, `--model`, `--title`; the live M01 run on the installed product is the end-to-end proof.
