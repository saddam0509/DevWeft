## ADDED Requirements

### Requirement: One workspace keymap drives keys, footer, help and palette

The workspace SHALL define every binding once. The footer SHALL list the focused panel's valid actions first, then global ones, and only bindings that act. `?` SHALL open a scrollable help generated from the keymap with one meaning per key per panel, and `:` SHALL list only commands that exist. (DW-026; ADR-020)

#### Scenario: Footer hints are real

- **WHEN** each footer hint key is pressed in its panel
- **THEN** each one performs its labelled action or shows why it cannot

### Requirement: Workspace navigation keys

`Tab`/`Shift-Tab` and `1`–`3` SHALL focus panels, `[`/`]` SHALL switch detail tabs, `j`/`k` and arrows SHALL move in display order with the viewport following the cursor, `g`/`G` SHALL jump to first/last, `/` SHALL filter the focused list, `Esc` SHALL close the top overlay or clear the filter, and `q` SHALL quit. (DW-026; ADR-020)

#### Scenario: Cursor beyond the viewport

- **WHEN** the Tasks panel shows 5 rows and the person presses `j` 8 times
- **THEN** the eighth row from the top is highlighted and visible
