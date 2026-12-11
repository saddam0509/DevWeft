# Proposal

## Why

After Wave 10–11 the Setup wizard includes an Agent plugins step, but the TokenEconomizer empty state still links to a dead `#tokeneconomizer-setup` hash and its comment claims Setup does not exist. The M11-02 a11y audit also deferred a skip-link even though landmarks exist. Students and keyboard users need one-click navigation from the dashboard into the real Setup > Agent plugins step, and a first-focus skip control into main content.

## What Changes

- Make the TokenEconomizer “Setup > Agent plugins” control switch the shell to the `setup` section and open the wizard on the `plugins` step (preserve CLI hint).
- Add a visible-on-focus skip link that moves focus to the main content landmark (`<main>` with a stable id).
- Cover both behaviours with deterministic web tests; no new npm dependencies.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `web-ui`: Setup deep-link from TokenEconomizer empty state; skip-link to main.

## Out of scope

- Changing agent-plugin install semantics or ADR-042 consent rules.
- New Setup steps, Settings page redesign, or TUI deep-links.
- Claiming or finishing REVIEW M10-06 (OA-20).

## Owner approval

None. No new dependency, ADR change, spend, install, or GitHub settings. Routine architect-approved Wave 12 polish under the continuous-development mandate and ADR-041 delivery.

## Traceability

- PRD: DW-003, DW-021, DW-006
- ADR: ADR-041, ADR-019, ADR-042
- GitHub: none yet (create with this change)
- EXECUTION.md: scenario 8 (local UI honesty) adjacent; no new scenario
