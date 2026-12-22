# Web UI hostile UX review — 2026-12-23

Scope: `packages/web` served by the controller at `/ui`. Build `devweft 0.1.0 (4d642df)` (equals `docs/foundation` HEAD at review time). Isolated seeded home (`scripts/demo/seed.ts`, 3 projects × 14 tasks), never the owner's controller.

Method: Playwright Chromium (repo dependency). Every area and tab at 1440×900 and 390×844, in dark and light themes. That is 92 full-page screens (`web-ux/{d,m}-{dark,light}-*.png`), each with computed-style metrics: font sizes, paddings, gaps, radii, button variants, clipping, overflow and a WCAG contrast approximation (`web-ux/report.json`). The run also opened 30+ dialogs, menus, drawers and states (`web-ux/x-*.png`): palette, project switcher, every "Add…" dialog, row menus, task drawer, keyboard focus, no-match filter, phone sheets, expired link, and a controller stopped mid-session. Code findings were checked at file:line.

## Verdict

The owner's complaint is accurate. This is a well-tokenised **prototype**, not a product. The tokens file is careful (contrast-tested pairs, motion budget). The screens built on it break that system almost everywhere:

- 36 distinct `font-size` values and 81 distinct `padding` declarations in `styles.css`. Off-grid values (10px ×18, 9px, 14px, 3px) undercut the "4 px scale".
- The brand font is not shipped. `Geist` and `Inter` are not bundled and not installed (`fc-match Geist` → Noto Sans), so the app renders in Noto Sans and DejaVu Sans Mono. Nothing about it can look premium.
- Core interactions are **dead or wrong**: task search does nothing, "Add account" does nothing, provider row menus open nothing, some row menus open as an empty 10 px sliver, and the header says "Connected" after the controller has died.
- Overview numbers contradict the pages they summarise.
- There is no URL routing. Refresh always lands on Overview, the browser Back button leaves the app, and nothing can be deep-linked.
- The one thing the owner asked for, "see the changes the agent made", is not in the task drawer. The diff only appears inside Approvals, mid-confirmation.

Compared with Linear, Vercel or Raycast, it fails on four things:

1. **Density and rhythm.** Rows are 61 px tall. Linear uses 36–40 px.
2. **One component per job.** Here, at least 14 button looks share one screen.
3. **Truthful state.** Counts and status labels disagree between screens.
4. **Object-centric navigation.** You cannot open a task or project as a page or link to it.

The previous audits (`web-ux-audit-2026-12-22/`) fixed wording and overflow. They missed every functional defect below (S1) and never measured the design system against itself.

Severity: **S1** broken or misleading; **S2** major UX or visual-quality defect; **S3** visible polish defect; **S4** nit.

## Findings

| ID | Sev | Screen | Problem | Evidence | Fix |
|---|---|---|---|---|---|
| WUX-01 | S1 | Tasks | Search box does nothing. Typing `alpha-07` (and pressing Enter) still shows 14 rows, and no request carries `q`. `useTasks` memoises `reload` on `[projectId, limit, offset]` only, so a change to `q` or `status` never refetches. State filter chips have the same bug. | `packages/web/src/main.tsx:229`; probe result "rows after filter 14" | Add `page?.status, page?.q` to the deps (or pass `pageArg` itself). Debounce 200 ms. Add an e2e test that types a query and asserts the row count. |
| WUX-02 | S1 | Providers › Accounts | "Add account" is dead: a click and Enter both do nothing. `openAdd = onOpenAdd?.() ?? onToggleAdd?.()` calls both handlers because `onOpenAdd` returns `undefined`, so it opens and then toggles closed. | `accounts-view.ts:189`; `x-dark-20b-add-account.png` | Call `onOpenAdd` if it is defined, else `onToggleAdd`, never both. |
| WUX-03 | S1 | Providers › Connections | Row "⋯" focuses but opens no menu (0 `[role=menu]` after the click). | `x-dark-19b-provider-menu.png`; `providers-view.ts:62-69` | Debug the `RowMenu` open-state wiring. Add a Playwright click test for every row menu. |
| WUX-04 | S1 | Tasks, Approvals | Row "⋯" on a task with no actions (e.g. `alpha-01`, approved for merge) opens an empty 180×10 px menu sliver under the row. | `x-dark-10b-row-menu-open.png`; `tasks-view.ts:174-190` | Hide or disable the kebab when `items.length === 0`, or show one disabled "No actions in this state" item. |
| WUX-05 | S1 | Global header | Status stays "● Connected" after the controller is killed, even after pages already show "Controller unreachable". | `x-dark-29-controller-down.png`, `x-dark-30-controller-down-nav.png` | Drive the header from the SSE/heartbeat state. Show "Reconnecting…" (amber) and then "Offline" (red), with a retry. |
| WUX-06 | S1 | Overview | Numbers contradict the pages. The breadcrumb says project `demo-alpha`, but "Verified 10/42", "Review 5", "Workers 4" and "Running 4" are workspace-wide (42 = 3 projects). Approvals for demo-alpha shows 1 awaiting review, and Workers shows "No workers running". | `d-dark-01-Overview.png` vs `d-dark-03-…-Approvals.png`, `d-dark-04-Agents-0-Workers.png` | Scope every tile to the selected project, or label the tile "All projects". One source of truth per number. |
| WUX-07 | S1 | Overview vs Tasks | The same task has two labels: alpha-09/13 show "Blocked" on Overview and "On hold" in Tasks, and the attention rail says "4 blocked". | `d-dark-01-Overview.png`, `d-dark-03-…-Tasks.png` | One status-label map shared by every view (`status-label.ts`), covered by a test. |
| WUX-08 | S1 | Task drawer | No way to see what the agent changed. The drawer has timeline, contract and "conversation" (raw `draft -> ready` transitions) but no Changes/Diff, files or evidence. `DiffViewer` renders only inside Approvals during a review confirmation. | `main.tsx:365`, `main.tsx:567`; `x-dark-08b-task-detail-full.png` | Make the drawer a tabbed detail: **Overview · Changes (diff, file tree, +/−) · Activity · Evidence**. Changes opens by default for awaiting-review tasks. |
| WUX-09 | S1 | Whole app | No routing. The section lives in `useState('dashboard')`, so refresh resets to Overview, Back leaves the app, and no task, project or tab can be linked. | `main.tsx:2426`; there is no `pushState`, `popstate` or hash use in `src/` | Hash or History routes: `/ui#/p/:project/tasks/:id`, `/ui#/settings/security`. The drawer state lives in the URL. |
| WUX-10 | S1 | Brand typography | Geist and Inter are not bundled, so the UI renders in the Noto Sans fallback, with DejaVu Sans Mono for mono. | `tokens.css:28-29`; `fc-match Geist` → NotoSans | Self-host Geist and Geist Mono (OFL) as woff2 under `/ui/assets`, add `@font-face` with `font-display: swap`, and set `font-feature-settings: "ss01","cv11"`. |
| WUX-11 | S1 | Providers | "Add provider" only takes raw endpoint fields. You cannot connect the CLIs already on the machine (claude, codex, cursor, opencode, grok), even though Setup detects them. "Registered providers: none yet" sits next to 4 signed-in accounts and 4 detected gateways. | `d-dark-05-Providers-0-Connections.png`, `x-dark-18-add-provider.png` | Show one **Connections** list: detected CLIs and gateways as cards with Connect / Test / Disable. The raw endpoint form becomes "Custom endpoint…". |
| WUX-12 | S1 | Settings › Setup | Detection shows the wrong version: "Cursor Agent: grok 2.0.21 (… ) [unified]". | `d-dark-09-Settings-0-Setup.png` | Fix the version probe per agent, and show "unknown" rather than another binary's string. |
| WUX-13 | S2 | Project switcher, header overflow menu | Dropdowns are translucent glass, so page text (headings, lifecycle) shows through the menu items. "Add project…" is truncated. | `x-dark-05-project-switcher.png` (crop shows "ent overview" through the menu) | Popovers use a solid elevated surface (`--bg-elevated`, 100% opaque) and shadow-3. Keep glass only for the top bar. |
| WUX-14 | S2 | Tasks › Approvals | Errors stack: "Controller unreachable" and "Request failed" render together with two Retry buttons. | `x-dark-30-controller-down-nav.png` | One page-level error boundary per request group, with one Retry. |
| WUX-15 | S2 | All tables | Rows are 61 px tall with 13–14 px text, so only 8–10 rows fit on screen. There is no hover affordance on most tables, and clickable rows have no cursor or hover state except Tasks. | `d-dark-03-…-Tasks.png`; `report.json` | Row height 40 px (compact 32 px option). Hover `--bg-hover`. Make whole rows clickable to the detail. |
| WUX-16 | S2 | All tables | Header and cell left edges misalign: ID and Project cells are inset about 15 px from their header (`258` vs `273` px). Row dividers break before the kebab column (Workers, Providers, Approvals). | `d-dark-03-…-Tasks.png`, `d-dark-04-Agents-0-Workers.png` at x≈1283 | One `.table` component with the same `padding-inline` on th and td, borders on `tr`, and the actions column inside the row. |
| WUX-17 | S2 | Projects | The project-name column wraps "demo-\nalpha" in bold mono. The repository path wraps over 3 lines. The task breakdown is a run-on of 10 counts. "7 days\nago" wraps. Rows are not clickable. | `d-dark-02-Projects-0-All_projects.png` | Use project cards or a 40 px table: name, branch chip, path truncated in the middle with a copy button, a segmented status bar instead of a text list, and an "Open" row click. |
| WUX-18 | S2 | Page header (all tabbed areas) | Tabs sit above the breadcrumb and title (`Tabs → eyebrow → H1`). Overview, Learn and Activity have no tabs, so their titles start 56 px higher. Headers jump between areas. | Compare `d-dark-01` (title y=117) and `d-dark-02` (title y=175) | Order: breadcrumb → H1 + actions → tabs (underline) → content. The same top offset on every page. |
| WUX-19 | S2 | Buttons (global) | 14 visual variants on Overview alone (`report.json` btnVariants). Bold-text "links" act as buttons ("Edit", "Test OmniRoute", "Details", "Hide agents"). Pills (999 px "Set as goal") sit next to 6 px rectangles. Disabled primary ("Save roles", "Save order", "Add key") looks enabled, only dimmer. The primary is 40 px tall with 9/14 px padding, which is off grid. | `d-dark-04-Agents-1-Roles.png`, `d-dark-07-Learn.png`, `d-dark-09-Settings-0-Setup.png`; `styles.css:66-70` | Use the button spec below: 4 variants × 3 sizes. Disabled means a neutral fill and muted text, never a dimmed primary. |
| WUX-20 | S2 | Status glyphs | Status glyphs are ASCII stand-ins ("v" for done, "x", "!", "?", "-", "+", ">" for signed in) mixed with Unicode ✓ ✕ ⚠ on other pages. Pills hug the text with no padding. | `d-dark-03-…-Tasks.png`, `d-dark-05-Providers-1-Accounts.png` | Use Lucide icons (already a dependency) in one `StatusBadge`: 6 px dot or 12 px icon, `padding: 2px 8px`, radius 999, tinted background, and one label map. |
| WUX-21 | S2 | Overview | Lifecycle stepper boxes look like buttons, the arrows float at the baseline, and "5. Deploy (human-approved)" wraps to 2 lines. "Dependency flow" is three dead buttons (Plan/Implement/Review) taking 140 px. The 14-day "chart" is one blue square floating outside any card. "Free quota —" is a dimmed dead tile. | `d-dark-01-Overview.png`, `d-light-01-Overview.png` | Drop the dependency flow. Replace the stepper with a single segmented progress bar showing counts. Put the trend in a card with axis and labels (sparkline). Hide tiles with no data. |
| WUX-22 | S2 | Overview (phone) | "Needs attention", the most important block, renders last, after 2,000 px of content. Task titles are clipped mid-word with no ellipsis ("Cache warm-\|"). | `m-dark-01-Overview.png` | Put attention first on narrow widths. Use `text-overflow: ellipsis` on titles. |
| WUX-23 | S2 | Tasks (phone) | Each task becomes a 160 px "Label: value" card ("Title:", "Owner: —", "Actions: ⋯"), so 14 tasks run to 4,400 px. | `m-dark-03-Tasks_reviews-0-Tasks.png` | Two-line list item: ID + title, then a status badge + updated time on line 2. Tap opens the drawer. |
| WUX-24 | S2 | New task dialog | An 8-field form stuck to the top of the viewport and taller than it, with an internal scroll. "Save as template" wraps to its own line. An empty submit shows no inline error. | `x-dark-06-new-task.png`, `x-dark-07-new-task-empty-submit.png` | Title + objective first. Fold the rest into "More details". Sticky footer: Cancel · Save draft · **Create**. Inline field errors. Centre at max-height 85vh. |
| WUX-25 | S2 | Idea & Spec | A fieldset form (browser legend notch) asks for adapter, base URL and model id before you can chat. The empty-state text floats mid-page. It does not look like a chat product. | `x-dark-14-idea-spec.png` | Chat layout: session list on the left, transcript and composer on the right. Model picker in the composer, pre-filled from configured providers. Advanced endpoint fields go in settings. |
| WUX-26 | S2 | Knowledge › Search | "Design companions" (5 large cards, about 1,500 px) lives under the **Search** tab. In results, the path wraps mid-word ("src/inde\nx.ts") and snippets show raw markdown `#`. The Search button sits 8 px below the input baseline. | `d-dark-06-Knowledge-0-Search.png`, `x-dark-23-knowledge-results.png` | Move Companions to Settings › Integrations. Result rows: icon + path (ellipsis) + kind chip + rendered snippet. Align the input group (shared height 36). |
| WUX-27 | S2 | Empty states | The full-colour logo is reused as the illustration for every empty state. Prose is styled as an inline code chip ("Refresh the catalogue, or add…" wraps over 2 lines in mono). Plugins has no empty-state component at all. Learn uses a cyan blob. | `d-dark-05-Providers-2-Models.png`, `d-dark-06-Knowledge-2-Plugins.png`, `d-dark-07-Learn.png` | One `EmptyState`: 20 px Lucide icon in a 40 px tinted circle, a 15/600 title, a 13 px muted body, and one primary action. A CLI hint only as a copyable code block. |
| WUX-28 | S2 | Providers › Keys | "Add a key" is a live primary button while the vault reads "Unavailable / Locked". The dialog opens and can only fail. Provider is a free-text field. The date uses the native "mm/dd/yyyy" picker. | `d-dark-05-Providers-3-Keys.png`, `x-dark-21-add-key.png` | Disable with a reason tooltip, plus an inline "Unlock vault" call to action explaining `DEVWEFT_VAULT_PASSPHRASE`. Provider becomes a select. |
| WUX-29 | S2 | Activity | A raw 20-line monospace dump, mixing other projects' events (beta and gamma under demo-alpha). No filters, search, levels, task links, pause/follow or time grouping. The box does not fill the height. | `d-dark-08-Activity.png` | An event table with a project filter, kind chips, a "follow" toggle, task IDs as links, and relative time grouping. Full height, virtualised. |
| WUX-30 | S2 | Settings › Setup | First-run setup is buried as tab 1 of 6 under Settings, with its own nested stepper. Footer order is "Skip · **Continue** · Start over", 4 px apart. "Test …" actions are bold text that do not line up with the "Action" header. | `d-dark-09-Settings-0-Setup.png` | Setup becomes a full-screen onboarding route that opens automatically on first run. Footer: Start over (ghost, left) … Skip · **Continue** (right), 8 px gap. Tests are small secondary buttons. |
| WUX-31 | S2 | Settings › General | Inconsistent badges ("ok" lower-case circle, "WARN" upper-case pill). Grid orphans: 4 cards plus 1 alone, and a 1-of-3 "Workers" card. "Check again" appears twice. The "Task weight" select floats in the middle of the header row. 14 font sizes on one page. | `d-dark-09-Settings-1-General.png` | Use `StatusBadge`, an auto-fit grid (`minmax(240px,1fr)`), one refresh per section header, and labelled form rows. |
| WUX-32 | S2 | Agents › Workers | The Architect block is 8 label/value pairs that are almost all "—" (about 200 px of nothing). "Registered agents" is the only carded section on the page. Each agent's name is repeated in parentheses ("codex (codex)"). The legend shows 6 swatches for an empty chart. The 6h/24h/7d segmented control is letter-spaced mono, cramped. | `d-dark-04-Agents-0-Workers.png` | Collapse vacant leadership to one line plus an action. Same section treatment throughout. Hide the legend with no data. Use a SegmentedControl component. |
| WUX-33 | S2 | Agents › Roles | Every row shows "Blocked · ranked-default-none" (an internal id). "Saved roles shown" appears twice. Edit expands inline, with checkbox labels wrapped under their boxes. | `d-dark-04-Agents-1-Roles.png`, `x-dark-17-role-edit.png` | Humanise ("No eligible model — add one"). Edit in a side drawer with a proper form layout. |
| WUX-34 | S2 | Register project dialog | The folder browser opens on `$HOME` listing dot-folders first (.agents, .android, …), each row with its own "Use" button. The "Start a new project here" checkbox label wraps below the box. | `x-dark-13-register-project.png` | Hide dotfiles by default, add a breadcrumb path bar with a single "Use this folder" button, and align the checkbox row. |
| WUX-35 | S2 | Palette | Every result has the same ⌘ icon. It only navigates sections (no tasks, actions or recent items until you type). The italic footer tip clutters the bottom. The palette shows "⌘K" on Linux. | `x-dark-03-palette.png`; `shell.tsx:134,189,472` | Grouped results (Navigation, Tasks, Actions, Recent) with per-type icons. Platform-aware `Ctrl K`. |
| WUX-36 | S2 | Learn | A 2,490 px page with research features that are "not connected to the web yet" listed as bullets. Every path card carries a yellow "Missing locally" badge. The stat tiles read "unknown". There are 3 different primary-button shapes on one page. | `d-dark-07-Learn.png` | Hide unwired features. Collapse paths into a list with one "Install pack" call to action. Tiles show values or nothing. |
| WUX-37 | S3 | Recipes | "Details" ghost buttons are indented 15 px from the card text. Details expand below the whole grid, far from the card that was clicked. Card titles are "Name — tagline" in bold. | `d-dark-06-Knowledge-3-Recipes.png`, `x-dark-24-recipe-details.png` | Clickable card that opens a drawer. Tagline as muted subtitle. "Apply" as the primary action. |
| WUX-38 | S3 | Section remount | `key={section}` on `<main>` remounts and refetches every view on each tab switch, which replays the entry animation and skeletons. It flickers. | `shell.tsx:642` | Keep views mounted per area (or cache queries). Animate only the first entry. |
| WUX-39 | S3 | Sidebar | Desktop sidebar is text-only, while phone navigation uses icons (`AREA_ICONS`). There are no counts (reviews waiting, failures) and no collapse. The label "WORKSPACE" is mono uppercase, unlike the other section labels. | `nav.ts:1-5`; `m-dark` More sheet | 16 px icons + label, 32 px items, count badges on Tasks & reviews and Agents, collapsible to 56 px. |
| WUX-40 | S3 | Top bar | "● Connected" sits alone in the centre, wasting the bar. The theme button label "Light" names the *target* theme, which is ambiguous. There is no user, help or notifications area. | all `d-*` screens | Left: logo + project switcher. Centre: search field (fake input, opens the palette). Right: status dot + tooltip, theme icon button, help. |
| WUX-41 | S3 | Typography | 36 distinct font sizes in `styles.css` (13px, 0.85rem, 0.8125rem, 0.8rem, 0.78rem, 12px… all within 1 px of each other). Mono is used for labels, stat labels and IDs without a rule. H2 "Design companions" (24 px) nearly matches the H1 (26–28 px). | `styles.css` (`grep -o "font-size"` → 36 unique) | Use the type scale below, 7 steps only, enforced by stylelint `declaration-property-value-allowed-list`. |
| WUX-42 | S3 | Spacing | 81 distinct padding declarations, including off-grid 10 px (×18), 9, 14, 3, 5 px. Examples: section gaps of 40 px between "Full detection detail" and its button, and 4 px between footer buttons. | `styles.css`; `report.json` pads | Use only the `--space-*` tokens, extended to 32/40/48/64. Lint raw px. |
| WUX-43 | S3 | Radii | 13 radius values (999px, 50%, 8, 6, 5, 4, 3, 2, 10px, plus tokens). | `styles.css` | Use 4 radii: 4 (chips), 6 (controls), 8 (cards/popovers), 12 (dialogs), and 999 only for badges and avatars. |
| WUX-44 | S3 | Approvals | A long ADR-jargon paragraph at the top ("ADR-028"). The ID format differs from Tasks ("alpha-05 · title" in one cell, vs separate columns). There are no inline Pass/Fail buttons; everything is behind "⋯". | `d-dark-03-…-Approvals.png` | Review queue: card per task with diff stats, Pass / Request changes / Fail buttons inline. Remove ADR references from the UI copy. |
| WUX-45 | S3 | Copy | Raw internals show up in the UI: "probe via ExecutionBackend.versionCheck", "ranked-default-none", "edit architecture.json", ADR numbers, a lower-case error sentence on Keys, and "demo seed: leased". The Open CoDesign and Pencil rows show the real `/home/<user>/…` path even in an isolated home. | `d-dark-09-Settings-1-General.png`, `d-dark-06-Knowledge-0-Search.png` | Copy pass: user-facing sentences, raw detail behind "Details". Run paths through the existing `~` normaliser everywhere. |
| WUX-46 | S3 | Light theme | The "Free quota" tile is about 2:1 effective contrast (opacity 0.55 on the dimmed tile). Pastel status chips on white look washed out. Sidebar and page share near-identical whites, with no elevation separation. | `d-light-01-Overview.png`; `styles.css:66-70` | No opacity dimming of text. Use `--text-muted` tokens. Sidebar uses `--bg-subtle` (#F7F8FA) with a hairline. |
| WUX-47 | S3 | Models | Native unstyled checkboxes ("Free only", "Eligible only"). Two header buttons, one of them the 30-character "Add reviewed overlay entry". | `d-dark-05-Providers-2-Models.png` | Filter chips (toggle). Primary: "Add model…". |
| WUX-48 | S3 | Dialogs | Vertical position is inconsistent: Add provider and New task are top-anchored, Add key is centred. Field labels are 12 px with no spacing scale. No dialog has a sticky footer. | `x-dark-18`, `x-dark-21`, `x-dark-06` | One `Dialog` primitive: centred, max-height 85vh, a 16/600 header, a 24 px body, a sticky footer with the primary on the right. |
| WUX-49 | S4 | Tasks | The "Change" column says italic "standalone" on every row (noise). The "Owner" column is "—" on every row. | `d-dark-03-…-Tasks.png` | Hide all-empty columns automatically. Show the OpenSpec change as a chip only when it is set. |
| WUX-50 | S4 | Live region | A screen-reader live region announces "346 new events" on every Settings page. | `report.json` (clipped `P.sr-only`) | Announce only on the Activity page, throttled. |
| WUX-51 | S4 | Pager | The native `<select>` "25 per page" is styled differently from the other inputs. "Previous" when disabled looks the same as "Next". "Page 1 of 1" is shown even with a single page. | `d-dark-03-…-Tasks.png`, `d-dark-09-Settings-5-About.png` | Hide the pager when there is 1 page. Use a styled Select. Disabled state from the button spec. |
| WUX-52 | S4 | About | It is only a licence table: no version, build commit, update channel or links. | `d-dark-09-Settings-5-About.png` | Header card with version, commit and data path (copy). Licences collapsed below. |
| WUX-53 | S4 | Expired link page | Better than before, but the copy wraps awkwardly ("one-time\nlink."). There is no logo and no copy button for the command. | `x-expired-link.png` | Brand mark, the command in a copyable code block, and a fixed card width of 420 px. |

What the 2026-12-22 audits missed: WUX-01 to 09 and 11 to 14 (all functional), 15 to 16, 19 to 20, 41 to 43 (system-level inconsistency), and the fonts (10). Still bad after their fixes: U02/U03 trend and stepper (WUX-21), V01 Learn length and badges (WUX-36), V05 phone tables (now unreadable stacked cards, WUX-23), U11 Setup actions (WUX-30).

## Benchmark — what premium tools do that DevWeft does not

- **Linear**:
  - 36–40 px rows, one status icon language and an inline property editor.
  - Every object has a URL, and Cmd-K finds objects as well as pages.
  - The sidebar has icons and counts.
  - Detail opens as a peek, a full page or a split view, and it is always linkable.
- **Vercel dashboard**:
  - Pages follow one rule: breadcrumb, title and actions, tabs, content.
  - Cards share one radius and one border.
  - Empty states are a small icon, one line and one call to action.
  - Typography is Geist with 5 sizes only.
- **Raycast**:
  - Grouped command results with per-type icons, keyboard hints on the right and instant filtering.
- **GitHub PR "Files changed"**:
  - A file tree and diff with +/− stats is the core of review. DevWeft hides it (WUX-08).
- **Agent Manager**:
  - Session list → session detail with live output and changes. DevWeft has no "open this task and watch it" view (WUX-08, 29).

## Design-system proposal (implementers follow this literally)

### 1. Tokens

**Spacing (4/8 grid, nothing else):**

| Token | Value |
|---|---|
| `--space-0` | 0 |
| `--space-0_5` | 2 px (icon nudges only) |
| `--space-1` | 4 |
| `--space-2` | 8 |
| `--space-3` | 12 |
| `--space-4` | 16 |
| `--space-5` | 20 |
| `--space-6` | 24 |
| `--space-8` | 32 |
| `--space-10` | 40 |
| `--space-12` | 48 |
| `--space-16` | 64 |

Usage:
- Inside a control: 8/12.
- Inside a card: 16 (compact) or 20.
- Between related blocks: 16.
- Between sections: 32.
- Page gutter: 32 at ≥1280 px, 24 at ≥768 px, 16 on phone.

**Radii:**

| Token | Value | Used for |
|---|---|---|
| `--radius-xs` | 4 | chips, kbd |
| `--radius-sm` | 6 | inputs, buttons |
| `--radius-md` | 8 | cards, popovers, menus |
| `--radius-lg` | 12 | dialogs, drawers' inner cards |
| `--radius-full` | 999 | badges, avatars, toggles |

**Type scale** (Geist / Geist Mono, self-hosted; `font-variant-numeric: tabular-nums` on all numbers):

| Token | Size/line | Weight | Use |
|---|---|---|---|
| `--text-xs` | 12/16 | 500 | badges, table header, meta |
| `--text-sm` | 13/20 | 400 / 500 | body in tables, inputs, buttons |
| `--text-md` | 14/22 | 400 | body prose, dialog body |
| `--text-lg` | 16/24 | 600 | card titles, dialog titles |
| `--text-xl` | 20/28 | 600 | section titles (H2) |
| `--text-2xl` | 24/32 | 600, −0.01em | page title (H1) |
| `--text-stat` | 28/32 | 600, tabular | KPI numerals |

Mono (`--text-sm` mono) only for IDs, paths, commands and logs. Labels are never mono and never uppercase. The one exception is the 11/16 `--text-overline` (600, +0.04em, uppercase) for sidebar group labels.

**Colour roles** (dark first, light mirrored; keep the contrast-test table):

| Role | Dark | Light | Use |
|---|---|---|---|
| `--bg-canvas` | #0A0E1A | #F7F8FA | page |
| `--bg-subtle` | #0F1524 | #F1F3F7 | sidebar, table header |
| `--bg-surface` | #131A2B | #FFFFFF | cards |
| `--bg-elevated` | #1A2236 | #FFFFFF | popovers, menus, dialogs (opaque) |
| `--bg-hover` | rgb(255 255 255 / .04) | rgb(16 24 40 / .04) | row/item hover |
| `--bg-active` | rgb(255 255 255 / .07) | rgb(16 24 40 / .07) | selected row/nav |
| `--border-subtle` | rgb(255 255 255 / .06) | #E6E8EE | dividers |
| `--border-default` | rgb(255 255 255 / .10) | #D9DDE5 | cards, inputs |
| `--border-strong` | rgb(255 255 255 / .18) | #B8BFCC | input hover |
| `--text-primary` | #EDF1FA | #0F172A | |
| `--text-secondary` | #A9B4C8 | #475467 | |
| `--text-tertiary` | #7D89A0 | #667085 | meta (still ≥4.5:1 on surface) |
| `--accent` | #3B82F6 | #2563EB | primary action, focus, selected tab |
| `--accent-hover` | #2F74E8 | #1D4ED8 | |
| `--accent-subtle` | rgb(59 130 246 / .14) | #EAF1FE | selected nav bg, info badge |

Status roles: `success` #34D399 / #047857, `warning` #FBBF24 / #B45309, `danger` #F87171 / #B91C1C, `info` = accent, `review` #A78BFA / #6D28D9, `neutral` = text-secondary. Each has a `-subtle` background at 14% (dark) or 8% (light).

**Elevation.** Glass is allowed only on the sticky top bar and the phone bottom bar:

| Level | Shadow | Use |
|---|---|---|
| e0 | none, border only | cards |
| e1 | `0 1px 2px rgb(0 0 0 / .2)` | sticky table header |
| e2 | `0 8px 24px rgb(0 0 0 / .32)` + border-default | menus, popovers, palette |
| e3 | `0 24px 64px rgb(0 0 0 / .45)` | dialogs, drawers |

Glass recipe: `--bg-canvas` at 80% with `backdrop-filter: blur(16px) saturate(140%)`. Never use glass for menus, dialogs or cards (WUX-13). Turn off the ambient aurora behind dense data pages, or reduce it to 50% intensity.

**Motion:**
- 120 ms hover and press (no scale on table rows).
- 160 ms popover fade and 4 px slide.
- 220 ms drawer slide.
- Easing `cubic-bezier(.2,.8,.2,1)`.
- No entry animation on tab switch.
- `prefers-reduced-motion`: opacity only.

### 2. Components

**Button.** 4 variants × 3 sizes. Text is `--text-sm`/500, the icon is 16 px with an 8 px gap, the radius is 6.

| Size | Height | Padding-x | Use |
|---|---|---|---|
| sm | 28 | 10 | table rows, toolbars |
| md | 32 | 12 | default |
| lg | 40 | 16 | onboarding, empty-state call to action |

- **primary**: accent fill, white text. Hover is accent-hover. At most one per view region.
- **secondary**: surface fill, border-default, text-primary. Hover adds bg-hover and border-strong.
- **ghost**: transparent, text-secondary. Hover is bg-hover and text-primary. Use for toolbars and "Details".
- **danger**: danger fill (destructive confirms only). Destructive menu items are danger text.

Rules:
- Disabled: bg-subtle, text-tertiary, border-subtle, `cursor:not-allowed`, plus a tooltip with the reason. Never apply opacity to the primary.
- Loading: spinner replaces the icon, width locked, `aria-busy`.
- Focus: `outline: 2px solid var(--accent); outline-offset: 2px` on every focusable element.
- Bold-text links as buttons are banned.
- Icon-only button: square, same heights, `aria-label` and tooltip required.

**Input / Select / Textarea:**
- Height 32 (md) or 28 (sm), padding-x 10, radius 6, border-default, bg-canvas (dark) or white (light).
- Hover: border-strong. Focus: border accent plus a 3 px accent-subtle ring.
- Label: `--text-xs`/500 text-secondary, 6 px above. Help or error 12 px, 6 px below. Error turns the border and text danger.
- Selects use a custom chevron. Checkbox and radio are 16 px custom. Toggle switch is 28×16.
- Input + button groups share a height and baseline (WUX-26).

**Card.** bg-surface, border-default, radius 8, padding 16 (compact) or 20.
- Header: title `--text-lg`, optional meta and actions on the right, 12 px below.
- Clickable cards get bg-hover and border-strong on hover, and are a single link.
- No nested cards. Use a divider instead.

**Table:**
- Header row: 32 px, bg-subtle, `--text-xs`/500 text-tertiary, sticky (e1).
- Body rows: 40 px (compact 32), border-bottom border-subtle, hover bg-hover, selected bg-active with a 2 px accent left inset.
- Cell padding-x 12, identical on th and td (WUX-16). Numbers right-aligned and tabular. IDs in mono text-secondary. Truncate with ellipsis plus a title tooltip. Paths truncate in the middle.
- The actions column is 40 px wide, part of the row, revealed on hover or focus, always visible on touch.
- Auto-hide columns where every value is empty (WUX-49).
- Phone: two-line list items, never "Label: value" stacks.

**Badge (status).**
- Height 20, padding 2/8, radius full, `--text-xs`/500.
- A 6 px dot or 12 px Lucide icon in the status colour, background status-subtle, text in the status colour.
- One map, `statusMeta(status) → {label, tone, icon}`, used by every view and by the TUI copy table.

**Tabs:**
- Underline tabs 36 px tall, `--text-sm`/500, text-secondary. Active is text-primary with a 2 px accent underline. Hover is text-primary.
- They sit *below* the page header, over a border-subtle line.
- Optional counts as neutral badges.
- On phone, they scroll horizontally with an edge fade mask.

**SegmentedControl** (time ranges, filters): 28 px tall, bg-subtle track, the selected item on bg-surface with e1. Proportional font, no letter-spacing.

**Drawer** (detail peek):
- Right side, 560 px wide (or 45 vw, max 720), bg-elevated, e3.
- Header: 56 px with ID chip, title `--text-lg`, status badge, "Open full page" and Close.
- Tabs: Overview · Changes · Activity · Evidence.
- Sticky footer for state actions.
- Esc closes and focus returns to the row. URL-addressable.
- On phone, it becomes a full-screen sheet.

**Dialog:**
- Centred, width 480 (form) or 640 (wide), max-height 85vh, radius 12, e3, overlay `rgb(0 0 0 / .55)` with no blur.
- Header 16/600 with Close. Body padding 24 with 16 px field gaps. Sticky footer: border-top, buttons on the right (Cancel secondary, primary last), 8 px gap.
- Confirmations for destructive actions use a danger primary and name the object.

**Menu / Popover:**
- bg-elevated (opaque), border-default, radius 8, e2, padding 4.
- Items 32 px, radius 4, 16 px icon, hover bg-hover, shortcut hints on the right in text-tertiary.
- Never render an empty menu.

**Toast:**
- Bottom-right stack (top on phone), 360 px wide, bg-elevated, e2, a 3 px status-colour left bar.
- Title 13/600 plus one line of body, an optional action button (ghost sm), auto-dismiss after 5 s (errors stay), `role="status"`.

**EmptyState:** 40 px circle (accent-subtle) with a 20 px icon, 12 px gap, title 15/600, body 13 text-secondary (max 48ch), 16 px gap, one primary. A CLI hint as a copyable code block. No brand logo.

**Skeleton:** bg-hover blocks with a 1.2 s shimmer, matching the final layout exactly (row heights 40). Shown only after 150 ms to avoid flicker.

**StatTile:** label 12/500 text-secondary (not mono), value 28/600 tabular, delta or sparkline 12 px. A tile with no data is not rendered.

### 3. Layout grid

- **Shell:**
  - Top bar 48 px (sticky, glass).
  - Sidebar 232 px (collapsible to 56) on bg-subtle with border-right.
  - Main content `max-width: 1280px` for dashboards and forms, full width for tables and logs.
  - Optional right rail 320 px from ≥1440 px.
- **Page:** breadcrumb (12 px, text-tertiary) → 8 → H1 + actions row (actions right-aligned, vertically centred to the H1) → 16 → tabs → 24 → content. Content sections are separated by 32. Every page starts at the same y.
- **Grid:** 12 columns, 24 px gutter (16 below 1024 px). Card grids use `repeat(auto-fill, minmax(280px, 1fr))` so orphans do not stretch oddly.
- **Breakpoints:**

| Width | Layout |
|---|---|
| ≥1440 | right rail visible |
| 1024–1439 | rail collapses into an "Attention" popover |
| 768–1023 | sidebar collapsed to icons |
| <768 | bottom bar + sheets; attention block first on Overview |

### 4. Navigation structure

- **Routes** (hash router, `#/p/:project/...`):
  - Overview: `/p/:project`
  - Tasks: `/p/:project/tasks?state=&q=`
  - Task: `/p/:project/tasks/:id/(overview|changes|activity|evidence)`
  - Reviews: `/p/:project/reviews`
  - Chat & spec: `/p/:project/chat/:session?`
  - Agents: `/agents` (workers, roles, architects)
  - Connections: `/connections` (CLIs, gateways, local servers, accounts, keys, models as tabs)
  - Knowledge: `/knowledge` (search, skills, plugins)
  - Learn: `/learn`
  - Activity: `/activity?project=&kind=`
  - Settings: `/settings/(general|security|device|local-models|integrations|about)`
  - Setup: `/setup` (full-screen onboarding, opened automatically on first run)
- **Sidebar groups:**
  - Project (switcher at top): Overview, Tasks (count), Reviews (count), Chat & spec, Activity.
  - Workspace: Agents (running count), Connections (warning dot), Knowledge, Learn.
  - Bottom: Settings, Help, collapse.
- **Command palette:** groups Recent, Tasks (search by ID or title), Navigation, Actions (New task, Connect provider, Register project, Toggle theme). Platform-aware shortcut. Per-type icons.
- **Header status:** dot + tooltip, driven by the live event stream (Connected / Reconnecting / Offline) (WUX-05).

## Evidence index

- `web-ux/report.json`: per-screen metrics (92 screens).
- `web-ux/{d,m}-{dark,light}-NN-Area-tab.png`: full-page sweep, desktop and phone, both themes.
- `web-ux/x-dark-*.png`, `web-ux/x-m-dark-*.png`, `web-ux/x-expired-link.png`: dialogs, menus, drawers, states.
- Scripts (scratch, not committed): Playwright sweep and probes run against an isolated seeded home. The controller started for this review was stopped by the review (used for the error-state capture).
