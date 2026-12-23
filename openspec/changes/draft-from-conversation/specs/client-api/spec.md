## ADDED Requirements

### Requirement: Drafted OpenSpec content comes from the conversation
Draft OpenSpec SHALL ask the chat's own route for a structured draft and render its requirements, scenarios and tasks into the change files, bounded in size and count, before strict validation. (DW-022; ADR-036; ADR-021)

#### Scenario: Model draft becomes the change
- **WHEN** the route returns a well-formed draft with two requirements and three tasks
- **THEN** the spec holds those two requirements with their scenarios, `tasks.md` holds those three tasks, and the result reports `drafted: "model"`

#### Scenario: Synced tasks carry objective and acceptance criteria
- **WHEN** a model draft is validated and synced
- **THEN** each created controller task has the drafted objective and acceptance criteria and is not held as a draft for missing detail

#### Scenario: Oversized or hostile output is bounded
- **WHEN** the draft has more than the allowed requirements or tasks, over-long text, or markup and path-like text
- **THEN** extra items are dropped, text is truncated and rendered as plain Markdown text, and no file outside the change directory is written

### Requirement: Template fallback is explicit
When the model call fails, is refused by the spend policy, or its output does not parse or validate, Draft OpenSpec SHALL use the template draft and report `drafted: "template"` with the reason. (DW-022; DW-021; ADR-021)

#### Scenario: Unparseable reply falls back
- **WHEN** the route replies with text that is not the requested JSON
- **THEN** the template change is drafted and the result reports `drafted: "template"` with a parse reason

#### Scenario: Policy refusal makes no call and falls back
- **WHEN** the chat route is paid or unknown-price under free-only
- **THEN** no request is sent and the template is drafted with the policy reason
