# Store delta

## ADDED Requirements

### Requirement: A conflicting import row is refused, not silently replaced

The portable import SHALL compare every exported row with the target store by
primary key. Identical rows SHALL be left untouched and counted as unchanged. A
row whose key exists with other values SHALL be reported with its table, key and
differing columns, and SHALL refuse the whole import before any write unless
replacement is explicitly allowed. An allowed replacement SHALL be counted in
the result, and a refused import SHALL leave no store file. (PRD DW-009;
ADR-017)

#### Scenario: A migration seed row is not overwritten silently

- **WHEN** the export holds an install profile with a different name from the
  row the fresh schema seeded
- **THEN** the import refuses, names `install_profiles`, the key and the `name`
  column, and no target store exists afterwards

#### Scenario: Replacement is explicit

- **WHEN** the same import runs with replacement allowed
- **THEN** the row is replaced, the result reports one replaced row, identical
  rows are counted as unchanged, and the stored name is the exported one

#### Scenario: An identical row is not rewritten

- **WHEN** every exported row already matches the target
- **THEN** the import writes none of them and reports them as unchanged
