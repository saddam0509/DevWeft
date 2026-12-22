## ADDED Requirements

### Requirement: Palette navigation and quit always work

Choosing `setup` or `settings` in the `:` palette SHALL show that screen, and `q` on the main screen SHALL quit, regardless of earlier palette use.

#### Scenario: Palette then quit

- **WHEN** the person runs `:setup`, presses Esc, then `:settings`, presses Esc, then `q`
- **THEN** each palette choice shows its screen and the TUI exits

### Requirement: Status panes tell one story

The TUI SHALL NOT claim a retry is queued for a task whose retries are used up, and NEEDS ATTENTION SHALL list a failed task when NEXT ACTION asks the person to inspect it.

#### Scenario: Exhausted task

- **WHEN** a task failed with retries used up
- **THEN** the FAILED card shows no retry claim and NEEDS ATTENTION lists the task

### Requirement: The tab bar is stable and readable

Tabs SHALL keep their positions when the selection changes, the selected tab SHALL carry a text marker visible without colour, and all seven tabs SHALL fit in 80 columns.

#### Scenario: Switching views at 80 columns

- **WHEN** the person presses 1 then 7 at 80×24
- **THEN** no tab moves, `7 Files` is fully shown and the selected tab is marked in plain text

### Requirement: The Providers view shows registered providers

The Providers view SHALL list every registered provider with its state.

#### Scenario: One registered provider

- **WHEN** OmniRoute is registered and enabled
- **THEN** view 4 lists it and the tab count is 1

## MODIFIED Requirements

### Requirement: Status glyph, word, colour with ASCII fallback

Every task/agent status SHALL render as glyph + word + colour (DESIGN.md §03); `unknown` SHALL render as the word `unknown` (glyph `?`) and never as a fabricated percent, healthy or zero. The tree SHALL use one glyph set: the Unicode status glyphs by default, and the §03 ASCII fallback symbols (`>` running, `+` ready, `v` verified/done, `?` review/unknown, `!` waiting/blocked, `x` failed, `-` idle/archived) only when `DEVWEFT_ASCII` is set or the locale is not UTF-8; ASCII letters SHALL never sit beside Unicode expanders. The word always follows the symbol. (DW-003, DW-021, DW-024; ADR-020, ADR-041 decision 7).

#### Scenario: Narrow terminal keeps one glyph set plus word
- **WHEN** a running task renders in a 70-col terminal without `DEVWEFT_ASCII`
- **THEN** the tree row shows the Unicode running glyph followed by the word `running`, no group heading mixes ASCII letters with Unicode expanders, and the frame contains no fabricated quota/percent for unknown values

#### Scenario: Narrow ASCII fallback keeps glyph plus word
- **WHEN** a running task renders in a 70-col terminal with `DEVWEFT_ASCII` set
- **THEN** the tree row shows the ASCII fallback symbol `>` followed by the word `running`, the group headings use ASCII marks too, and the frame contains no fabricated quota/percent for unknown values

#### Scenario: NO_COLOR and high-contrast keep glyph plus word
- **WHEN** `NO_COLOR` is set, or the high-contrast theme is active
- **THEN** every status still shows its glyph and word with no colour required to read it
