## Why
Coverage wave 6 found that `devweft task edit --depends-on` sent `dependsOn` as a bare string. The server forwards `dependsOn` only when it is an array, so the field was silently dropped and the edit reported success without changing dependencies.

## What Changes
- `task edit --depends-on a,b` sends `dependsOn: ["a","b"]`, split like `task plan --depends-on`; `--depends-on ""` sends `[]` and clears dependencies.

## Impact
`packages/devweft/src/cli/index.ts` (edit body), test in `task-lifecycle.test.ts`.
