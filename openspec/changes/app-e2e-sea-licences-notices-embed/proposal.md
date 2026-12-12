# Proposal: packaged SEA carries THIRD-PARTY-NOTICES so About/licences work installed

## Why

E2E evidence `docs/research/evidence/app-e2e-2026-12-13/REPORT.md` (D2), fresh SEA from base `9603c6e`: web **About** shows "Request failed / write handler not wired" with HTTP 501 on `GET /v1/about/licences`, and CLI `devweft about --licences` exits 1 (`no THIRD-PARTY-NOTICES.md found in /tmp`). Both paths resolve the notices file from the filesystem relative to `import.meta.url` (`packages/devweft/src/cli/about.ts` `defaultNoticesDir`/`noticesPathFor`; `packages/devweft/src/cli/serve.ts` licences seam). The SEA build embeds only web-dist assets (`collectWebDistAssets` in `scripts/sea.ts`), so the packaged binary — the exact artefact a new user installs — can never find the file. The living `third-party-transparency` spec requires users to read notices through the CLI and the web About view; the npm/source layout satisfies it, the SEA does not. The 501 message also mislabels a missing-data read as "write handler not wired" (`packages/devweft/src/api/api.ts` `errorMessageFor('not-implemented')`).

## What Changes

- The SEA build SHALL embed `THIRD-PARTY-NOTICES.md` (repo-root copy used at pack time, same file the npm package ships) into the executable assets, under a stable key (e.g. `THIRD-PARTY-NOTICES.md`).
- In SEA execution, `devweft about --licences` and the serve licences seam SHALL read the embedded copy (via the existing SEA asset source used for the web UI) and return the same parsed entries; filesystem lookup stays first for source/npm runs.
- Missing notices in a non-SEA build keeps today's honest behaviour (CLI exit 1; API 501), but the API message for this read shall not claim a write handler is missing (wording fix in `errorMessageFor` call site or a dedicated code → message mapping, decided in design).
- No new dependency; no postject (Node `--build-sea` only, per ADR-016/020/023).

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- `third-party-transparency`: "Licence view on CLI and web UI" gains a packaged-executable scenario.
- `repository-build`: SEA embed requirement gains the notices file alongside web assets.

## Out of scope

- Changing the notices file content/format; SBOM generation; npm `files` list (already ships the copy at pack time).

## Traceability

- PRD: DW-001, DW-003, DW-022. ADR: ADR-016, ADR-019, ADR-020, ADR-023, ADR-028.
- Evidence: `docs/research/evidence/app-e2e-2026-12-13/` (`section-about.png`, `p2-about.png`).
- GitHub issue: none yet. Owner approval: none (build asset only; code signing remains OA-9, unsigned).
