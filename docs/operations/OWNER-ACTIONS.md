# Owner-action register

Items only the owner can decide ([ADR-039](../decisions/ADR-039-DEVELOPMENT-OPERATIONS.md) §7). None blocks independent work; the "Blocks" column names what waits.

| Id | Action needed | Why reserved | Blocks | Status |
|---|---|---|---|---|
| OA-1 | Approve dev dependencies: `typescript` (Apache-2.0) and one lint tool | New dependency | Typecheck and lint gates (M1-02 parts). Code runs without them on Node 24 | Open |
| OA-2 | Approve GitHub Actions on the repository | External service, settings | M1-02 CI | Open |
| OA-3 | Approve Agent Manager as an optional runtime integration of the product (Apache-2.0, already installed for development) | Application dependency | M2 `agent-manager` adapter | Open |
| OA-4 | Optional `main` ruleset and a scoped agent token | Security setting | Nothing in M1 | Open |
| OA-5 | Rewrite published history to remove a local home path from commit 4b5deb3 (fixed in 6cf04bf) | Destructive, force-push | Nothing | Open; default is leave as is |
| OA-6 | Optional Agent Manager lifecycle observation hook | Global tool settings. Keep the current manual checks unless the owner opts into state observation. The hook cannot transfer the architect claim. | Nothing. The lease still requires the holder's release. | Done 2026-12-10 at the owner's request: lifecycle hooks feed the deterministic watchdog ([ARCHITECT-HANDOVER](ARCHITECT-HANDOVER.md#development-watchdog)). It still cannot transfer the lease. [Verified limits](../research/evidence/agent-manager-architect-failover.md) |
| OA-7 | `@ordewell/core` install check | Dependency | Deferred by ADR-038 | Parked |
| OA-8 | OpenSpec 2.3.0 upgrade | Owner kept 1.16.1 | Nothing | Parked |
| OA-9 | SkillSpector, XERJ, Lightpanda (AGPL), remote transport, code signing, keychain | Dependencies, licence, spend | M3–M7 items | Parked (PROJECT-STATUS) |
| OA-10 | Stage transition to application development | Stage gate | — | **Granted 2026-12-09** under the integration-first strategy |
| OA-11 | Run the owner acceptance scenarios 8, 9 and 10 for release 0.1 after implementation review | Owner-held release gate. Run the prescribed scenarios when M1-13 is ready. | M1-13 (#29) and release 0.1 acceptance | Waiting on M1 dependencies |
| OA-12 | New OpenCode worker sessions start with a blank screen and never take their prompt. On 2026-12-09 at 21:13 there were 20 orphaned `opencode serve --stdio` processes (parent `systemd --user`, about 200 MB each, one new every ~15 s, oldest 1 h 43 min), dozens of holders of `~/.local/share/opencode/opencode.db`, and about 2 GB of memory free. OmniRoute answered normally. | Machine tooling outside DevWeft: OpenCode or Agent Manager process lifecycle. The architect must not kill processes it did not start or change global tool settings. | All new worker sessions; M1-14 (#31) is queued (IMPL b647a0d0) with no work started | Resolved 2026-12-10: at the owner's request the architect killed the orphaned processes; M1-14 integrated. |
| OA-13 | Approve the start of M2 | The owner paused product development before M2 on 2026-12-10, after the infrastructure readiness gate | All M2 work | Approved 2026-12-10 by the owner; watchdog resumed |
| OA-14 | Approve a browser engine dependency for `browser-manager` adapters: Playwright (Apache-2.0, downloads browsers) and/or Lightpanda (AGPL, see OA-9) | New dependency and install | Browser engine adapters and visual checks (EXECUTION scenario 7, release 0.3). The engine-independent core (M3-07) proceeds without it | Open |
| OA-15 | Run the release 0.2 acceptance scenarios 1–4 per [RELEASE-0.2-RUNBOOK](RELEASE-0.2-RUNBOOK.md) and tag the release | Owner-held release gate (ADR-028): real accounts, quota and workers | Release 0.2 tag; issue #39 is closed for the code | Open; code integrated 181807c |
| OA-16 | Approve the web UI build dependencies from [ADR-019](../decisions/ADR-019-WEB-UI-FRAMEWORK.md): React 19, Vite and TypeScript tooling in `packages/web` (dev and build only; the SEA embeds the built files). DEVELOPMENT-PLAN's M5 row says "Vite/Preact"; ADR-019 is authoritative (React 19) | New dependency and install | M5 web UI (release 0.4) | Open |
| OA-17 | Run the release 0.3 acceptance scenarios 6 and 7 per RELEASE-0.3-RUNBOOK (written by M3-08, #49) and tag the release. Scenario 7's real browser checks need an engine (OA-14) | Owner-held release gate (ADR-028) | Release 0.3 tag | Open; code integrated 7420b0c |
