# Design: project files, Overview KPIs and the unified model

See proposal.md for motivation. This document settles the mechanics the delta specs rely on.

## Context

- `GET /v1/dashboard` is assembled server-side in `packages/devweft/src/cli/serve.ts` (`dashboardView()`) from the store, supervision and quota views; the `DashboardSeam` type lives in `packages/devweft/src/api/api.ts`. Unknown values stay `null` (ADR-018, ADR-041 decision 5).
- Both surfaces currently re-derive the overview client-side: the Web UI via `overviewMetrics()` in `packages/web/src/dashboard.ts`, the TUI via `dashboardFromTasks()`/`dashboardSourceFrom()` in `packages/devweft/src/tui/dashboard.ts`. The 404-fixture fallback for older controllers is a settled contract on both sides.
- Registered projects carry an absolute `repositoryPath` (`projects.repository_path`, ADR-017). The checkout module already runs hardened git (`hardenedGitArgs`/`hardenedGitEnv` in `packages/devweft/src/checkout/index.ts`); the vault module owns the leak guard (`scanDiffText`, `SECRET_PATTERNS` in `packages/devweft/src/vault/leak-guard.ts`); the shared redactor lives in `packages/devweft/src/log/redactor.ts` (ADR-033).
- Tasks carry `branch`, `attempt`, and a durable `transition` event stream; reviews are rows (`reviews.verdict` null = queued, `pass`/`fail` once decided); integrations are recorded in the `integrations` table and as `integration-recorded` events; worker capacity comes from the controller's live `capacity()` probe (M6-01, ADR-023); quota reporting comes from `quotaView()` (ADR-021).

## Goals / Non-Goals

**Goals:**
- One server-computed `overview` view-model that both surfaces render verbatim, so Web UI and TUI cannot disagree.
- A local-scope files surface that is safe by construction: bounded, inside the project root and the `git ls-files` set, secret-free.
- Every KPI derivable from data the controller already stores; unknown stays `null`, never a guess.

**Non-Goals:**
- No file editing, writing, or upload in either surface; no built-in editor (owner decision 3) — the only spawn is the user's configured `editor.command`, through the audited open endpoint.
- No change to admission, scopes, CSP, SSE, or free-only eligibility. File content is local-scope only: remote principals keep `read` after admission strips `local` (`remoteScopes` in `admit.ts`), so a read-scope files route would leak content to remote sessions. KPIs stay read-scope.
- No TUI layout/brand migration (the Phase U TUI change owns layout and the owner mockup review); this change settles the shared data model only.

## Decisions

### D1 — The `overview` view-model rides `GET /v1/dashboard` as one additive field

The dashboard response gains `overview: OverviewView` (kebab-free, camelCase like its siblings):

```
overview: {
  projectId: string | null,          // selected project echoed; null = all projects
  reviewQueue: { count: number, oldestAgeMs: number | null } | null,
  firstPassRate: { passed: number, decided: number } | null,   // null rate when decided = 0
  workerUtilisation: { active: number, capacity: number | null } | null,
  freeQuotaHeadroom: Array<{ accountId: string, remaining: number | null, unit: string | null }> | null,
  integrations: { today: number | null, trend: Array<{ day: string, count: number }> } | null,
}
```

The top-level `taskCounts` is NOT duplicated inside `overview` (security-review correction): it stays where it is, unchanged. `providers`, `freeRuns`/`paidRuns`, `architects`, `recentEscalations`, `tokenEconomizer` and `egmReview` keep their current shapes exactly. Additive only: an older client ignores the field; a newer client on an older controller sees it absent and falls back to the settled 404/derived behaviour. Server-computed, never client-derived (UF-14).

### D2 — KPI derivations (all from stored controller data)

- **Review queue age**: tasks in `awaiting-review`; age is `now −` the `created_at` of the latest `transition` event with `to = awaiting-review` for that task. `oldestAgeMs` is the maximum, `null` when the queue is empty. The reviews table's queued rows (`verdict IS NULL`) must agree; the transition stream is authoritative because it is the state change itself.
- **First-pass rate**: over tasks that have a recorded review verdict (`reviews.verdict = 'pass'`) and reached review at least once: `passed / decided`, where `decided` counts tasks whose first recorded verdict exists. A `fail` on any attempt counts as not-first-pass for that task (the first verdict decides). Reported as `{ passed, decided }` counts so surfaces show the fraction, never a bare percent without its denominator. `null` when no verdict has ever been recorded.
- **Worker utilisation**: `active` = tasks in `leased`/`running` (the same set the dashboard `agents` field lists); `capacity` = the live `capacity().workers` probe value when the controller has one, else `null`. The tile stays visible either way — surfaces show the active count with capacity `—` and no ratio when the probe is absent (security-review correction). Never divide by an invented denominator; never clamp above 1 silently.
- **Free-quota headroom**: from `quotaView()` rows whose provider/model is free-eligible under the existing catalogue+overlay price class (ADR-021): `remaining` number and `unit` when the reader reported them, else `null` per account. Accounts with no reader report `remaining: null` and are listed with the reason the quota view already carries; nothing is extrapolated.
- **Integrations today + trend**: `today` counts `integrations.merged_at` within the server's local calendar day; `trend` is per-day counts for the trailing 14 days (zero-filled days included — a day with a stored zero is data; days before any integration exists are still reported as 0 because the store, once it exists, answers the question). `null` only when the integrations table cannot be read (older store), keeping the honest-absence rule.

All five KPIs are computed in one read-only pass in `dashboardView()` alongside the existing assembly; no new store queries beyond `listEvents`/reviews/integrations reads that already exist.

### D3 — Files listing: git-aware, bounded, root-confined

New endpoints (LOCAL scope, behind `admit()`, standard envelope, ADR-018) — local because admission strips only `local` from remote principals, so a read-scope route would serve file content to remote sessions:

- `GET /v1/projects/:id/files?after=<lastPath>` → `{ entries, nextCursor, truncated }`
- `GET /v1/projects/:id/files/preview?path=<rel>` → `{ path, kind, truncated, content? }`
- `POST /v1/projects/:id/files/open` `{ path }` → audited editor spawn (D6)

Rules:
- **Membership before containment.** The authoritative set is `git ls-files -z --cached --others --exclude-standard` (tracked plus untracked-not-ignored; `.gitignore` honoured by git itself, including nested ignore files). A path that is not a member — dotfiles like `.env`, `.git/config` — is refused before any filesystem touch, so a direct request for an ignored secret file never reaches a read. Listing derives from this set, not from porcelain status.
- `path` is project-relative, POSIX-normalised. Resolution happens against the project's `repositoryPath` with `realpath` containment: any `..`, absolute path, symlink escape, or unknown project → error envelope, nothing read. Windows: drive letters rejected, backslashes normalised, `realpath` containment identical (ADR-023).
- Each entry: `{ path, kind: 'file'|'dir', sizeBytes|null, gitStatus: 'clean'|'modified'|'staged'|'untracked'|'conflicted'|null, touchedBy: [{ taskId, change: string|null }] }`. `gitStatus` comes from a separate hardened `git status --porcelain` join keyed by path (null when git cannot answer); membership never depends on status. Directories are synthesised from file paths; an empty directory shows as an empty state, not an entry.
- Bounds: page size 200 entries, **keyset cursor** = the last sorted path of the page (`after=<path>`), `truncated: true` when more remain; max depth 32, max entries scanned 50 000 (beyond that the listing answers with the bound named — never a partial silent list). A tree changing between pages may shift results across the boundary; each page is a fresh `ls-files` snapshot and claims no completeness. No listing cache (files change under the reader); only branch diffs are cached (D5).
- All git runs use `hardenedGitArgs`/`hardenedGitEnv` (fsmonitor and hooks disabled, `core.fsmonitor=false`), since the project tree is agent-writable.
- Symlinks inside the root pointing inside are listed by their link path; preview and open follow the same containment check after `realpath`.

### D4 — Preview: membership-checked, open-once, raw-text scanned

- **TOCTOU-safe read.** After membership (D3) and `realpath` containment pass, the file is opened ONCE with `O_RDONLY|O_NOFOLLOW`-equivalent flags; `fstat` on that handle must show a regular file (FIFOs, devices, and sockets are refused) and its dev+inode must equal the `realpath` stat taken moments earlier — a swapped file fails closed. At most 256 KiB + 1 byte is read from the handle; the extra byte proves truncation without a second stat-then-read race.
- Text detection: extension allowlist (source/config/text/markdown/json/yaml/toml…) **and** a NUL-byte sniff of the first 8 KiB; anything else → `kind: 'binary'`, no content, surfaces say "binary file — open in editor". Cap 256 KiB returned, `truncated: true` beyond.
- **Raw-text secret scan, failing closed.** `scanDiffText` is NOT used: it only examines `+` lines of a unified diff, so a secret sitting on an unchanged line would pass. Instead the whole previewed text is scanned against `SECRET_PATTERNS` plus every registered vault secret value; any match → `kind: 'secret'`, no content (fail-closed, consistent with the completion leak guard, ADR-041 decision 2). By name, before any read: `.env*`, `*.pem`, `*.key`, `id_*`, `*.p12`, `.npmrc`, `.netrc` are refused as `kind: secret` even when tracked (a committed `.env.example` is still never previewed; the owner opens it in their editor). Survivors pass the shared redactor (`createRedactor` + registered vault secrets, ADR-033).
- Ignored secret files (`.env`, key files) never appear in the listing at all (D3 membership); a tracked file matching a pattern still appears in the tree with its badge, but its preview is refused per above.

### D5 — File → task/Change links: branches + integration records, diffs cached by head SHA

`touchedBy` answers UF-12's "which task/change touched this file" from two sources:
- **Live branches**: for each non-terminal task with a branch (`task.branch`), `git diff --name-only <targetBranch>...<task branch>` (hardened git args). Results are cached keyed by branch-head SHA — a page request whose branch heads are unchanged never re-diffs; paging is free.
- **Integration records**: merged tasks whose branches may already be deleted still link, from the `integrations` table rows joined with their `integration-recorded` events (merge SHA, task, project). The files a merged task touched come from diffing its recorded merge commit against its parent, or from the recorded branch tip while it still exists.
- A file's `touchedBy` lists the tasks from either source, newest first, capped at 5. `change` comes ONLY from stored task data (the task row's stored change reference); when absent it is `null` — never inferred from branch names, directory names, or id prefixes.
- Cost bound: at most 50 branch diffs per cache miss; beyond that `touchedBy` is null for new heads (cached entries still serve) — listing correctness never depends on links.

### D6 — "Open in editor" is a controller endpoint over a configured argv

`POST /v1/projects/:id/files/open` `{ path }` (LOCAL scope):
- The path passes the same membership + containment checks as preview (D3/D4) BEFORE any spawn; the absolute path handed to the editor is the resolved containment-checked path, never raw client input.
- The argv comes from the new user-only config key `editor.command` (default empty). Unset → refuse with a message naming `set editor.command`, spawn nothing. Set → spawn with `shell: false`, `detached: true`, argv parsed from the configured string (no shell interpretation ever).
- Every successful spawn records an audit event (project, path, actor, argv head).
- Both surfaces call this one endpoint: the Web UI's Files-tab button and the TUI's open action. No `vscode://` or other protocol link is offered anywhere (security-review correction); CSP unchanged.
- Rationale vs. the earlier client-handoff design: a browser protocol link (`vscode://`) silently depends on OS handler registration and behaves inconsistently across platforms; a configured argv is auditable, cross-platform, and identical from both surfaces (UF-14). The owner decision "no built-in editor" still holds — DevWeft ships no editor, it launches the user's.

### D7 — Both surfaces render the shared model; derivations retire

- Web UI: `overviewMetrics(data)` is replaced by reading `data.overview`; the files view is a new SectionId-less surface inside the Project detail page (a "Files" tab beside Overview/Git & GitHub/Onboarding/Danger zone — extending the existing `Project detail page with tabs` requirement) and reachable from the command palette. Loading/empty/error states per list; keyboard tree navigation (arrows/Enter, roving tabindex); WCAG 2.2 AA; status never colour-alone (badge text + glyph); motion tokens from brand-guide §05, reduced-motion honoured.
- TUI: the dashboard module consumes `overview` when present, renders the KPI strip (brand-guide §04) and a files pane (project tree, §04) in the layout the Phase U TUI change owns; this change only binds the model. The 404 fixture fallback (`dashboardFromTasks`) stays for older controllers and is labelled derived, exactly as today.

## Risks / Trade-offs

- [Huge monorepos] → bounds in D3/D5; listing answers with `truncated` and the bound named rather than timing out silently. One `ls-files` snapshot per page is the accepted cost; keyset paging means a changing tree shifts results across a boundary, deterministically, never silently duplicating a whole listing.
- [Branch-diff cost for `touchedBy`] → cached by branch-head SHA, capped at 50 diffs per miss; correctness of listing/preview never depends on links.
- [Preview false refusals on fixtures] → accepted fail-closed trade (D4 raw-text scan + name refusal); the tree still shows the file and its git badge, and Open-in-editor remains available.
- [Editor spawn abuse] → local scope, membership+containment before spawn, shell-free detached argv from a user-only config key, audited. A remote principal can never reach it (admission strips `local`).
- [Clock/day boundary for "today"] → server local day, documented; surfaces show the date beside the count.
- [Older controller without `overview`] → additive field; both surfaces keep today's honest-absence behaviour.

## Migration Plan

Additive API change (ADR-018): new field on `GET /v1/dashboard`, three new local-scope routes (list, preview, open), one new user-only config key. Rollback = deploy the previous controller; new clients fall back to derived fixtures (TUI) and `—` tiles (Web UI) only for the new KPIs. No store migration: every source table/event already exists.

## Open Questions

- GitHub issue number: none yet; the lead architect opens it at integrate time (traceability updated then).

No open question changes the specs, the approach, or the task breakdown. (The former worker-utilisation open question was settled by the security review: tile visible, capacity `—`.)
