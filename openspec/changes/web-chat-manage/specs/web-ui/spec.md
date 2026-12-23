## ADDED Requirements

### Requirement: Chat rename and delete
The Chat page SHALL give each chat in the list a Rename and a Delete action. Rename SHALL edit the title inline: Enter or leaving the field saves, Escape cancels. Clicking the thread title SHALL also rename the open chat. Delete SHALL ask for confirmation inline, without a browser dialog, and the confirmation SHALL state that saved BRS and OpenSpec files in the project are kept. Deleting the open chat SHALL open New chat. (DW-021; ADR-019)

#### Scenario: Rename inline
- **WHEN** the user chooses Rename on a chat, types a new name and presses Enter
- **THEN** the list and the thread title show the new name

#### Scenario: Cancel a rename
- **WHEN** the user presses Escape while renaming
- **THEN** the old name stays

#### Scenario: Delete the open chat
- **WHEN** the user chooses Delete on the open chat and confirms
- **THEN** the chat leaves the list, New chat opens and the project files stay

### Requirement: Open chat in the URL
The open chat SHALL be addressable as `#/p/<project>/chat/<sessionId>`. Opening or creating a chat SHALL update the URL, and loading that URL SHALL reopen the chat. `#/p/<project>/chat` SHALL open a new chat. (DW-021)

#### Scenario: Reload keeps the chat
- **WHEN** the user reloads the page while a chat is open
- **THEN** the same chat opens again

### Requirement: Chat brand and design tokens
The assistant avatar and the empty-state mark SHALL use the DevWeft logo mark used by the shell's brand link. The chat styles SHALL use the app's design tokens; the only literal colour SHALL be white text on the user bubble, whose background SHALL be the primary-button colour. (ADR-020)

#### Scenario: Assistant reply shows the DevWeft logo
- **WHEN** an assistant reply is shown
- **THEN** its avatar is the DevWeft logo, not a generic bot icon

#### Scenario: User bubble matches primary buttons
- **WHEN** the user's message is shown in light or dark theme
- **THEN** its bubble uses the primary-button background colour
