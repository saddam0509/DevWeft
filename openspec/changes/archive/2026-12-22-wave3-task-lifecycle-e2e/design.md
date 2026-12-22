## Context

Workers run in the L1 sandbox with a private `/tmp` and home, so stand-ins
cannot share files. Proof comes from controller events, CLI `--json` output
and git state.

## Decisions

- The stand-in pipes one `tools/call task_complete` into
  `$DEVWEFT_MCP_SERVER`; a clean exit without it is worker loss.
- It commits its argv, so git shows that review notes reached the prompt.
- D03 uses `maxWorkers: 1` with a long-running `busy` task, which keeps the
  other tasks observably `ready` without timing races.
- `integrate` has no CLI subcommand, so the test posts it to the loopback API,
  as the web UI does.

## Risks / Trade-offs

- A few fixed 3 s waits assert that nothing happens; a slower regression than
  that would be missed.
