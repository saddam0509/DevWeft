# Tasks

## 1. Canonical token source and parity checks

- [x] 1.1 Record the original logo's SHA-256 (`sha256sum "DevWeft Logo.png"`) into `docs/research/evidence/brand-design-system/INTEGRITY.md` before any asset work; verify the recorded digest recomputes identically and the file is unchanged (1254×1254 RGBA).
- [x] 1.2 Create the canonical `brand.tokens.json` (repo-level location per design D1/open question) with the supplied primitives, dark/light semantic roles, status mapping, spacing/radius/motion and font stacks from root `DESIGN.md` §03–04; verify a node script reads it and prints every required key/value from the brand-design-system spec scenarios.
- [x] 1.3 Add a deterministic parity check (script or test) proving each surface projection matches the canonical source; verify it passes on the committed values and fails when a hex is perturbed in a scratch copy.
- [x] 1.4 Extend the shared contrast table/check to all canonical dark+light text pairs and post-mix status tints (reuse `packages/web/src/tokens-contrast.ts` luminance/blend logic); verify `node --test` on the contrast test reports ≥4.5:1 text / ≥3:1 large-text pairs and fails on a deliberately weakened pair.

## 2. Web UI token re-pointing (packages/web)

- [x] 2.1 Rewrite `packages/web/src/tokens.css` values from the canonical source (dark-first default, light theme, supplied status tokens; glass kept only where composite pairs pass); verify `npm run web:test` token/contrast tests pass and no former indigo/aurora hex remains except documented decorative composites.
- [x] 2.2 Update `packages/web/src/tokens-contrast.ts` pairs to the shared table incl. glass composites and status tints; verify the contrast test names every shipped pair and passes AA in both themes.

## 3. Website contract reconciliation (packages/website)

- [x] 3.1 Rewrite `packages/website/docs/DESIGN.md` to lock the shared tokens (remove pine/ochre table and violet ban, keep anti-slop/Google-Fonts-ban rules); verify the doc lists all six primitives, both theme roles, font stacks with fallbacks, radius/spacing.
- [x] 3.2 Re-point `packages/website/src/styles.css` custom properties at the canonical values; verify `npm run website:test` and `npm run website:build` pass and `#0c1210`/`#d9a441` no longer appear as brand tokens.
- [x] 3.3 Update website tests (`test/landing.test.ts` brand-asset assertions) for the derivative assets and shared tokens; verify tests pass, built CSS matches the canonical source, and source/build scans find no `fonts.googleapis.com`/`fonts.gstatic.com`/analytics hosts.

## 4. TUI palette adapter (packages/devweft)

- [x] 4.1 Map `PALETTE` tones in `packages/devweft/src/tui/app.ts` to canonical semantic/status tokens (truecolor with ANSI floor; high-contrast unchanged in behaviour); verify `node --test packages/devweft/src/tui/model.test.ts packages/devweft/src/tui/app.test.ts` passes incl. theme-cycle and help-overlay scenarios.
- [x] 4.2 Add a palette-parity test (tone → canonical token, allowing documented quantisation) and confirm the header renders the `DevWeft` text wordmark with no image/icon-font dependency; verify a PTY/`NO_COLOR` run emits no ANSI colour and statuses remain glyph+word legible.

## 5. Derivative logo assets

- [x] 5.1 Draw simplified vector derivatives (emblem, light wordmark, horizontal lockup, monochrome dark/light) as new SVG artwork under the website brand assets path; verify each renders identifiably at 16px on light/dark/grayscale/high-contrast checks and ≥25% clear space, with provenance documented as simplified original artwork (no trace claim).
- [x] 5.2 Export app-icon sizes 16/24/32/48/64/128/256/512 from the simplified emblem; verify all eight files exist, are square with optical padding, and the 16px export stays legible.
- [x] 5.3 Confirm the original PNG is untouched (digest from 1.1 recomputes identically) and confined to light-surface hero/about usage; verify via `sha256sum` and a source scan for PNG references on dark surfaces.

## 6. Validation and handover

- [x] 6.1 Run `openspec validate brand-design-system --strict` and fix until clean; run targeted suites (`web:test`, `website:test`, TUI tests, lint) and record results in this file. — architect tail (2026-12-15): strict valid; `web:test` 771 tests / 766 pass / 0 fail / 5 skipped; `website:test` 193 / 191 pass / 0 fail / 2 skipped; TUI tests inside `npm run check` green @ `4fb6e44` (3222 tests, 3193 pass / 0 fail). Repo-wide lint is red on 54 pre-existing unused-var/useless-fallback errors (e.g. `packages/web/src/palette.ts`, `tasks-sheet.tsx`, `tui/lifecycle.test.ts`) — untouched by this change; recorded honestly, not hidden. Scoped lint over learning/store/website sources clean after removing one unused import architect-side (`durability.ts`, R-Q04g leftovers).
- [x] 6.2 Update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md` with the adopted token source, derivative assets, test evidence and any OWNER-ACTIONS items (ADR-041 amendment question, Geist follow-on) — by the lead architect at integrate time, per repo rules. — architect tail (2026-12-15): status/handover updated in the same checkpoint (token source + derivative assets + evidence; OA-24 draft-derivative approval and Geist follow-on remain owner items, unchanged). Snapshot/hero usage of derivatives stays gated on OA-24 approval — nothing wired.

## Workflow follow-up

- Lead architect reviews the diff, decides the ADR-041 amendment question (design.md Open Questions), integrates, and archives the change (`openspec archive`) only after review passes and `openspec validate --all --strict` is clean.
- Owner approval is required before any Geist font self-hosting, website publication, or `main` change; publish nothing from this change.
