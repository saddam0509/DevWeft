# Design: web-tui-ux-polish

- D1: The panel lives in the existing Learn area (no new shell section, so the 22-section /
  9-area navigation contract is unchanged). It is a sibling of the flagship Learn view.
- D2: Reads use `GET /v1/packs` (read scope, no mutation, no network). Apply uses
  `POST /v1/packs/profiles/plan` first, then `POST /v1/packs/profiles/apply` with
  `approved: true` only after the user confirms. A read-only session cannot apply.
- D3: Colours stay on existing tokens (`--glass`, `--accent-1/2`, `--border-hairline`,
  `--dur-*`, `--ease-out`). Motion is short (120-320 ms), GPU-friendly transform/opacity,
  and fully removed by the existing `prefers-reduced-motion` block plus a panel-specific block.
- D4: No fake data: API failures show an alert banner; an empty install shows an empty state;
  unknown bytes show `unknown`.
- D5: TUI renderer stays pure data -> plain text (no ANSI, non-TTY safe), ready to wire into
  a palette view in a follow-up.
