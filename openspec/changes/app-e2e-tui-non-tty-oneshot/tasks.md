# Tasks

## 1. Tests first

- [ ] 1.1 TUI/CLI test: non-TTY stdout → bounded plain lines, exit 0, no live-follow subscription. Verify: fails pre-fix (hangs / follows).

## 2. Implementation

- [ ] 2.1 `devweft tui` entry (`packages/devweft/src/cli/index.ts` + tui module): non-TTY branch reuses bounded replay (status `--project` shape); TTY Ink path unchanged.

## 3. Verification

- [ ] 3.1 Targeted tests; `npm run lint`; `npm run typecheck`.
- [ ] 3.2 Manual: piped `tui` terminates with exit 0; PTY run interactive (replay `tui-pty.py` from evidence).
- [ ] 3.3 `openspec validate app-e2e-tui-non-tty-oneshot --strict` clean.
- [ ] 3.4 Lead-architect review before archive; worker does not commit.
