# web-tui-ux-polish delta

## ADDED Requirements

### Requirement: Web Learn area shows packs and install profiles with confirm-after-preview

The Web UI Learn area SHALL show installed packs (id, version, state, tier, digest, measured size)
and the five install profiles from the loopback API, SHALL preview a profile plan before any
mutation, and SHALL apply only after explicit user confirmation with local session scope.
Unmeasured sizes SHALL show `unknown`, never `0`; an empty install SHALL explain how to import a
folder; API failures SHALL show an error banner. (DW-021, DW-005; ADR-041, ADR-017)

#### Scenario: Panel shows empty state on a clean install

- **WHEN** no pack is installed and the Learn area opens
- **THEN** the panel shows zero packs, `unknown` for unmeasured totals, and the local
  `devweft pack install --from <folder>` instruction

#### Scenario: Profile apply requires preview and confirmation

- **WHEN** the user activates a profile in the panel
- **THEN** a plan dialog lists additions, keeps, missing packs, removals, runtime status,
  peak temporary space and blockers; nothing changes until Apply is confirmed

#### Scenario: Read-only session cannot mutate

- **WHEN** the session lacks local scope
- **THEN** profile buttons are disabled and a note explains that applying needs local scope

### Requirement: Motion respects reduced-motion preferences

The pack and profile panel SHALL use short entrance, skeleton and hover motion driven by
existing motion tokens, and SHALL disable all panel animation and transitions under
`prefers-reduced-motion: reduce`. Existing colours and tokens SHALL NOT change.
(DW-021; ADR-041)

#### Scenario: Reduced motion disables panel animation

- **WHEN** the operating system requests reduced motion
- **THEN** the panel renders without entrance, shimmer, float or hover transforms
