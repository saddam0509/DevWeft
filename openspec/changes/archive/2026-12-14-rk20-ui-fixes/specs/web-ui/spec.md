## MODIFIED Requirements

### Requirement: Agent, knowledge and settings pages use the guide's language
The Agents, Roles, Projects, Knowledge and Settings pages SHALL use the brand guide's language: mono muted labels over plain content separated by hairlines instead of boxed cards, plain 13 px tables, state as coloured words, quiet text actions, mono 12 px paths shown home-relative (`~/`), and long model lists collapsed to a count with a disclosure. (DW-021; ADR-041; DESIGN §04/§06).

#### Scenario: Settings General shows paths home-relative
- **WHEN** the doctor reports a config path under the user's home
- **THEN** Settings › General shows it as `~/…` in mono with the full path as a tooltip, and each check as a row with a coloured status word

#### Scenario: Setup collapses model lists
- **WHEN** a detected agent reports forty models
- **THEN** its row reads "40 models" with a Show models disclosure, never the joined list

#### Scenario: Leadership history cells never overlap
- **WHEN** Agents › Workers is open at 1440 px, 1024 px and 390 px with long holder ids, From→to pairs and reasons in the Leadership history table
- **THEN** every cell's text is clipped inside its own column (ellipsis) with the full text in its `title`, no column paints over its neighbour, and the table scrolls inside its wrapper on phones without page overflow (F4)

### Requirement: Knowledge search view (DW-013, ADR-025)
The Search tab SHALL search the selected project's index with query box and kind filter, listing path, kind, score, snippet with the match highlighted as inert text. On 501/503 it SHALL show "no index yet" with the next action; a never-synced project SHALL read "Nothing indexed yet" ("Indexing…" while searching) instead of "No matches"; a synced-empty project SHALL read "No matches for …"; Enter searches and arrows move the selected result.

#### Scenario: Search returns highlighted results
- **WHEN** the user enters a query and presses Enter
- **THEN** results list path, kind and snippet with the match wrapped in `<mark>` and no raw HTML from snippets

#### Scenario: No index yet state
- **WHEN** the search route answers 501 or 503 knowledge-unavailable
- **THEN** the view shows "no index yet" with the CLI sync next action, not a blank or error-only panel

#### Scenario: Never-synced project is honest
- **WHEN** a registered project has never completed an index sync and is searched
- **THEN** the view shows "Nothing indexed yet" with the registration/completion hint, never "No matches for …" (F5)

#### Scenario: Synced empty result reads as no-match
- **WHEN** a synced project's index contains no hit for the query
- **THEN** the view shows "No matches for …" with the widen-the-filter hint (F5)

## ADDED Requirements

### Requirement: New task can be saved as a held draft
The New-task dialog SHALL offer "Save as draft" beside "Create task": a draft-saved task SHALL stay `draft`, SHALL carry the server's held marker, and SHALL NOT be promoted or leased by the scheduler until the owner chooses "Mark ready" in the task actions; "Create task" SHALL keep today's behaviour. Edit SHALL stay offered for `draft`, `ready` and `blocked` tasks. (DW-003, DW-024; ADR-041, ADR-018)

#### Scenario: Saved-as-draft task is not leased
- **WHEN** a complete task is created with "Save as draft" and several scheduler ticks run
- **THEN** the task remains `draft` with no lease, and the queue names the `draft-held` owner-only reason (F6)

#### Scenario: Mark ready releases the held draft
- **WHEN** the owner chooses "Mark ready" on a held draft
- **THEN** the marker clears and the existing `draft→ready` promotion applies on a later tick; an incomplete draft stays `draft` with its missing-decomposition reason (F6)
