# Integration-first decision matrix

Date: 2026-12-09. Decision record: [ADR-038](../decisions/ADR-038-INTEGRATION-FIRST.md). Strategy values: **REUSE** (an existing component satisfies the requirement), **INTEGRATE** (configuration or a thin adapter), **EXTEND** (limited added functionality), **BUILD** (a genuine gap DevWeft owns), **DEFER** (not needed for the first releases).

## Verified components (2026-12-09, this machine)

| Component | Version | Licence | Verified here | Evidence |
|---|---|---|---|---|
| Agent Manager | 0.50.0 | Apache-2.0 | Sessions for 14 CLIs in tmux (Linux, macOS, Windows via psmux, WSL2). Spawn, send, read, wait, kill, revive, archive. Per-session worktrees. Shared task list with `depends_on` and exclusive claim. File reservations. Lifecycle hooks (`session_state`, `task_claim`, `task_finish` and others) with a JSON payload. SSH hosts. Environment profiles. CLI with `--json`. No auto-dispatch, no quota detection, no per-session sandbox | `agent-manager --help`; upstream `docs/configuration.md`; this project's Point 3 run (16 changes, 20+ sessions) |
| OpenCode | 2.4.4 | MIT | Worker CLI with provider routing; loads skills from `.claude/skills` and `.opencode` | Point 3 workers |
| OmniRoute | 3.8.54 | MIT | Local gateway. Combo `coding-free-fallback` = OpenRouter free router, NVIDIA Nemotron, Groq Qwen, Cloudflare Workers AI Gemma, Gemini Flash-Lite (read-only check of its local DB). Zero spend depends on each provider account's billing state, which the routing config cannot show | `~/.omniroute/storage.sqlite` `combos` (secret fields omitted) |
| OpenSpec | 1.16.1 | MIT | Propose, apply, validate, archive; 32 living specs | `openspec validate --all --strict` |
| Graphify | 0.9.120 | MIT | Local deterministic code and Markdown graph, `query`, `section`, `path` | ADR-037 |
| Claude Code / Codex / Cursor / Antigravity | 2.1.340 / 0.174.0 / 2026.11.22 / 1.5.23 | proprietary clients | Installed; Agent Manager launches each | `--version` |
| Ordewell `@ordewell/core` | 0.16.0 | Apache-2.0 | Not installed (parked item 8). Library runners and ACP | ADR-030 |

## Requirements

| Req | Candidates | Gap DevWeft must fill | Strategy | Complexity / maintenance | Security / licence | ADRs |
|---|---|---|---|---|---|---|
| DW-001 Open-source unified product | All components above are Apache-2.0 or MIT | Unified install and onboarding, notices file, terms display | BUILD (thin) | Low / per release | Notices kept for Apache-2.0 NOTICE files | 028, 038 |
| DW-002 OS support | Agent Manager (Linux, macOS, Windows+psmux, WSL2), Node 24 | Windows psmux path unverified; DevWeft's own sandbox per OS | INTEGRATE + verify | Medium / OS matrix CI | Windows workers: reduced isolation, labelled | 023, 038 |
| DW-003 Terminal-first + web UI | Agent Manager TUI (sessions, diff review), OpenSpec CLI | Governance CLI (`devweft status/tasks/approve`), later web dashboard | REUSE TUI; BUILD CLI; DEFER web UI to M5; DEFER own Ink TUI | Low / CLI only in M1 | Web UI behind admission | 019, 020 (amended), 038 |
| DW-004 Multi-project concurrency | Agent Manager groups per project | Shared quota and resource scheduler across projects | INTEGRATE + BUILD scheduler | Medium | Per-project store isolation | 017, 038 |
| DW-005 Extensible providers and harnesses | Agent Manager (14 CLIs), OpenCode providers, OmniRoute | Discovery of installed CLIs and guided setup | REUSE + BUILD discovery | Low | No credentials copied | 015, 021, 038 |
| DW-006 Multiple accounts | CLIs' own sign-in, Agent Manager environment profiles | Explicit account selection policy, no evasion | INTEGRATE + BUILD policy | Medium | Secrets stay in CLI stores or keychain | 021 |
| DW-007 Single or multiple architects | Agent Manager sessions + `session_state` hooks | Leadership lease, handover, anti-flap | BUILD on INTEGRATE | Medium | One fenced leader | 038, spec `architect-leadership` |
| DW-008 Merit-based assignment | None found | Ranking within the eligible set | BUILD | Low | — | 021, spec `merit-ranking` |
| DW-009 Independent execution and review | Agent Manager sessions; git checkouts | Review and approval gates, task contract | INTEGRATE + BUILD gates | Medium | Main untouched until human approval | 014 (amended), 038 |
| DW-010 Recovery and leadership handover | Agent Manager revive and tmux persistence | Checkpoints, fencing, reconciliation, leadership lease | INTEGRATE + BUILD | Medium | Stale writers refused | 017, 038 |
| DW-011 OpenCode and gateway fallback | OpenCode; OmniRoute; Magpie | Eligibility over gateway routes | REUSE OpenCode; INTEGRATE OmniRoute as first gateway adapter | Low | Gateway billing must be shown, never assumed free | 015 (amended), 038 |
| DW-012 Capabilities library | Existing skill sources; SkillSpector (optional) | Quarantine, inspection, pinning, approval, activation | BUILD | Medium | Unsafe skills never activated | 024 |
| DW-013 Context and token efficiency | Graphify (local, deterministic) | Task-scoped retrieval; zero-dependency fallback | INTEGRATE Graphify as default adapter; DEFER built-in FTS5 to M3 | Low | No model calls in default path | 025 (amended), 037, 038 |
| DW-014 Git and Git hosting optional | git, gh; host REST adapters planned | Push-scope checks, no protected-branch writes | REUSE + BUILD checks | Low | Credentials by reference only; vault token per command and host (planned) | 028, 041, spec `git-remote` |
| DW-015 Optional onboarding | OpenSpec, Graphify, gh | Onboarding flow, idempotent import | INTEGRATE + BUILD flow | Low | Imported text is data | spec `project-onboarding` |
| DW-016 Device-aware | OS facilities | Profile and concurrency recommendation | BUILD (small); DEFER to M6 | Low | Read-only detection | spec `device-profile` |
| DW-017 Browser and test evidence | Playwright (Apache-2.0); Lightpanda (AGPL, parked) | Routing, isolation, evidence hashing | INTEGRATE Playwright; DEFER Lightpanda | Medium | Origin allowlist | 026 |
| DW-018 Local model recommendations | Runtimes (Ollama etc.), OmniRoute local routes | Fit estimates | BUILD (small); DEFER to M6 | Low | Download only with consent | spec `local-models` |
| DW-019 Optional remote access | Agent Manager SSH hosts | Remote web approval | REUSE AM SSH for sessions; DEFER web remote to M7 | Low | Pairing, scopes | 027 |
| DW-020 Replace management tools | Agent Manager, OpenCode, OmniRoute, OpenSpec, Graphify | One governance layer over them | INTEGRATE (this ADR) | — | — | 038 |
| DW-021 Student accessibility | Free routes; presets | Presets, learning aids | BUILD (small); DEFER to M6 | Low | Free-only enforced | spec `learning-support` |
| DW-022 Professional quality | OpenSpec, skills, CI, tests | Gates enforced in tooling | INTEGRATE + BUILD gates | Medium | — | 028, 036 |
| DW-023 Cost and privacy | None enforces zero spend across billing states | Spend policy enforced before dispatch; redaction | BUILD | Medium | Fail closed when cost unknown | 021, 033 |
| DW-024 Observability and control | Agent Manager hooks and states | Event log, status CLI, evidence | INTEGRATE + BUILD | Medium | Redacted streams | 017, 033 |
| DW-025 Specialist integrations | MCP servers | Capability-based activation | INTEGRATE via plugins; DEFER to M7 | Medium | Sandboxed, approved | 034 |

## Agent Manager versus Ordewell for execution

| Need | Agent Manager | Ordewell (`@ordewell/core`) |
|---|---|---|
| Launch many CLIs | Verified, 14 CLIs | Runner manifests (15), unverified here |
| Session persistence and revive | Verified (tmux, revive) | Library process; persistence is DevWeft's job |
| Worktrees, diff review, task list, file reservations, hooks | Verified | No |
| Structured output events | No (screen read, states) | Yes (StructuredRunner) |
| Windows | psmux or WSL2 (unverified here) | Seams for Windows (its ADR-0010) |
| Install state | Installed and in daily use | Not installed; parked item 8 |

Decision ([ADR-038](../decisions/ADR-038-INTEGRATION-FIRST.md) §2):
- DevWeft's `ExecutionBackend` has two adapters:
  - `process` (default, M1): headless agent CLI through `SandboxBackend`, giving L0/L1 and a cleared environment.
  - `agent-manager` (opt-in, M2): visible, revivable sessions, labelled `runner-native` isolation. Agent Manager builds each CLI's launch command into its binary, so DevWeft cannot sandbox those sessions.
- Ordewell is deferred.
- Workers report through DevWeft's MCP task tools and git commits, so structured screen output is not needed.
