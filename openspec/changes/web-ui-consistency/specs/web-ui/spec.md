# Spec Delta: web-ui

## Purpose

One button hierarchy, one form pattern, modal creation, shared empty states, kebab row actions, paginated lists and global search for every Web UI page (UF-01..06, UF-09), with no visible control that does nothing (UF-06).

## MODIFIED Requirements

### Requirement: Command palette

`Ctrl/Cmd-K` SHALL open a command palette (modal dialog with focus trap) that navigates sections, searches tasks by id/title, and runs actions (theme toggle, retry), operable entirely by keyboard with arrow keys, Enter, and Escape; reduced-motion SHALL leave it fully functional. (DW-003, DW-021; ADR-041, ADR-019). Pressing `/` outside a text field SHALL open the same dialog in global-search mode (see "Global search dialog").

#### Scenario: Palette opens on shortcut and navigates
- **WHEN** the user presses Ctrl/Cmd-K and selects a section with Enter
- **THEN** the palette closes and that section is shown with focus managed into the dialog correctly

#### Scenario: Palette searches tasks client-side
- **WHEN** the user types a task id fragment in the palette after tasks have loaded
- **THEN** matching tasks are listed and selecting one opens the Tasks view on that task

#### Scenario: Slash opens the palette in search mode
- **WHEN** focus is not in a text field and the user presses `/`
- **THEN** the palette opens with the search field focused and no character typed into any underlying input

### Requirement: Spacing and control geometry follow the guide

Workspace padding SHALL be 24px at ≥1024px and 16px below; page headers SHALL put the eyebrow 4px above a 32px-line title, 16px to content; inputs SHALL be 36px, labels above, 6px radius; buttons SHALL be one family (primary/secondary/ghost/destructive) with hover, focus-visible, pressed, disabled and loading (`aria-busy` plus spinner) states; targets ≥40px desktop, 44px coarse pointers. (DW-021; ADR-019). All spacing and radii SHALL come from the `--space-1..6` and `--radius-*` tokens; no page-local button or field class family SHALL remain (see "One button family and page-header placement" and "One form field pattern").

#### Scenario: Desktop spacing at 1440px and compact at 390px
- **WHEN** a page renders at 1440×900 and again at 390px wide
- **THEN** the workspace padding is 24px and 16px respectively, with no horizontal page overflow at either width

#### Scenario: Loading button announces busy
- **WHEN** project registration or a review decision is in flight
- **THEN** its button carries `aria-busy`, shows a spinner, and stays disabled until the request settles

#### Scenario: No page-local control families remain
- **WHEN** the web sources are scanned for `gp-action`, `prj-primary`, `kn-btn`, `sec-primary` and `gp-text-button` classes
- **THEN** none are defined or used; every button renders through the one family

### Requirement: Focus is retained across dialogs and view switches

Cancelling or closing a dialog, confirm or creation form SHALL return focus to the invoking control, or to the new view's heading when that control is gone; switching views SHALL move focus to the new view's heading (WCAG 2.4.3), at every viewport including 390 px (DW-022; ADR-041). Creation dialogs (see "Record creation happens in a modal dialog") SHALL follow the same rule.

#### Scenario: Cancelled inline form returns focus to its opener
- **WHEN** a confirm opened from a control (review confirm, leadership editor, vault key removal) is cancelled
- **THEN** the list re-renders and focus is on the control that opened the form, never on `<body>` (RD-03/WD-17/WD-18)

#### Scenario: Cancelled dialog returns focus to its trigger
- **WHEN** a dialog opened from a control is cancelled or closed (Cancel, Escape, Close)
- **THEN** focus is on the invoking control, never on `<body>`

#### Scenario: View switch focuses the new heading
- **WHEN** a control activates a view switch at 390 px
- **THEN** focus lands on the new view's first heading (`tabIndex=-1`), never on `<body>`

### Requirement: Explicit failure and empty states

Every list and view SHALL render explicit loading, empty and error states (DW-003, DW-024; ADR-019, ADR-041); the empty state SHALL use the shared empty-state pattern (see "Shared empty state with the logo mark"). A failure SHALL offer a working retry where the request is retryable.

#### Scenario: Controller unreachable is shown with retry
- **WHEN** an API request fails at the network level
- **THEN** the view shows a controller-unreachable message with a retry control

#### Scenario: Empty list never renders blank
- **WHEN** a list endpoint returns zero rows for the current filter
- **THEN** the shared empty state renders with the logo mark, one message, and at most one primary action

#### Scenario: Not admitted directs to re-bootstrap
- **WHEN** a request is refused as not admitted
- **THEN** the view directs the user to re-bootstrap instead of showing a retry

## ADDED Requirements

### Requirement: One button family and page-header placement

Every button SHALL render through one token-based family — primary (one per view), secondary, ghost, destructive — with the brand geometry (6px radius, 9px 14px padding, 600 weight, ≥40px desktop / 44px coarse targets) from `brand-guide.html` `.btn`; each page header SHALL carry at most one primary action, placed top-right of the header; no second primary-styled button SHALL appear on the same page outside a dialog or empty state. (UF-01; DW-021; ADR-019, ADR-041).

#### Scenario: Primary action sits top-right
- **WHEN** any page with a create action renders at 1440px (Tasks, Projects, Accounts, Keys, Models, Recipes)
- **THEN** exactly one primary button is visible in the page header at its top-right, and opening a creation dialog moves primary styling into the dialog only

#### Scenario: Two primaries never coexist on one page
- **WHEN** a page is scanned for primary-family buttons outside dialogs and the empty state
- **THEN** at most one is found, and it is the header action

#### Scenario: Destructive is not primary-styled
- **WHEN** a destructive action (remove key, delete task, disconnect) renders
- **THEN** it uses the destructive family and requires its existing confirmation

### Requirement: One form field pattern

Every form field SHALL use the shared field pattern: label above the control, optional hint below the label, and validation errors rendered at the field and associated via `aria-describedby` with `role="alert"` on the error text; spacing between fields SHALL use the `--space-*` scale; no view SHALL define a private field/label/error class family. (UF-01; DW-021; ADR-019, ADR-041).

#### Scenario: Error is attached to its field
- **WHEN** the reviewed-overlay entry form is submitted with an invalid cost value
- **THEN** the error text appears at the cost field, the input carries `aria-describedby` pointing to it, and focus moves to the first invalid field

#### Scenario: Hint and label survive validation
- **WHEN** any form field is invalid
- **THEN** its label and hint remain visible and the control keeps its 36px height and 6px radius

### Requirement: Record creation happens in a modal dialog

Creating any record — task, project registration, account, vault key, reviewed overlay entry, recipe import — SHALL happen in a modal dialog with focus trap, Escape-to-close without saving, focus moved into the dialog on open and returned to the invoking control on close; the dialog SHALL show server refusals verbatim and keep entered values on refusal. Inline confirms remain only for destructive or irreversible commands named in the audit table. (UF-03; DW-021; ADR-019, ADR-041).

#### Scenario: Esc closes without creating
- **WHEN** the Add account dialog is open with text typed and Escape is pressed
- **THEN** no account is created, the dialog closes, and focus returns to the Add account button

#### Scenario: Refusal keeps the dialog and its values
- **WHEN** adding a vault key is refused by the server
- **THEN** the dialog stays open showing the refusal text, every non-secret value is preserved, and the secret field is cleared

#### Scenario: No inline creation form remains
- **WHEN** Accounts, Keys, Models, Recipes and Projects pages are rendered
- **THEN** no creation form is present in the page body; each create action opens its dialog

### Requirement: Shared empty state with the logo mark

Every empty list SHALL render one shared empty-state component: the brand logo mark (the cropped `BrandIcon`) centred above one helpful message, an optional CLI hint line, and at most one primary action; generic icons and text-only blocks SHALL NOT be used; the component SHALL be `role="status"` and its action, when present, SHALL be the page's primary action moved into the state. (UF-02; DW-001, DW-021; ADR-019, ADR-041).

#### Scenario: Empty tasks list shows logo, message, one action
- **WHEN** a project has no tasks
- **THEN** the empty state shows the centred logo mark above the contextual message and exactly one primary "New task" button (the header New task button is not also rendered)

#### Scenario: Filtered-to-zero list offers reset, not create
- **WHEN** a filter or search matches no rows but unfiltered rows exist
- **THEN** the empty state offers one primary reset/clear action and no logo-mark deviation

### Requirement: Row actions in a trailing kebab; no meaningless chevrons

List rows SHALL open their detail on activation with a real focusable control; further row actions SHALL sit in a trailing `⋯` kebab menu holding only actions valid for that row's state and scope; no trailing chevron or arrow SHALL render on any list row unless the whole row navigates. (UF-04; DW-021; ADR-019, ADR-041).

#### Scenario: Kebab holds only valid actions
- **WHEN** the kebab of a `ready` task row is opened by a read-only session
- **THEN** only the actions valid for `ready` are enabled, disabled ones carry their reason, and activating one sends at most one command

#### Scenario: Row activation opens detail, chevron absent
- **WHEN** a row's primary control is activated in Projects, Approvals, Skills or History
- **THEN** its detail opens (or the row has no activation affordance at all) and no trailing arrow/chevron glyph is present in the row

#### Scenario: Seeded lists carry no decorative arrows
- **WHEN** populated lists (R-U06 demo seed) render at 1440px and 390px with keyboard only
- **THEN** no row shows a trailing chevron/arrow unless activating the whole row navigates, and the Overview flow shows no `.ov-edge` separators

### Requirement: Every list is server-paginated with a keyboard pager

Every list view SHALL fetch server-paginated pages via the shared `client-api` contract (default page size 25) and render a pager showing total count, current page and page size with previous/next controls operable by keyboard; changing page, page size or filter SHALL reset to the first page; loading, empty and error states SHALL render as specified for lists; an offset past the end SHALL render the empty page with the true total. (UF-05; DW-003, DW-024; ADR-018, ADR-019).

#### Scenario: Second page loads from the server
- **WHEN** the Tasks list holds more rows than one page and the user activates Next
- **THEN** exactly one paginated request is sent, the new rows render, and the pager reads the correct page and total

#### Scenario: Filter change resets to first page
- **WHEN** the user is on page 3 and changes the state filter
- **THEN** the first filtered page renders and the pager shows page 1 of the filtered total

#### Scenario: Pager works by keyboard alone
- **WHEN** the pager is operated with Tab, Enter and arrow keys only
- **THEN** every control is reachable, visible focus is shown, and page changes match the pointer path

### Requirement: Global search dialog

Pressing `/` outside a text field (and the top-bar search button) SHALL open a modal global-search dialog (focus trap, Escape closes, focus returns) over tasks, specs/changes, files, agents and providers via `GET /v1/search`; results are grouped, inert and keyboard-operable; a file result opens the R-U04 preview (copy-path until it lands). (UF-09; DW-003, DW-021; ADR-018, ADR-019, ADR-025).

#### Scenario: Slash search finds a task and a provider
- **WHEN** the user presses `/` and types a string matching a task title and a provider name
- **THEN** both appear grouped under their kinds and Enter on the task opens its sheet

#### Scenario: Search is inert and project-scoped
- **WHEN** a result snippet contains markup-like text from a file
- **THEN** it renders as inert text and results never include another project's files

#### Scenario: No results state
- **WHEN** the query matches nothing in any kind
- **THEN** the dialog shows one "No results" line per kind group searched and keeps focus in the field

### Requirement: No visible control is dead

Every visible control SHALL perform its labelled action; a control whose prerequisites are unmet SHALL render disabled with a visible reason (`title` plus adjacent text or `aria-describedby`), never silently inert; optional-handler props SHALL NOT render a button when the handler is absent (the control is omitted, not disabled); each page's disposition is recorded in the change's design.md audit table. (UF-06; DW-022, DW-024; ADR-019, ADR-041).

#### Scenario: Absent handler omits the control
- **WHEN** a view is rendered without an optional handler (e.g. no drill handler on the Overview)
- **THEN** the corresponding button is absent from the DOM rather than rendered disabled without a handler

#### Scenario: Disabled always explains itself
- **WHEN** a button is disabled for scope, state or validation reasons
- **THEN** its reason is readable adjacent to it (or via `title`) at 1440px and 390px

#### Scenario: Audit table is satisfied
- **WHEN** every control listed in the design.md audit table is activated in a served build
- **THEN** each performs its action or is absent, and none is a no-op

#### Scenario: Populated-state audit passes (R-U06 seed)
- **WHEN** the audit repeats against lists populated with the R-U06 demo seed
- **THEN** every populated-state control (row actions, Setup steps, Overview stages, Roles editors) performs its action or is absent, including the three controls the Playwright audit found dead
