## Decisions

- **Component source.** If `package-lock.json` exists, the bundled components are its `node_modules/*` entries that are not dev-only (`dev !== true`). Without a lockfile, a workspace with no external `dependencies` bundles nothing. A workspace that declares external dependencies without a lockfile fails the gate: it would be an undetectable tree. M1 has zero runtime dependencies, so the notices file states that and the SBOM lists only the root `devweft` component.
- **SBOM format.** CycloneDX 1.6 JSON with `bomFormat`, `specVersion`, `metadata.component` (devweft and its version) and `components` (name, version, `licenses[].license.id`, `purl`). The timestamp and serial number are omitted so that the same tree gives the same bytes.
- **Comparison.** Notices and SBOM are compared as sets of `name@version`. A difference lists each unmatched entry and exits 1.
- **Checksums.** `SHA256SUMS` uses the `sha256sum` format (`<hex>  <file>`), sorted by file name, and covers the tarball and the SBOM.
- **CLI.** `devweft about --licences` reads `THIRD-PARTY-NOTICES.md` shipped in the package, parses the table rows, and prints `name version licence` lines, or a single `--json` array. If there are no entries it prints "No third-party components are bundled." and exits 0.
- **Runbook.** Scenarios 8, 9 and 10 run on the integrated `docs/foundation` build with `devweft serve`, a scratch repository, a fake or approved free runner, and bounded validation (EXECUTION scenario 10). The owner records the evidence in #29.
