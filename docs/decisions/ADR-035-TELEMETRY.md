# ADR-035 — No telemetry; no automatic network calls the user did not configure

Date: 2026-12-08 | Status: **Accepted** (owner delegated on 2026-12-08: "From now on, go for your recommandation for the remaining tasks."; resolves TECHNICAL-ARCHITECTURE §7 question 7) | Decision owner: DevWeft product owner.

## Context

- DevWeft is local-first and privacy-respecting; it serves students and professionals working on private code.
- Existing decisions already keep network use explicit: models.dev catalogue refresh is opt-in (ADR-021); logs never leave the machine (ADR-033); the listener stays on loopback (ADR-027).
- Telemetry would need a hosted collector, a privacy policy and ongoing cost, none of which exist.

## Alternatives

A. **No telemetry of any kind. Chosen.**
B. Opt-in anonymous usage statistics. Rejected for now: needs a collector, privacy policy and hosting; little value before 1.0.
C. Crash reporting to a hosted service. Rejected: crash data can contain paths, code and prompts.

## Decision

- DevWeft sends no usage statistics, crash reports or identifiers anywhere, and contains no telemetry SDK. The ADR-028 per-PR licence and dependency review rejects one.
- Network traffic happens only for what the user configured or asked for: provider and agent CLI calls for tasks, live model listing for configured accounts, opt-in catalogue refresh, browser tasks within their allowlist, git remotes, and explicit downloads (for example browser binaries) after confirmation.
- Update checks are manual (`devweft update --check`); nothing checks automatically.
- Feedback and bug reports go through GitHub issues, optionally with a `devweft doctor --bundle` archive the user reviews before attaching (ADR-033).
- `devweft doctor` lists every outbound destination DevWeft is configured to contact.

## Consequences

- No usage data to guide priorities; the project relies on issues and discussions.
- Users learn about new versions only when they check or through release channels they follow.

## Reversal

Any future telemetry needs a new ADR, must be opt-in, off by default, documented field by field, and must never include code, paths, prompts or identifiers.
