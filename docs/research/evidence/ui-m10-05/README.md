# M10-05 live dashboard + vault page — screenshot evidence

Playwright captures of the **Dashboard** and **Vault** views at
390 px, 1024 px and 1440 px in both themes
(`dashboard-<width>-<theme>.png`, `vault-<width>-<theme>.png` —
e.g. `dashboard-1440-dark.png`), taken 2026-12-11 against the built
`packages/web/dist` served by a real `devweft serve` running from
this worktree with a scratch `DEVWEFT_HOME` under `/tmp/opencode`.

## What is real vs fixture

- **Everything in these captures is live data — no fixtures.**
  - `GET /v1/dashboard` answers 200: KPIs are all `0` (no agents are
    running in the scratch home), the board shows the one seeded
    task's state (`ready 1`) with the count-linked column —
    "1 tasks — view in Tasks" (the M10-05 board fix: a
    count-only state links instead of claiming "No tasks in this
    state."), provider health, escalations and the TokenEconomizer
    panel render their honest empty states. There is **no fixture
    banner** in any dashboard capture.
  - `GET /v1/vault/status` + `GET /v1/vault/keys` answer from the
    real vault backend on this host. This host has no OS keychain
    tool (`secret-tool` absent), so the scratch serve ran with the
    encrypted-file fallback (`Backend: Encrypted file` in the
    captures) — real state, real rows: one key seeded through the
    CLI (`openai`, label "evidence m10-05", fingerprint `…0000`).
    The secret value was only ever piped to `devweft key add` on
    stdin and appears **nowhere** in these captures or this README.
  - The TokenEconomizer panel shows its calm empty state
    ("TokenEconomizer is not reporting yet. Enable it under
    Setup > Agent plugins" + `devweft setup plugins`) because
    nothing reported `tokenEconomizer` rows — no savings figure is
    estimated anywhere (ADR-042).

## How captured

Chromium `~/.cache/ms-playwright/chromium-1255`, headless,
`prefers-reduced-motion: reduce` emulated, theme seeded via
`localStorage["devweft-theme"]`. Each context minted a fresh
one-time `/ui?t=` link via `devweft ui` (read from the scratch
data dir, never printed or recorded) and exchanged it for the
session cookie. Vault was reached through the sidebar at desktop
widths and the command palette at 390 px.

One benign 404 in the console log during capture: the favicon
(no route for `/favicon.ico` in the static server) — not a view
asset.
