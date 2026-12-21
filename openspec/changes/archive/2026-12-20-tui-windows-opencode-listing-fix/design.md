# Design

## Approach

Two edits to `packages/devweft/src/listing/listing.ts`:

1. `defaultRunner`: on Windows (`process.platform === 'win32'`), use `shell: true` and pass the bare binary name (`opencode`) instead of the resolved shim path, so `cmd.exe` resolves it via PATHEXT. On other platforms, keep `resolveBinary` and `shell: false`.

2. Remove the broken `opencode.cmd` retry in `createOpenCodeListing`, which hung and masked the real failure.

## Platform differences

- Windows: bare name + shell. Linux/macOS: resolved binary, no shell (unchanged).

## ADR references

- ADR-020 (Ink 8 TUI), ADR-023 (Linux/macOS/Windows considered), ADR-028 (no new dependency).