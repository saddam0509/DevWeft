## ADDED Requirements

### Requirement: Chat workspace
The project Chat & spec page SHALL fill the content area with three panes that scroll independently, with no page-level scroll. The panes SHALL be a searchable chat list, the message thread and a collapsible Spec panel. Below 900 px wide, the chat list and the Spec panel SHALL collapse to toggles. The thread SHALL show a typing indicator while waiting and an error message with Retry on failure. (PRD DW-021; ADR-020)

#### Scenario: Chat list entries
- **WHEN** a project has chats
- **THEN** each one is listed with its title, a model chip and its relative time, and the open chat is highlighted

#### Scenario: Spec steps report progress
- **WHEN** a person runs Validate & Sync Tasks from the Spec panel
- **THEN** the step shows running, then done or error with the controller message, and each created or updated task is listed as a link to its task overview

### Requirement: Chat composer and model picker
The composer SHALL be pinned below the thread. Enter SHALL send and Shift+Enter SHALL insert a newline. The composer SHALL hold a provider/model picker showing the provider, the model and a free, paid or unknown cost badge. A model change SHALL apply to the open chat on the next send. (PRD DW-021, DW-011)

#### Scenario: First message starts a chat
- **WHEN** a person on a new chat types an idea and presses Enter
- **THEN** a chat is created on the picked route, titled from the first line of the message, listed in the chat list, and the reply appears in the thread

#### Scenario: Shift+Enter keeps writing
- **WHEN** a person presses Shift+Enter in the composer
- **THEN** a newline is inserted and nothing is sent

#### Scenario: Switch model mid-chat
- **WHEN** a person picks another model for an open chat and sends a message
- **THEN** the chat is switched to that route before the message is sent, and the header shows the new model

### Requirement: Safe chat Markdown
Assistant replies SHALL render as React elements built from parsed Markdown tokens, never as an HTML string. Raw HTML SHALL display as text. Only these elements SHALL be emitted: paragraphs, headings, lists, blockquotes, emphasis, tables and code. Links SHALL keep an `http(s)` href only. Images SHALL render as their alt text. Fenced code SHALL render in a monospace block with its language label, a Copy button and horizontal scrolling. (DW-021; ADR-019)

#### Scenario: Script in a reply is inert
- **WHEN** a reply contains `<script>` or an `<img onerror>` tag
- **THEN** the thread shows the text and no such element is created

#### Scenario: Code block can be copied
- **WHEN** a reply contains a fenced `ts` block
- **THEN** it renders with the label `ts` and a Copy button that copies the code
