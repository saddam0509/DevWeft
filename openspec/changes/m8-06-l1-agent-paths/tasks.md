# Tasks: M8-06 L1 agent paths (GitHub #80)

## 1. Specification

- [x] 1.1 Create change `m8-06-l1-agent-paths`: `proposal.md`, `design.md`,
  delta specs for `worker-sandbox` and `worker-execution`; verify with
  `openspec validate m8-06-l1-agent-paths --strict`

## 2. Execution: agent folders + launch paths (TDD)

- [x] 2.1 Failing-first: definition folder declarations (OpenCode
  read-only config + writable data/state/cache, absolute-XDG honoured,
  relative XDG ignored, missing folders skipped and never created) in
  `execution/execution.test.ts`
- [x] 2.2 `AgentCliDefinition` folder declarations + home-relative
  resolver in `execution/index.ts`; `agent-manager` definition declares
  its config folder in `execution/agentmanager/index.ts`
- [x] 2.3 Failing-first: launch-spec derivation (resolved agent
  executable realpath + directory bind, MCP runtime directory, program
  tree root or SEA file, under-home only) in `execution/execution.test.ts`
- [x] 2.4 Wire the resolved launch command and agent paths into the
  sandbox spec in `execution/index.ts` (launch wiring only in
  `cli/serve.ts` if needed)

## 3. Sandbox: L1 exposure, L2/L0 unchanged (TDD)

- [x] 3.1 Failing-first: real-bwrap L1 tests with a scratch HOME and a
  fake agent binary under it (starts at L1, reads config, writes data,
  cannot write config, cannot read a sibling `~/.ssh` secret, MCP
  command spawnable from inside L1) in `sandbox/sandbox.test.ts`
- [x] 3.2 Linux L1 binds after `--tmpfs <home>`; macOS Seatbelt allow
  rules for exactly the declared subpaths; L2 never grants agent
  folders (`excludeHomeCoveringMounts` stays); L0 unchanged, in
  `sandbox/index.ts`
- [x] 3.3 Seatbelt profile unit tests asserting the L1 allow rules and
  the L2 refusal in `sandbox/seatbelt.test.ts`; keep the existing
  sandbox suite green

## 4. Doctor: report agent paths L1 will expose

- [x] 4.1 Failing-first: `cli/doctor.test.ts` asserts the Sandbox levels
  section (text and `--json`) names the agent paths L1 will expose
- [x] 4.2 Render the agent-paths block (per definition, by name) in
  `cli/doctor.ts`

## 5. Gates

- [x] 5.1 `npx tsc --noEmit -p .` clean, `npm run check` green (also
  with `CI=true`), `openspec validate m8-06-l1-agent-paths --strict`
  green; record results here
  - Results (2026-12-10, worker): `npx tsc --noEmit -p .` exit 0;
    `npm run check` 1632 tests, 1610 pass / 0 fail / 22 skipped, also
    green with `CI=true`; `openspec validate m8-06-l1-agent-paths
    --strict` valid. New real-bwrap L1 test (scratch HOME) proves the
    agent under home starts, reads config, writes data, cannot write
    config, cannot read a sibling `~/.ssh` secret, and the MCP command
    spawns from inside L1.

## 6. Review

- [ ] Lead architect reviews, archives and updates status
