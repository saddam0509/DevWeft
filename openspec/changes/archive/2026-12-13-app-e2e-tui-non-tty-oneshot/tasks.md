# Tasks

## 1. Tests first

- [x] 1.1 TUI/CLI test: non-TTY stdout → bounded plain lines, exit 0, no live-follow subscription. Verify: fails pre-fix (hangs / follows).

## 2. Implementation

- [x] 2.1 `devweft tui` entry (`packages/devweft/src/cli/index.ts` + tui module): non-TTY branch reuses bounded replay (status `--project` shape); TTY Ink path unchanged.

## 3. Verification

- [x] 3.1 Targeted tests; `npm run lint`; `npm run typecheck`.
  - `tui.test.ts` 20/20 (3 new D4 tests), `client.test.ts` + `tui/app.test.ts` + `tui/model.test.ts` 64/64; `npm run lint` exit 0.
  - `npm run typecheck` exit 1 with the 4 pre-existing `serve.test.ts` `__complete` errors — identical on the clean `e63a955` base (verified via stash), zero new errors from this diff.
- [x] 3.2 Manual: piped `tui` terminates with exit 0; PTY run interactive (replay `tui-pty.py` from evidence).
  - Piped: real entry (`node packages/devweft/src/main.ts tui --project e2eproj`) against a stub controller holding the SSE stream open after `replay-complete` → exit 0 in <10 s, stdout exactly the 2 replayed plain lines, 1 events GET, no hang.
  - PTY: real entry in `pty.fork` (120×30, same harness shape as evidence `tui-pty.py`) against the stub → Ink UI rendered (header/tabs/project), ↓+Enter sent, Ctrl-C → exit 0, still interactive. (The evidence `tui-pty.py` targets the packaged SEA binary at `/tmp/devweft-app-e2e-sadi/bin/devweft`, which a source change cannot rebuild here; the same PTY flow was replayed against `main.ts`.)
- [x] 3.3 `openspec validate app-e2e-tui-non-tty-oneshot --strict` clean.
- [x] 3.4 Lead-architect review before archive; worker does not commit.
