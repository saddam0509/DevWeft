# ADR-042: TokenEconomizer and Elephant-Goldfish Model, in development and in the product

Status: Accepted 2026-12-11 by the owner. Request: "I want you to install the following plugins for this project as well as use them in actual devweft solution as well. https://github.com/microsoft/TokenEconomizer https://github.com/google/elephant-goldfish-model". Answers to the architect's questions: tool pruning "Propose only"; OpenCode "Yes, add it for OpenCode too"; product use "EGM review step", "Show TokenEconomizer savings" and "Detect and offer in setup". Extends [ADR-041](ADR-041-GUIDED-SETUP-AND-PREMIUM-UX.md) and [ADR-037](ADR-037-GRAPHIFY-AND-SKILLS.md).

## Context

DevWeft's mission is AI-driven development without paid subscriptions, so every wasted token matters, and DevWeft already asks for an independent review before work is accepted. Two open-source agent plugins address exactly these points:

- **[TokenEconomizer](https://github.com/microsoft/TokenEconomizer)** (Microsoft Research and UC Berkeley, MIT, Python 3.10+; reviewed at commit `7993da5`, 2026-11-30). It learns from earlier sessions in a repository and cuts waste in later ones through three mechanisms:
  - micro-skills (repository facts injected at session start);
  - tool pruning (unused tools left out through the agent's own settings);
  - a loop guard (a judge redirects a stuck turn and never stops it).

  The paper reports 18.4–30.9% lower mean cost on SWE-Bench across five agent–model combinations. It runs as hooks (SessionStart, UserPromptSubmit, PostToolUse, PostToolUseFailure, Stop, SessionEnd) calling a local Python dispatcher. State stays in `~/.tokeneconomizer`, its model calls go through the user's own agent and login, and it has no outside network use (the only HTTP is a loopback measuring server). Any failure leaves the session as if it were not installed.
- **[Elephant-Goldfish Model](https://github.com/google/elephant-goldfish-model)** (Google, Apache-2.0, plugin 0.2.0). Skills and ten reviewer agent definitions (zoom-out, structural, design critic, implementation readiness and others), with no hooks. "Goldfish" reviewers read a design and its referenced sources without the earlier conversation; this is the fresh-context review ADR-036 wants for proposals.

## Decision

1. **Development environment (this repository).**
   - Both are installed as Claude Code plugins at **project scope** (`.claude/settings.json` `enabledPlugins`; committed, no secrets).
   - TokenEconomizer runs from a clone at `~/Projects/TokenEconomizer`.
   - Its settings (`~/.tokeneconomizer/config.json`) are `toolprune=propose` and `microskills` on. Tool pruning only proposes a deny list; nothing is written until `te toolprune apply`, so rarely used but critical tools (Agent Manager recovery, watchdog) are never hidden silently. Proposed lists are reviewed by the architect.
   - **Owner exception:** TokenEconomizer's OpenCode plugin is linked into `~/.config/opencode/plugins/tokeneconomizer.ts`, so OpenCode workers learn too. This is the one exception the owner granted to the standing rule "Do not modify OmniRoute, DSH or global OpenCode configurations"; it does not extend to any other change to OpenCode configuration, OmniRoute or DSH.
   - The Fact-Forcing Gate and every existing hook stay in place. TokenEconomizer only adds hooks, and the gate runs before tools while TokenEconomizer runs after them. Verified with a headless session: the session was recorded and the error log stayed empty.
   - EGM complements OpenSpec and never replaces it: `/egm:egm-review` may review a proposal or `design.md` before approval, and its findings are resolved inside the OpenSpec change.
2. **Product (DevWeft for its users), delivered as OpenSpec change `m10-agent-plugins`.**
   - **Detect and offer.** Discovery (M9-03) reports whether each plugin is installed for each detected agent. The setup wizard offers to install them, explains what each does and changes, and installs only after the user confirms, through the agent's own plugin commands (argv arrays, no shell). DevWeft never installs silently and never edits another tool's settings itself.
   - **EGM review step.** A task's plan or specification can get a fresh-eyes EGM review before work starts. It is offered to the reviewer role in the roles designer (M9-04) and runs through the agent that holds the reviewer role, so it is no extra service. Findings attach to the task as evidence.
   - **TokenEconomizer savings.** The dashboard and the terminal "runs" panel show TokenEconomizer's measured cost and savings per repository, read locally from its own reports (`te status --json` or its state folder). DevWeft does not build its own cost tracker (consistent with the owner's earlier decision to rely on a global cost skill).
   - **Sandbox.** At L1/L2, DevWeft-launched agents bind TokenEconomizer's plugin and state folders as needed (both read-only: the state folder holds `bin/te`, which runs outside the sandbox, so a writable mount would let a sandboxed agent plant host code; TokenEconomizer does nothing on errors, so sandboxed sessions read learned facts but record nothing), following the M8-06 agent-path pattern; when they are absent, agents run unchanged.

## Alternatives considered

- **Install for every project (user scope).** Rejected: the owner asked for this project; project scope keeps other repositories unchanged.
- **Automatic tool pruning (the plugin's default).** Rejected by the owner in favour of propose-only, to avoid hiding rarely used critical tools.
- **Claude Code only, leaving OpenCode untouched.** Offered as the default; the owner chose to include OpenCode.
- **DevWeft's own cost tracking or its own review agents.** Rejected: duplicates maintained, measured open-source work.

## Consequences

- New hooks run on every agent session in this repository; any hook failure is fail-open by design.
- Workers' sessions are learned from, and micro-skill facts appear at session start. Facts that later sessions contradict are dropped, and `te microskills forget <id>` removes one.
- EGM reviews spend tokens through the reviewer's own login and only when invoked.
- The product depends on both projects' plugin interfaces. DevWeft only detects, offers, reads reports and invokes skills, so a breaking upstream change degrades to "not detected" rather than failing a task.

## Reversal

- **Development:**
  - `claude plugin uninstall tokeneconomizer@tokeneconomizer --scope project` and `claude plugin uninstall egm@egm --scope project`;
  - remove the two entries from `.claude/settings.json`;
  - delete the symlink `~/.config/opencode/plugins/tokeneconomizer.ts`;
  - optionally delete `~/.tokeneconomizer`.

  `TE_DISABLE=1` turns TokenEconomizer off for one session.
- **Product:** the integration is optional and detected; removing it leaves discovery, roles and dashboards working without the extra rows.
