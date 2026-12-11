# M10-03 setup wizard + providers hub — screenshot evidence

Playwright captures of the new Setup wizard (Detect / Recipe / Key /
Plugins / Done) and the Providers hub at 390 px and 1440 px in both
themes (dark = default indigo-night, light), plus the Dashboard.

- Naming: `<view>-<width>-<theme>.png` (e.g. `setup-detect-1440-dark.png`,
  `providers-390-light.png`, `dashboard-1440-dark.png`).
- 28 PNGs total; `manifest.txt` lists them in capture order (the
  manifest equals the files on disk).
- Captured 2026-12-11 against a LIVE `devweft serve` (port 8791)
  started from this worktree with a scratch `DEVWEFT_HOME` holding
  only project `demo`. **All data in these shots is real**: the
  discovery scan probed this machine's actual agents (OpenCode,
  Claude Code, Codex, Cursor Agent), gateways (OmniRoute reachable
  but auth-required; Magpie not reachable) and local servers
  (Ollama reachable with one model, LM Studio not reachable);
  recipes, plugin offers (TokenEconomizer, Elephant-Goldfish) and
  the roles preview are the server's real answers. No fixture server
  was used. Machine-local values (paths, ports, model ids) therefore
  vary if re-captured elsewhere.
- Navigation was driven via the command palette (Ctrl+K) plus the
  wizard's own step nav, so the same path works at 390 px (bottom
  bar) and 1440 px (sidebar). A fresh one-time bootstrap URL was
  minted per browser context (each is single-use); none is recorded
  here. Theme was seeded via `localStorage["devweft-theme"]`;
  `prefers-reduced-motion` was emulated (static aurora, no blur).
- Chromium: `~/.cache/ms-playwright/chromium-1255` via the workspace
  `playwright` install (present; no skip).

Behaviour proven by the captures:

- **Setup rail + sticky step nav**: `Detect` current on load
  (`setup-detect-*`), later steps marked done (✓) as the flow
  advances (`setup-key-*`, `setup-done-*`); state is icon + label,
  never colour alone. Skip / Continue / Start over footer on every
  step.
- **Detect**: real agent cards (installed + version/path/sign-in,
  "Not installed" for Gemini CLI), gateway cards with the
  "Needs a key" badge on OmniRoute, per-provider Test buttons,
  collapsible groups (Hide agents/gateways/local servers), device
  line with scan timestamp, Rescan button.
- **Recipe**: the five bundled recipes (Free student, Offline &
  private, OmniRoute gateway, Magpie gateway, Subscription power
  user) with audience/cost/evidence metadata; plan + apply are
  exercised by the unit/render tests (post bodies pinned), not
  clicked through here (applying would write config on this
  machine).
- **Key**: shown because OmniRoute reported `authRequired` —
  gateway radio, labelled password field ("Paste the provider
  key"), save + Test buttons, Vault link. No secret was typed or
  sent during capture; the sent-once/last-4 contract is pinned by
  `test/api.test.ts` and `test/setup-render.test.ts`.
- **Plugins**: real ADR-042 offers with licence, summary and
  disclosed changes; per-agent state ("Installed" / "Not installed
  — not installable (…)" with the server's reason). No install was
  confirmed during capture (it would mutate agent config); the
  confirm-dialog → install → commands-run flow is pinned by tests.
- **Done**: real roles preview — every role currently blocked
  ("ranked-default-none" on this machine before any recipe is
  applied), computed timestamp shown.
- **Providers hub**: gateway/local rows with health badges
  (Needs a key / Not reachable / Reachable · 1 model — icon +
  label), model lines, per-row Test buttons, "Open the Vault"
  link. Reviewed-overlay badges appear when overlay rows match a
  provider; the scratch home has none yet, so none show (covered
  by `test/providers-render.test.ts`).
- **Dashboard**: no first-run banner, correctly — Ollama is a
  usable provider on this machine (reachable, one model, no auth
  required), so `firstRunBannerVisible` is false. The banner path
  is pinned by `test/setup-model.test.ts`
  (`hasUsableProvider`/`firstRunBannerVisible` scenarios).

390 px: bottom bar + cards stack; the step nav wraps; the key
step's password field and buttons stay reachable (the fixed bottom
bar overlaps mid-scroll content in the full-page capture, which is
the shell's established behaviour at this width).
