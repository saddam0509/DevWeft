## ADDED Requirements

### Requirement: Preset-derived effective defaults obey the tighten-only rule

The effective `spendPolicy`, `learning` and `maxWorkers` values SHALL be derived from the effective `preset` at the layer the preset came from, unless a layer sets the key directly, and a project-derived value that widens the user value SHALL be refused and reported exactly like a directly-set project value. (DW-021; ADR-031)

#### Scenario: Student preset sets free-only spend and learning on

- **WHEN** the user file sets `preset: student` and neither file sets `spendPolicy` or `learning` directly
- **THEN** the effective spend policy is `free-only`, the learning layer is on, and `Config.explain` reports source `user` for both keys

#### Scenario: Standard preset keeps the learning layer off and writes no spend value

- **WHEN** the user file sets `preset: standard` and neither file sets `spendPolicy` or `learning` directly
- **THEN** the effective learning layer is off, the effective spend policy is the built-in default, and `Config.explain` reports source `user` for the learning key only

#### Scenario: A preset value stays individually overridable

- **WHEN** after a user-level `preset: student` the user file sets the learning layer off
- **THEN** the effective learning layer is off, and `Config.explain` reports source `user` for the learning key

#### Scenario: The learning layer is off by default outside the student preset

- **WHEN** no preset is applied and no file sets the learning key
- **THEN** the effective learning layer is off

#### Scenario: Student preset turns the learning layer on

- **WHEN** preset `student` is applied and no higher-precedence value sets the learning key
- **THEN** the effective learning layer is on

#### Scenario: The learning layer can be turned on under the standard preset without changing spend

- **WHEN** the user sets the learning key on while preset `standard` is in effect
- **THEN** the learning layer is on and the spend policy is unchanged

#### Scenario: Project preset attempting to widen spend is ignored

- **WHEN** the user policy is `free-only` and a project file sets `preset: standard`, which would set a wider spend policy
- **THEN** the effective spend policy stays `free-only`, the widening is reported, and no paid model becomes eligible through the preset

#### Scenario: Project file tightening spend through a preset takes effect

- **WHEN** the user policy is `budget` and a project file sets `preset: student`
- **THEN** the effective spend policy is `free-only` and `Config.explain` reports source `project`

#### Scenario: Project preset does not bypass tighten-only approval

- **WHEN** a project-file preset widens a trust setting and no local approval bound to those values is recorded
- **THEN** the user value stays effective and the widening is reported, exactly as for a directly set project value
