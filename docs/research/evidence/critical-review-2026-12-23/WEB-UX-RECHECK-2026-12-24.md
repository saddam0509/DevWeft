# Web UX re-check, 2026-12-24

Re-check of WEB-UX-REVIEW.md (WUX-01..53) on the live test install at http://127.0.0.1:42510/ (bundle built 05:30), desktop (window 1440x900; the page reports 1536x783 CSS px).

Method limits: resizing to 390x844 had no effect (innerWidth stayed 1536), framing and popups are blocked, so phone items are judged from CSS/source only. The controller was not stopped, so error-state items are source-only. No state-changing control was used (theme toggled to light and back).

| ID | Sev | Verdict | Evidence | Suggested fix |
|---|---|---|---|---|
| WUX-01 | S1 | FIXED | Tasks search "1-3" narrowed 9 rows to 1, chip "All 1" | |
| WUX-02 | S1 | STILL OPEN | Accounts "Add account": click and DOM click open no form or dialog. accounts-view.ts:172 still `onOpenAdd?.() ?? onToggleAdd?.()` (opens, then toggles closed) | Call `onOpenAdd` if defined, else `onToggleAdd` |
| WUX-03 | S1 | STILL OPEN | Providers gateway table: OmniRoute/Ollama "⋯" adds no menu. providers-hub.tsx:145-156 passes no `openMenuId`/`onToggleMenu` to ProvidersHubView | Pass both props; add a click test per row menu |
| WUX-04 | S1 | FIXED | Rows with no actions have no kebab; rejected row opens a "Retry task" menu | |
| WUX-05 | S1 | FIXED | connection.ts reducer (Connected/Reconnecting/Offline) driven by EventSource; source only | |
| WUX-06 | S1 | FIXED | pantry-planner Overview: 9 tasks, Done 2, Blocked 5, matching its Tasks list | |
| WUX-07 | S1 | PARTIAL | Overview tile "Blocked 5" counts the rows Tasks labels "Rejected" (superseded by a merged retry), while the rail says "Nothing needs you" | Use the same label map; exclude superseded attempts |
| WUX-08 | S1 | FIXED | Task page tabs Overview/Changes/Activity/Evidence; Changes shows file tree and diff with +1 -1 | |
| WUX-09 | S1 | FIXED | Hash routes per project, task and tab; reload and direct links land on the page | |
| WUX-10 | S1 | FIXED | Computed font "Geist Variable"; Geist and Geist Mono loaded from bundled woff2 | |
| WUX-11 | S1 | PARTIAL | Connections lists gateways and local servers with status; no CLIs there; "Add provider" is still raw endpoint fields | Add detected CLIs to the Connections list |
| WUX-12 | S1 | FIXED | discovery/detect.ts:289 rejects a grok binary posing as cursor-agent; source only (Detect step not re-run) | |
| WUX-13 | S2 | FIXED | Project switcher is an opaque popover, "Add project…" not truncated | |
| WUX-14 | S2 | PARTIAL | Unverified live; main.tsx still renders a separate FailureView per container, no page-level one for load errors | Test with controller stopped; one failure block per page |
| WUX-15 | S2 | FIXED | Tasks rows measure 40px; whole row opens the task | |
| WUX-16 | S2 | PARTIAL | ID and Project cell text sits about 12px right of its header (x 277 vs 289) on Tasks and Projects | Remove the inner padding of the cell button |
| WUX-17 | S2 | PARTIAL | Projects: paths wrap to 2 lines, task breakdown is run-on text wrapping to 3 lines; names no longer wrap | Middle-truncate path; segmented status bar |
| WUX-18 | S2 | FIXED | Order is breadcrumb, H1, tabs on Connections, Agents, Knowledge, Settings, at the same y as untabbed pages | |
| WUX-19 | S2 | PARTIAL | 8 distinct computed button looks on Tasks alone; "All 9" chip is a tall mono box; dialogs put primary left of Cancel | Collapse to the 4 variants; primary last |
| WUX-20 | S2 | PARTIAL | Task badges use icons; Providers still uses text glyphs ✓ ✕ ⚠ and Accounts shows ASCII "- Signed out" | Use StatusBadge on Providers and Accounts |
| WUX-21 | S2 | FIXED | Overview is four stat tiles, agents, recent tasks and rail; stepper, dependency flow and dead tile gone | |
| WUX-22 | S2 | STILL OPEN | Source: OverviewRail follows the workspace (dashboard-view.tsx ~309), no CSS `order` at narrow width; titles also cut mid-letter at desktop | Rail first below 767px; ellipsis on titles |
| WUX-23 | S2 | STILL OPEN | Source: styles.css ~3200 (<768px) stacks every `data-label` table, incl. Tasks, into "Label: value" cards | Two-line list item for tasks |
| WUX-24 | S2 | PARTIAL | New task dialog centred with sticky footer; still all fields up front, title below template/change | Title and objective first, fold the rest; inline field errors |
| WUX-25 | S2 | FIXED | Chat & spec: session list, transcript, composer with model picker, Spec panel | |
| WUX-26 | S2 | PARTIAL | Companions moved to Settings; Search button sits 20px below the inputs' centre line; snippet shows raw "#" | Align the input group; strip markdown in snippets |
| WUX-27 | S2 | PARTIAL | Logo gone, icon empty states on Keys/Sessions; Plugins, Skills, Search are bare text lines | Use EmptyStateView there |
| WUX-28 | S2 | PARTIAL | Inline Unlock added, but "Add a key" is live while Locked; Provider free text; native mm/dd/yyyy | Disable with reason while locked; provider select |
| WUX-29 | S2 | FIXED | Activity table with project scope, kind chips, Pause, task links (main.tsx ~424), relative times | |
| WUX-30 | S2 | PARTIAL | Setup is its own route; footer order still Skip, Continue, Start over (setup-view.ts:195-199) | Start over left, Skip and Continue right |
| WUX-31 | S2 | PARTIAL | Consistent "ok" badge and cards; "Task weight" label floats far right, detached from its full-width select below | Labelled form row |
| WUX-32 | S2 | STILL OPEN | Workers Architect block is 8 label/value pairs mostly "—"; "claude-code (claude-code)"; 6h/24h/7d spaced mono | One vacant line plus action; drop repeated id |
| WUX-33 | S2 | PARTIAL | "Saved roles shown" still twice; internal "ranked-default" shown; Edit still expands inline | Humanise reason; one note; drawer editor |
| WUX-34 | S2 | PARTIAL | Dot folders hidden; still a "Use" button on every row and no breadcrumb bar | One "Use this folder" button plus path breadcrumb |
| WUX-35 | S2 | PARTIAL | Grouped, finds tasks, shows Ctrl K; every row has the same ⌘ icon; footer tip overlaps the list | Per-type icons; move or drop tip |
| WUX-36 | S2 | PARTIAL | "unknown" tiles and unwired bullets gone; page still 2419px, "Not installed" on every card, packs and profiles appended | Collapse paths and profiles |
| WUX-37 | S3 | STILL OPEN | Recipe "Details" opens a panel below the whole grid; titles still bold "Name — tagline" | Drawer; muted tagline |
| WUX-38 | S3 | STILL OPEN | main.tsx:3204 keys the view boundary on `section`, remounting on each tab switch (source) | Cache queries or key by area |
| WUX-39 | S3 | FIXED | Sidebar icons, Tasks count, Collapse | |
| WUX-40 | S3 | FIXED | Logo and switcher left, search field centre, status, theme icon, help right | |
| WUX-41 | S3 | FIXED | styles.css has 8 distinct `font-size` values (was 36) | |
| WUX-42 | S3 | PARTIAL | Still 65 distinct padding declarations (was 81), some raw px | Tokens only; lint |
| WUX-43 | S3 | FIXED | Radii are almost all `--radius-*`; a few literal 4/8/10px | |
| WUX-44 | S3 | FIXED | Reviews lede has no ADR; inline Pass button in approvals-view.ts:195 (queue empty, source only) | |
| WUX-45 | S3 | PARTIAL | Still "probe via ExecutionBackend.versionCheck", "POST /v1/vault/unlock", "ranked-default", full /home paths in Integrations | Copy pass; `~` paths |
| WUX-46 | S3 | FIXED | Light theme: distinct sidebar tone, readable chips, no dimmed tile | |
| WUX-47 | S3 | STILL OPEN | Models: native checkboxes "Free only"/"Eligible only"; "Add reviewed overlay entry" button | Filter chips; "Add model…" |
| WUX-48 | S3 | FIXED | New task, Add provider, Add key, Register: centred, max height, sticky footer | |
| WUX-49 | S4 | PARTIAL | Change column now has values; Owner is "—" on every row | Hide all-empty columns |
| WUX-50 | S4 | FIXED | Live region absent on Settings; event count announced only on Activity | |
| WUX-51 | S4 | STILL OPEN | "Page 1 of 1" with Previous and Next shown | Hide pager at one page |
| WUX-52 | S4 | STILL OPEN | About is only the licence table: no version, commit or data path | Version header card |
| WUX-53 | S4 | STILL OPEN | api.ts:2440 expired page: no brand mark, no copy button (source) | Add mark and copyable command |

## New problems

- NEW-1 (S1): Projects row "⋯" is dead (no menu, so no "Switch to project" there). projects-agents-pages.tsx:123-131 passes no `openMenuId`/`onToggleMenu` to ProjectsView.
- NEW-2 (S1): merged tasks are labelled "Approved for merge" (Tasks list, Overview, task badge) while the same task page says "Merged" and "Integrated".
- NEW-3 (S2): going to #/projects or #/agents from pantry-planner switched the header and sidebar project to acc-web without being asked.
- NEW-4 (S2): retry tasks show as identical "pantry-planner-1-2-r1-r1…" rows with identical titles; only a tooltip tells them apart.
- NEW-5 (S3): Overview "Recent tasks" shows a stray "…" after each "Approved for merge" badge and cuts titles without an ellipsis.
- NEW-6 (S3): task acceptance criteria list "Reviewer requested: …" notes as already-ticked green checkboxes.

## Fixed after this re-check (2026-12-24, lead architect; each verified live in Chrome on the fresh install unless noted)

| ID | Fix | Commit |
|---|---|---|
| WUX-02 | Add account opens its form (it was opened and toggled shut in one click) | 0a433041 |
| WUX-03, NEW-1 | Providers gateway rows and Projects rows open their ⋯ menu | 0a433041 |
| NEW-2 | A merged task reads "Merged" in the list, Overview and badge | 0a433041 |
| WUX-07 | Overview tile "Blocked or failed" no longer counts rejected history (unit) | 0a433041 |
| NEW-3 | The project in the URL becomes the remembered one; Projects/Agents keep it | be2c591c |
| WUX-28 | Add a key disabled with "Unlock the vault first" while locked (unit) | e29bf1f9 |
| NEW-4 | Follow-up rows carry a ↻N badge in front of the title | e29bf1f9, 31c5d214 |
| WUX-16 | ID and project links start on their header's text edge | 8174f677 |
| WUX-20 | Providers, Accounts and registered providers/agents use the shared status badge | 8174f677, 6547c795 |
| WUX-32 | Architect slot never held reads as one sentence; names no longer repeat an identical id | fd57abee, a240aab7 |
| NEW-6 | Reviewer requests are numbered review history under the checklist, not ticked criteria | a240aab7 |
| WUX-11 | Connections lists "Coding CLIs on this machine" (install, version, cost, worker state, link to Agents). Found and fixed on the way: Antigravity was never registered as a worker (discovery id `antigravity` vs adapter `agy`), and a Grok-backed `cursor-agent` showed as installed | d967dbda, 300d3c14 |
| NEW-5 | Overview task titles end in "…"; no stray mark after the state badge | d967dbda |
| WUX-27 | Plugins, Skills and Knowledge search use the shared empty state (icon, title, body; Retry on a retryable search error) | ab2bc42e |
| WUX-30 | Setup footer: Start over (ghost, left) … Skip for now, Continue (right), 8 px gap | ab2bc42e |
| WUX-31 | Architect plan: Task weight label, select and Check again form one control row (unit; not checked live) | ab2bc42e |
| WUX-33 | Role reasons in plain words on Roles and Setup (e.g. "Best eligible model (no chain set)"); "Saved roles shown" once. The inline editor is unchanged (drawer not done) | 7a9aa999 |

Still open after this pass: WUX-14, 17, 19, 22, 23, 24, 26, 34, 35, 36, the WUX-33 drawer editor and the S3 items.
