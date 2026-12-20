# Design: guided-onboarding-and-plain-ux

## Changes
1. **Start-here panel on Overview (when no project or setup incomplete):** three unmistakable action cards:
   - *Start from an idea* → opens AI Requirements Chat (or setup wizard if no provider yet).
   - *Open an existing project* → opens the folder browser modal.
   - *Set up a free/paid AI provider* → opens guided Setup wizard with live status (e.g., detected OmniRoute/Claude/Codex/OpenCode).
2. **Lifecycle strip:** plain-language visual stepper `1. Idea & BRS → 2. OpenSpec → 3. Build → 4. Test & Review → 5. Deploy` showing where the active project currently stands and the single next action.
3. **Plain-language glosses:** inline tooltips/subtitles explaining `free-only policy`, `reviewed overlay`, `task branch`, `sandbox L0/L1/L2`, and `architect lease` at first sight.
4. **One-command launch (`devweft start`):** convenience CLI command that ensures `serve` is running (reusing if already alive), waits for health, prints the one-time Web UI URL, and optionally opens the browser or attaches the TUI (`--tui`). Never auto-installs tools or mutates global configs.
