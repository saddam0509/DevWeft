# Tasks

## 1. Models (tests first)

- [x] 1.1 `knowledge-search.ts` + `knowledge-search.test.ts`: query building, kind set, highlight segments, selection movement, state classification (no-index vs empty vs error)
- [x] 1.2 `skill-registry.ts` + `skill-registry.test.ts`: registry row text, command matrix by state, command bodies, confirm copy, rollback candidates
- [x] 1.3 `models-catalogue.ts` + `models-catalogue.test.ts`: price class (unknown = paid), eligibility reasons, filters, overlay form validation (mirrors `validateOverlayEntry`)

## 2. Views (render tests)

- [x] 2.1 `knowledge-search-view.ts` + render test: query/kind controls, highlighted results, empty/no-index/error states, keyboard handlers wired
- [x] 2.2 `skill-registry-view.ts` + render test: registry table, state-gated actions with confirms, paths table, inert malicious text
- [x] 2.3 `models-view.ts` + render test: catalogue table, filters, refresh button, overlay form with inline errors

## 3. Wiring

- [x] 3.1 `api.ts`: search/registry/paths/catalogue/models/refresh/overlay-entry helpers on `getJson`/`sendJson`
- [x] 3.2 `main.tsx` containers + section/tab routing per architect decision; keep intake list (SkillsView) intact
- [x] 3.3 `styles.css`: append `/* cb7cb84c web-knowledge-catalogue */` `.kn-` block at end

## 4. Verify

- [x] 4.1 `npm run check` green (2184 pass / 0 fail / 26 skip); `openspec validate web-knowledge-catalogue --strict` valid; typecheck + touched-file lint clean
- [x] 4.2 Live serve on a copy of the test home; Playwright screenshots 1440 dark / 1440 light / 390; real search if the home has an index, else no-index state; inspect and report

## Progress notes

- 2026-12-14: claimed cb7cb84c; graphify queries run; API contracts read
  (knowledge-search handler, skill registry serve handler + CLI,
  catalogue/overlay/models handlers + `priceClass`/`eligible`).
- 2026-12-14: architect answered the tab question — new SectionIds
  `knowledge` (first Knowledge tab) and `models` (Providers tab);
  do NOT touch nav/shell tab rendering (R-N07 rebuilds it).
- 2026-12-14: model layer done (knowledge-search.ts, skill-registry.ts,
  models-catalogue.ts; 31 tests green). Two test-caught fixes:
  moveSelection(-1,-1) stays -1; no-index matches server's
  "not implemented" 501 text.
- 2026-12-14 (post-compaction): context restored via graphify refresh +
  checkpoint summary; model tests re-verified before resuming views.
- 2026-12-14: live verification on a copy of the real2 test home
  (SEA binary, DEVWEFT_HOME scratch copy; server stopped by PID).
  The demo project's knowledge index exists but its FTS tables are
  empty (0 files), so the live search shows the explicit empty state
  ("No matches...") rather than hits — render tests cover populated
  results/highlighting. Screenshots captured and inspected:
  1440 dark (Knowledge search idle + empty result), 1440 light
  (Providers > Models, Knowledge > Skills registry), 390 mobile
  (Knowledge search via More sheet).
- 2026-12-14: late fixes after inspection — no-index hint now states
  the index is built on first use (serve.ts lazy construction; there
  is no `knowledge sync` CLI subcommand) and points at the real CLI
  search command; registry section no longer nests a second `.panel`
  inside the Skills panel (`.kn-registry` separator + h3).
- 2026-12-14: final gates — `npm run check` 2184 pass / 0 fail /
  26 skip; typecheck clean; targeted web tests 76/76;
  `openspec validate web-knowledge-catalogue --strict` valid.
- 2026-12-14: architect pre-merge corrections applied and re-verified.
  (1) Models: `Refresh catalogue` is now the quiet secondary
  (`.kn-btn-secondary`); `Record reviewed entry` is the sole
  `btn-primary`; the overlay description sits under its heading
  (`.kn-form-heading` / `.kn-form-note` stack at `flex-basis: 100%`).
  Two new render tests pin one-primary + heading/note order.
  (2) Live search evidence: registered a fresh scratch git project
  (`probe-zephyr`: README, Markdown spec, TypeScript file sharing
  "quokka"), triggered the lazy index build via onboarding analyse,
  and captured dark 1440 with 3 real highlighted hits (spec/code/doc)
  plus ArrowDown keyboard selection (`dark-knowledge-hits.png`).
  Copy decision: the search response is `{projectId, source, results}`
  only — no indexed-file count — and the learning-aids `state` is
  masked while learning is off (`learningOn:false` ⇒ `not-indexed`
  even after sync), so 0-indexed and no-hit states are NOT
  distinguishable through the API; `No matches for "<query>"` kept
  unchanged, limitation reported to the architect.
  (3) Live Models table: submitted `acme/fast-1` (local, zero cost,
  32000 context) through the overlay form; the entry lands in
  `reviewed-overlay.json` immediately but `GET /v1/overlay` reads
  store rows synced only by catalogue refresh (opt-in
  `catalogueRefresh`), so the scratch home was seeded with a snapshot
  file + the opt-in flag. Refresh loaded the snapshot, and the table
  now shows both rows: acme/fast-1 `free`/`eligible`/`tools: yes`
  (source snapshot) and omniroute/coding-free-fallback
  `paid (unknown price)`/not-eligible (source overlay (local))
  (`light-models-populated.png`). Rebuilt web bundle + SEA before
  these runs.
- 2026-12-14: post-correction gates — `npm run check` 2181 pass /
  0 fail / 29 skip (2210 total); typecheck clean; targeted web
  suites 54/54 (incl. the 2 new correction-1 tests); lint clean for
  all touched files (6 pre-existing errors in untouched
  tasks-sheet.tsx / roles-view.ts / task-notes.test.ts);
  `openspec validate web-knowledge-catalogue --strict` valid.
