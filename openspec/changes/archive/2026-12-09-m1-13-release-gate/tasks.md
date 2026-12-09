## Implementation

- [x] 1.1 `scripts/release.test.ts` (tests first):
  - a fixture lockfile with three bundled components gives notices and an SBOM with each listed once;
  - a component missing from the notices fails, naming it;
  - an SBOM with an extra component fails the gate, naming it;
  - the same input gives byte-identical output;
  - no lockfile and no external dependencies gives an empty bundled list;
  - external dependencies without a lockfile fail;
  - the `SHA256SUMS` format is correct and sorted.
- [x] 1.2 `scripts/release.ts`: `collect`, `renderNotices`, `renderSbom`, `compare`, `checksums`, plus a CLI with `check` and `build <out>`. Use only the Node standard library and run `npm pack` with argument arrays.
- [x] 1.3 Generate and commit `THIRD-PARTY-NOTICES.md` at the repository root. Add it to the `files` of `packages/devweft/package.json` by copying it at pack time, or reference it from the package.
- [x] 1.4 `devweft about --licences` in `packages/devweft/src/cli/`, with tests: two fixture entries listed; an empty file gives the "none bundled" message; `--json` gives an array.
- [x] 1.5 `docs/operations/RELEASE-0.1-RUNBOOK.md`: gate commands (`npm run check`, `openspec validate --all --strict`, `node scripts/release.ts check`, `node scripts/release.ts build <out>`), then scenarios 8, 9 and 10 with exact steps and the evidence to attach to #29.
- [x] 1.6 Add `"release:check": "node scripts/release.ts check"` to the root `package.json` scripts.

## Checks

- [x] 2.1 `npm run check`, `node scripts/release.ts check` and `openspec validate m1-13-release-gate --strict` pass.
- [x] 2.2 Independent architect review on the integration baseline, then archive and update the status files.
