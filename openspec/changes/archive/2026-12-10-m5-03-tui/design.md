# Design — M5-03 terminal interface

Implements the living `tui` spec (ADR-020, ADR-018, ADR-017) as `devweft tui`: an Ink 8 bounded live view over the loopback SSE stream, with plain `logs -f` remaining the full-history surface. No ADR conflicts; no controller changes.

## Decisions

1. **Two layers, one module.** `packages/devweft/src/tui/` holds (a) pure state logic with no Ink/React imports (`model.ts`: bounded buffer, pane/focus/scroll model, keybinding map, status derivation, approval gate; `render.ts` formatters) and (b) the Ink app (`app.tsx` → shipped as `.ts` with `React.createElement`, because Node 24 has no `.tsx` loader — verified in this worktree). Tests cover (a) directly and (b) through Ink's `render` with fake stdin/stdout streams (PassThrough with `columns`/`rows`/`isTTY`), following the ADR-020 gate harness shape. The pure layer carries the deterministic scenario proofs; the Ink layer is a thin renderer over it.
2. **Bounded panes, never `<Static>`.** Each pane keeps a fixed window (default 30 lines, the ADR-020-tested gate size) of the most recent rendered lines; older lines leave the pane (full history stays in the store, reachable via `logs -f` / web UI). The total received count is kept separately and shown in the status bar, so memory stays flat under a 10,000-line burst (ADR-020 measured ~34 KB/line for `<Static>` accumulation).
3. **Client of the loopback API only.** `cli/tui.ts` connects with `LoopbackClient` (livedata discovery, bearer token, version check, loopback-only gate), follows `/v1/events` resumed by `Last-Event-ID`, and reads tasks via `GET /v1/tasks?project=…` when a project is given. The store is never opened (ADR-017 single writer); there is no fallback to local files.
4. **Non-TTY / init-failure degradation.** When stdin or stdout is not a TTY, or Ink fails to initialise, `devweft tui` streams plain sanitised lines (same `render.ts` formatters, no box-drawing, no ANSI) and never blocks on keyboard input — the `logs -f` shape. The decision is made before any render call.
5. **Keyboard-only, paste-literal.** Documented keybindings shown in the help line: `q`/Ctrl-C quit, `Tab`/`1`/`2` switch pane, `↑`/`↓` (and `PgUp`/`PgDn`) scroll, `a` approve-with-confirmation, `r` refresh tasks. Ink's `useInput`/`usePaste` separate bracketed paste from keystrokes: pasted text arrives as one string and is inserted as literal (sanitised) text into the active pane's detail line; embedded newlines never trigger submission or execution. (`useInput` also receives a multi-char paste as one call when no paste handler is active — with `usePaste` mounted, paste content is never forwarded to `useInput`.)
6. **Resize.** `useWindowSize` re-renders panes at the new dimensions within one frame; pane focus, scroll offset and connection state live in the pure model, untouched by resize, so no line is lost or duplicated (the stream continues; only the visible window recomputes).
7. **Approval = show-then-confirm, server-authoritative.** `a` shows the selected gate item (id, status, branch, actor `cli`) and requires an explicit `y` before exactly one `POST /v1/tasks/<id>/approve-merge`. The controller's `admit()` scope gate (and today's 501 `protected-approval-unavailable`) is authoritative: refusals render the error-envelope message in the status/detail line and change no state (EXECUTION scenario 8). The pure `model.ts` gate mirrors the web UI's `canApprove` discipline: without `local`/`approve` scope the control is not offered.
8. **Untrusted text is data.** Every rendered line passes through the CLI sanitiser (`cli/render.ts` `sanitize()`, imported through the sibling module — same package, cross-module via `index.ts` only where the boundary checker requires; the tui formatter reuses it through `tui/index.ts` re-export discipline) so ANSI/OSC/markup in a line can never alter borders or retitle the terminal. Ink text children are literal strings.
9. **Exit codes.** Unreachable → 4, not admitted → 3, usage → 2, other failures → 1, clean quit → 0 (the `cli` contract). `--json` with `tui` is a usage error in the interactive path and emits JSON lines in the degraded path (one object per event line).

## Dependencies (exact pins, installed only in this worktree)

| Package | Version | Licence | Purpose |
|---|---|---|---|
| ink | 8.0.0 | MIT | Terminal renderer (ADR-020) |
| react | 19.3.1 | MIT | Same pin as `packages/web` (ADR-019) |
| @types/react | 19.3.1 | MIT | React types (already in the lockfile via `packages/web`) |

`ink` is a runtime `dependencies` entry of `packages/devweft` (the TUI ships in the npm package; ADR-020 notes Ink needs top-level await — the SEA/Node 26 ES-module entry is the packaging slice, while the npm/Node 24 path is kept working here and typechecked under the root tsconfig, whose include does not yet cover `.tsx` — hence `createElement` in `.ts`). Ink's transitive tree (yoga-layout WASM, react-reconciler, chalk, …) resolves from the root lockfile under the ADR-028 licence gate; all atoms are MIT/BSD/ISC (verified in the lockfile after install). `THIRD-PARTY-NOTICES.md` is regenerated by the release renderer (`collect` + `renderNotices` in `scripts/release.ts`) after `npm ci` and `web:build`, never hand-edited.

## Platform differences (Linux, macOS, Windows)

- Ink 8 requires Node ≥22 and uses yoga-layout WASM; no native build steps run (`--ignore-scripts` install verified in this worktree).
- Raw-mode stdin and bracketed paste behave per Ink on all three platforms (ADR-020 notes Windows VT input needs Node ≥24.2 — satisfied by the Node 24 target).
- The `tui` command refuses the full-screen view on any non-TTY regardless of platform; Windows/macOS terminal verification is not claimed by this slice (ADR-020 open item).

## Living-spec scenarios: covered here or deferred

Covered by a named test in this slice (`packages/devweft/src/tui/*.test.ts`, `packages/devweft/src/cli/tui.test.ts`):

- Bounded panes — "Flood of lines stays bounded" (model keeps 30-line window + total count after 10,000 events) and "Full history remains in the store" (degraded/`logs -f` path still streams every line; TUI keeps only the window).
- Keyboard — "Quit and navigate by keyboard" (key map + Ink harness `q` exits) and "Pane switching by keyboard" (focus marker is text `▸` plus border, not colour alone).
- Degradation — "Non-TTY stdout degrades to plain lines" and "Non-interactive stdin degrades" (plain lines, no ANSI/box chars, no keyboard block).
- Resize — "Resize preserves state" at the model level (focus/scroll/connection survive a size change; window recomputes) plus Ink `useWindowSize` re-render; a PTY-level resize burst is the ADR-020 gate's measurement, deferred.
- Paste — "Paste is literal, not executed" (Ink harness: bracketed-paste frame arrives as one literal string; embedded newline triggers no submission).
- Resume/status — "Resume after controller restart" (Last-Event-ID passed through `followEvents`; only missed events render) and "Unreachable controller is visible" (status shows unreachable; exit 4).
- Inert content — "Malicious line content stays inert" (sanitiser unit + rendered-frame assertion: status bar text survives a malicious line).
- Admission/approval — "Approval refused by admission in-TUI" (envelope message shown, no state change) and "Approval shows the item first" (confirmation gate before exactly one POST).

Deferred by design:

- PTY-level resize/burst timing and flicker measurement — the ADR-020 gate script (`docs/research/evidence/tui-gate/harness.py`) is the measurement surface; this slice proves the model invariants.
- Windows/macOS terminal and SEA (Node 26) packaging — ADR-020/ADR-038 packaging slice; npm/Node 24 verified here.
- Diff evidence in the approval confirmation — item identity/summary only (same limit as the CLI today).

## Testing notes

- Root `npm run check` must stay green with installed packages: the boundary checker requires every bare import in `packages/devweft/src/**` to be a declared dependency of that package — `ink`/`react` are declared in `packages/devweft/package.json`; tests inject fake streams/clients, no network beyond loopback fixtures.
- `npm run typecheck` (blocking since M1-15) must stay at 0 errors: the root tsconfig includes `packages/*/src/**/*.ts`; the Ink app uses `createElement` in `.ts` so it is typechecked, and Ink's shipped `.d.ts` types are used through its exports.

## Architect review (2026-12-10)

Reviewed the diff. Ink 8.0.0 and React 19.3.1 (same pin as packages/web), both MIT. Ink is loaded lazily only for the interactive TUI and falls back to plain lines without it. The TUI is a loopback API client and never opens the store. Event lines are sanitised of terminal control sequences, including before JSON encoding; panes hold a bounded window of recent lines, never `<Static>`. The licence gate refused `type-fest@5.10.0` `(MIT OR CC0-1.0)` (types-only, not loaded at runtime); the owner decided to read SPDX `OR` as a choice (ADR-028 amendment, change licence-or-expressions, 2e220ae), and the gate now passes. Merged docs/foundation (M6-04, M7-03, the gate change), resolving `cli/index.ts` to keep the tui, learn and remote commands. Reran: `tsc` 0 errors; `npm run check` 1406 pass / 0 fail; `release.ts check` ok (51 bundled components); `openspec validate --strict` valid.
