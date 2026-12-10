## MODIFIED Requirements

### Requirement: Presets set ordinary, overridable defaults only

Applying preset `student` or `standard` SHALL set ordinary, preset-derived configuration values only; every preset-derived value SHALL remain individually changeable, and no preset SHALL hide a feature or view. (DW-021, DW-022; ADR-031; VISION.md principle 11)

#### Scenario: Student preset sets free-only spend and learning on

- **WHEN** the user applies preset `student` and neither file overrides the affected keys
- **THEN** the effective spend policy is `free-only`, the learning layer is on, and `Config.explain` reports ordinary sources for both keys

#### Scenario: Standard preset sets learning off by default

- **WHEN** the user applies preset `standard` and neither file overrides the learning key
- **THEN** the effective learning layer is off, and every other feature and view remains available

#### Scenario: A preset value stays individually overridable

- **WHEN** after applying `student` the user sets the learning layer off, or the spend policy to `budget`, in the user file
- **THEN** the effective value is the user's value and `Config.explain` reports source `user`

#### Scenario: No feature is hidden by a preset

- **WHEN** preset `student` or `standard` is in effect
- **THEN** all views, settings and actions available without a preset remain reachable

### Requirement: Learning layer is off by default except under the student preset

The learning layer SHALL be off by default, SHALL be on through the preset-derived effective default when preset `student` is applied, and SHALL be changeable independently of any preset. (DW-021, DW-022; VISION.md principle 11)

#### Scenario: Default is off outside the student preset

- **WHEN** no preset is applied and no file sets the learning key
- **THEN** the effective learning layer is off

#### Scenario: Student preset turns the layer on

- **WHEN** preset `student` is applied
- **THEN** the effective learning layer is on unless a higher-precedence value turns it off

#### Scenario: Layer can be turned on without the student preset

- **WHEN** the user sets the learning key on while preset `standard` is in effect
- **THEN** the learning layer is on and the spend policy is unchanged

### Requirement: Project files cannot widen spend through a preset

A preset applied or set from a project file SHALL derive its values only through the tighten-only rule of capability `configuration`: preset-derived values SHALL only tighten, never widen, the spend policy or any trust setting. (DW-021, DW-023; ADR-031, ADR-021)

#### Scenario: Project preset attempting to widen spend is ignored

- **WHEN** the user policy is `free-only` and a project file sets `preset: standard`, which would set a wider spend policy
- **THEN** the effective spend policy stays `free-only`, the widening is reported, and no paid model becomes eligible through the preset

#### Scenario: Project file tightening spend through a preset takes effect

- **WHEN** the user policy is `budget` and a project file sets `preset: student`
- **THEN** the effective spend policy is `free-only` and `Config.explain` reports source `project`

#### Scenario: Project preset does not bypass tighten-only approval

- **WHEN** a project-file preset widens a trust setting and no local approval bound to those values is recorded
- **THEN** the user value stays effective and the widening is reported, exactly as for a directly set project value
