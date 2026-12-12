# Design

## Context

See proposal.md — Why. Current state at baseline `57f1886`: `packages/website/src/App.tsx` renders two anchors with repo-relative hrefs (`../../README.md`, `../../docs/operations/FIRST-10-MINUTES.md`). The living `website` spec scenario "CTA points at in-repo guidance" accepts a "relative or documented path". The production `dist/` is a standalone static build (Vite `base: '/'`, ADR-019/ADR-029, never SEA-embedded); browser verification (task `02c2681d`, `/tmp/opencode/website-smoke-57f1886/REPORT.md`) proved both relatives 404 from a dist-only server. Verified locally: on `origin/docs/foundation` both `README.md` and `docs/operations/FIRST-10-MINUTES.md` exist (`git ls-tree`); on the default branch `origin/main` the guide does not exist. Both documents are public-repo content. No telemetry exists (ADR-035) and must stay absent.

## Goals / Non-Goals

**Goals:**
- Both CTAs resolve to the correct public in-repository docs from the hosted standalone build, with no repository checkout required.
- Pin the existing integrated ref (`docs/foundation`) in both the hrefs and the tests, so guide availability is guaranteed today.
- Keep every existing security/locality guarantee: no telemetry, no new dependency, no SEA embedding, no Vite `base` change, no publication from CI/agents.

**Non-Goals:**
- GitHub Pages project-prefix support (documented `base` rebuild remains an owner publication choice; this proposal must not touch Vite config).
- Absolute `og:url`/`og:image`/canonical, custom domain, DNS, or any GitHub/account setting.
- Duplicating Markdown into `dist/`/`public/`, or a same-origin docs mirror.
- Rewriting CTA copy, hero composition, or brand assets.

## Decisions

1. **Absolute GitHub blob URLs on `docs/foundation`.** Hrefs become `https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md` and `.../blob/docs/foundation/docs/operations/FIRST-10-MINUTES.md`. Rationale (per architect direction + evidence): both paths confirmed present on `origin/docs/foundation` at `57f1886`; the guide is absent on default `main`, so a `main`-pinned or ref-less URL would break the secondary CTA. Alternatives rejected: (a) keep relatives — proven 404 on hosted dist; (b) ship Markdown copies in `dist/` — duplication/drift and spec forbids relying on local Markdown/asset path; (c) point at `main` — guide missing there; (d) raw.githubusercontent.com — renders unstyled Markdown source, worse UX than blob HTML.
2. **Spec delta modifies only the CTA behaviour.** The "Landing claims stay accurate and scoped" requirement gains hosted-resolvability and absolute-URL scenarios (including failure/regression scenario) while vision-copy scenario and all other living requirements (brand, a11y, CI gates, OG metadata, no telemetry, SEA fence) stay untouched. Every requirement cites DW-001/DW-003/DW-024 and ADR-019/021/028/029/035 per `openspec/config.yaml` rules.
3. **Tests assert exact-shape, not reachability.** `landing.test.ts` asserts both hrefs match `https://github.com/saddam0509/DevWeft/blob/docs/foundation/<path>`, forbids `../../` and non-`github.com` hosts, and keeps the existing no-telemetry/no-external-script assertions. Tests must not require network access (deterministic, offline). Alternative (live HEAD request in CI) rejected: flaky/offline-hostile and unnecessary — resolve-from-dist is proven by the href shape plus the manual dist-only navigation check in tasks.
4. **No Vite `base` change.** Absolute cross-origin CTAs are base-independent: they resolve identically at root, custom domain, or project prefix. This deliberately avoids coupling this fix to the owner-operated prefix decision already documented in DEPLOY.md.
5. **Ref-drift is a documented risk, not a new setting.** If `docs/foundation` is ever renamed/merged away, the pinned URLs break loudly (GitHub 404) and the landing test string is the single place to update — acceptable vs. silently drifting relatives that already break today. Mitigation is the exact-string test + this design note; no owner action is requested now.

## Risks / Trade-offs

- [Branch ref `docs/foundation` renamed before publication] → Mitigation: URLs 404 visibly rather than silently; one-line href + test update; architect owns ref lifecycle. No account/setting change needed today.
- [GitHub blob URL depends on repo visibility/name] → Mitigation: repo is public Apache-2.0 (`github.com/saddam0509/DevWeft`, confirmed via `git remote -v`); owner publication gate already covers hosting choices.
- [Cross-origin CTA leaves the marketing origin] → Mitigation: intended — docs live in the repo; no telemetry added (plain anchor navigation is not a tracker, ADR-035 intact).
- [Test pins a literal branch name] → Mitigation: deliberate; failure on rename is the desired alarm, and tasks include a dist-only browser navigation check independent of string matching.

## Platform differences

None behavioural. The change is two static href strings in a cross-platform static build; Linux/macOS/Windows browsers resolve absolute HTTPS URLs identically. Local verification commands (serve `dist/` on loopback, follow CTAs) are OS-neutral; the apply worker records the OS actually used.

## Migration Plan

1. Apply: edit the two hrefs in `packages/website/src/App.tsx`; tighten CTA assertions in `packages/website/test/landing.test.ts`.
2. Verify: `npm run website:test`, `npm run website:build`, then serve `packages/website/dist/` alone on loopback and confirm both CTA hrefs resolve to the `github.com/.../blob/docs/foundation/...` URLs (no same-origin 404; no reliance on local Markdown/asset paths). Record browser/OS evidence in tasks.
3. Validate: `openspec validate m13-website-hosted-links --strict`; on archive, sync the living `website` spec and run `openspec validate --all --strict`.
4. Rollback: revert the two hrefs + test assertions (single small commit); site stays unpublished and unaffected elsewhere.
5. Publication (owner, unchanged): DEPLOY.md root/prefix decision still applies to assets; CTA links now work under either.

## Open Questions

None blocking. Whether a distinct GitHub issue is created (vs. tracked under #106/#107) is an architect bookkeeping choice recorded in proposal Traceability, not a design dependency.
