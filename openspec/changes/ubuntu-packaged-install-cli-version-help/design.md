# Design: packaged-install CLI bare `help` / `--version` forms

## Context

`packages/devweft/src/cli/index.ts`:

- `parseGlobal` lifts `--version` into the `help` boolean, so a bare
  `devweft --version` reaches `runCli` as `{ help: true, command: '' }`
  and prints the global `USAGE`. The later
  `command === '--version'` branch is dead for the bare form (the
  token is consumed by the parser and never becomes the command).
- The `command === 'help'` branch prints the global listing only when
  `--help` is also present; a bare `help` falls through to
  `usageError(io, 'missing command')`, exit 2 — contradicting its own
  comment.

## Decisions

- Treat a bare `--version` token (before any command word) as the
  version request, not help: `parseGlobal` records it separately and
  `runCli` answers with the same text/JSON as `devweft version`.
  `--json` before or after the flag keeps working because the global
  parser already lifts `--json`; `devweft --json --version` prints the
  JSON one-object form.
- Treat bare `help` (no target token) as the global-listing request:
  stdout usage, exit 0. Unknown targets keep today's behaviour
  (global listing, exit 0, via `printCommandHelp` fallback) — out of
  scope to change.
- No-arguments invocation stays a usage error (exit 2, usage on
  stderr): it is the only form that has never been a help request in
  this CLI, and existing tests/behaviour agree.
- `devweft version --help` / `-h` keep printing the per-command usage
  (the M9-03 fix); the version case checks help args first, unchanged.

## Alternatives considered

- Remove `--version` support entirely and change CI/docs to
  `version`. Rejected: `--version` is the documented packaged smoke
  form and the universal expectation from tooling that probes a fresh
  install; removing it would keep a pointless trap.
- Make bare `devweft` print help with exit 0. Rejected: larger
  behavioural change than the evidence requires; scripts rely on
  exit 2 for a missing command.

## Platforms

Parser-only change; identical on Linux, macOS and Windows (ADR-023).
No sandbox, path, or network surface.

## Risks

- A caller that (incorrectly) treated `devweft --version` help output
  as a version check would see different stdout. That caller was
  already broken — the help text contains no version string.
