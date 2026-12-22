## ADDED Requirements

### Requirement: Product claims match the code

The website SHALL describe only behaviour present on the integration branch. It SHALL NOT present Claude Code, Codex, Cursor or Gemini CLI as task workers. Workers SHALL be shown as OpenCode (or an agent the user registers). The architect SHALL be shown as Claude Code with a backup such as Codex, and illustrations SHALL be labelled.

#### Scenario: Hero board names only real workers

- **WHEN** the home page hero illustration is rendered
- **THEN** every worker lane names OpenCode with a free, free-tier or local model, and no lane names Codex, Claude Code or Cursor

#### Scenario: No multi-vendor worker claim

- **WHEN** the home page and docs text is searched for "Claude Code, Codex, Cursor and others under one controller"
- **THEN** the phrase is not found

### Requirement: Story sections explain purpose

The home page SHALL include sections for the builder's story, the free-AI method (one big request versus a spec, small checked tasks, free agents and review), learning, behaviour at a provider limit, and free gateways. Each section SHALL link to a docs page that shows how to do it.

#### Scenario: Visitor finds the method and the limit behaviour

- **WHEN** a visitor scrolls the home page
- **THEN** they find a before/after method section and a section stating that a limit pauses the provider, moves work to the next allowed model, hands the architect role to its backup and resumes after the reset

### Requirement: Motion respects reduced motion

Every animation on the home page SHALL use CSS or small vanilla scripts with no new dependency. Under `prefers-reduced-motion: reduce`, every animated element SHALL show its final state, and no content SHALL stay hidden.

#### Scenario: Reduced motion shows the finished board

- **WHEN** the home page loads with reduced motion requested
- **THEN** the hero board shows all tasks verified, reveal elements are visible, and no looping animation runs
