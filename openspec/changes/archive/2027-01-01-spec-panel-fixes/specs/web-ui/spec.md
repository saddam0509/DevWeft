## ADDED Requirements

### Requirement: Spec panel recovers from its own drafts
Saving requirements SHALL commit the chat's own uncommitted OpenSpec draft with the BRS and SHALL still refuse, naming the files, when unrelated files are dirty. Draft OpenSpec change SHALL redraft when "Overwrite existing" is ticked, and otherwise SHALL say how to continue.

#### Scenario: Own draft does not block saving
- **WHEN** the chat's `openspec/changes/<slug>/` files are uncommitted and the person saves requirements
- **THEN** the BRS and those files are committed together

#### Scenario: Unrelated dirty file refuses
- **WHEN** an unrelated file is dirty and the person saves requirements
- **THEN** the save is refused and the message names the file

#### Scenario: Overwrite redrafts an existing change
- **WHEN** the change exists and the person drafts with "Overwrite existing" ticked
- **THEN** a new draft is committed in place of the old one

### Requirement: Spec panel shows why validation failed
A failed OpenSpec validation SHALL show up to the first 10 non-empty lines of openspec's output in the panel.

#### Scenario: Validation lines are shown
- **WHEN** drafting or syncing fails strict validation
- **THEN** the step's error shows openspec's validation lines

### Requirement: Chat Markdown line breaks
Chat Markdown SHALL render `<br>` as a line break, including in table cells, and SHALL keep all other model HTML escaped.

#### Scenario: Break in a table cell
- **WHEN** a model reply has `one<br>two` in a table cell
- **THEN** the cell shows two lines and any `<script>` or `<img>` stays escaped text
