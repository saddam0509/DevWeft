# Design: M6-03 third-party transparency completion

## Context

The living spec `openspec/specs/third-party-transparency/spec.md` (DW-001;
DW-023; ADR-028, ADR-030, ADR-019, ADR-026) is approved. M1 shipped part of
it: `THIRD-PARTY-NOTICES.md`, `devweft about --licences`
(`packages/devweft/src/cli/about.ts`, falls back to the repository-root copy),
and in `scripts/release.ts` a deterministic CycloneDX SBOM, notices/SBOM
compare, sorted `SHA256SUMS`, a `check` gate and a `build` gate that copies the
notices file into the package `files` whitelist for `npm pack` only. Verified
gaps this change closes:

- No licence allowlist gate exists: `licenseId()` in `release.ts` is unused and
  nothing refuses a disallowed or undetectable licence.
- No owner-exception mechanism exists.
- NOTICE text renders when a `Component` carries `notice`, but nothing reads a
  component's own `NOTICE` file into the entry (ADR-030; ADR-019).
- No `scripts/sbom.ts`: the SBOM functions live inside `release.ts`.
- No optional-install terms module: nothing shows terms before an optional
  install or records acceptance.

This change implements only the missing parts. `skip_specs: true`: no
requirement is refined, so no delta spec is authored.

## Scenario coverage

Every living-spec scenario maps to a named test, except two deferrals noted
below.

| Requirement / scenario | Evidence |
|---|---|
| Notices file lists every bundled component / listed once | `release.test.ts` "collectFromLockfile lists each bundled component once…", "renderNotices lists every bundled component once…" (existing) |
| … / missing component fails completeness naming it | `release.test.ts` "checkRelease passes with a fresh notices file and fails naming stale components" (existing) |
| NOTICE text carried where required / present verbatim | `release.test.ts` "NOTICE text is carried verbatim where present" (existing) + "collectFromLockfile reads NOTICE text from the component's NOTICE file" + "checkRelease — a stale NOTICE text fails the gate" (new) |
| … / no NOTICE text where none required | `release.test.ts` "a component without a NOTICE obligation carries no notice section" (new) |
| Licence view CLI / lists entries | `about.test.ts` "about --licences lists both fixture entries…" (existing) |
| … / web UI About view — DEFERRED | Why: `packages/web` does not exist yet (M5-01 in parallel) and serve/api wiring is out of this task's file scope. Where: the later web-ui slice renders the same `THIRD-PARTY-NOTICES.md` entries through `devweft about --licences --json` data. |
| CI refuses disallowed licence | `release.test.ts` "a disallowed licence fails the check naming the dependency" (new) |
| … / undetectable licence fails | `release.test.ts` "an undetectable licence fails the check naming the dependency" + "an unknown licence id fails the check" (new) |
| … / allowed licence passes | `release.test.ts` "allowed licences pass the check" (new) |
| Owner exception / passes for exactly that version | `release.test.ts` "a recorded owner exception passes for exactly that package, version and licence" (new) |
| … / new version fails until re-reviewed | `release.test.ts` "the same package at a new version fails again until re-reviewed" (new) + malformed-exception tests (new) |
| SBOM matches notices / matches and is published | `release.test.ts` "compare passes when notices and SBOM list the same components" (existing) + `sbom.test.ts` generation tests (new) |
| … / mismatch fails naming component | `release.test.ts` "compare fails naming…" (existing) |
| Terms shown before install / browser engine | Deferred to the consumer prompts: `browser-manager` "No engine installed, no silent install" shows the offer through `transparency.termsOffer`; the module test "terms are shown before a browser engine install" proves the offer carries licence and terms link before any record. |
| … / local model download | Same module: `localmodels` "Downloading a model or runtime needs approval showing size and licence" consumes `termsOffer`; test "terms are shown before a local model download" proves licence, terms link and size are shown. |
| Acceptance recorded before install | `transparency.test.ts` "acceptance is recorded before the install starts" (new) |
| … / no acceptance, no install | `transparency.test.ts` "no acceptance, no install" (new) |
| Declining changes nothing | `transparency.test.ts` "the user declines: nothing is downloaded and no acceptance is recorded" (new) |
| New version needs fresh acceptance | `transparency.test.ts` "a new version asks again" (new) |
| Lightpanda external binary only | `transparency.test.ts` "Lightpanda is offered as an external binary only and never bundled" (new): the offer marks `externalBinary: true`, shows the AGPL licence, and `collectFromLockfile` never emits it because it is not an npm bundle. |
| Deterministic artefacts / same tree identical bytes | `release.test.ts` "the same tree gives byte-identical notices and SBOM…" (existing) + `sbom.test.ts` determinism test (new) |
| … / checksums cover every artefact | `release.test.ts` "checksums are sha256sum format, sorted by file name" (existing) |
| … / undetectable tree fails | `release.test.ts` "external dependencies without a lockfile fail the gate…" (existing) |

## Decisions

### Allowlist and undetectable licences (ADR-028)

`checkLicences(components, exceptions)` runs inside `checkRelease` over the
bundled tree. A licence is allowed when every atom of its SPDX expression is
on the ADR-028 allowlist (MIT, Apache-2.0, BSD family `BSD-2-Clause` /
`BSD-3-Clause` and bare `BSD`, ISC, MPL-2.0) or matches a recorded exception.
`NOASSERTION`, empty and `UNLICENSED` licences are undetectable and fail
naming the dependency; an unknown id (e.g. `LicenseRef-...` or a typo) fails
as undetectable rather than silently passing. A complex expression containing
a disallowed atom (e.g. `MIT OR GPL-3.0-only`) fails unless an exception names
that exact expression. Failures name `name@version` and the licence.

### Owner exceptions (`docs/licensing/EXCEPTIONS.json`)

A checked-in JSON file the check reads: an array of
`{ package, version, licence, reason, date }`. It ships empty
(`{ "exceptions": [] }`); only the local owner records an entry, and no agent
does — the file's README in `docs/licensing/` states this. Validation is
fail-closed: a malformed file, a missing field, or a non-ISO date fails the
gate naming the problem instead of being ignored. An exception matches only
the exact package, version and licence triple, so a new version fails again
until re-reviewed. The check accepts an injected exceptions list (tests) and
defaults to reading `docs/licensing/EXCEPTIONS.json` under the workspace root
when present; absent means no exceptions.

### NOTICE carrying (ADR-030; ADR-019)

Lockfile entries may name a `noticeFile` (relative path inside the package).
`collectFromLockfile` reads that file's text — via an injected reader so tests
need no real packages — and sets `Component.notice`; `renderNotices` already
emits it verbatim under a `## <name>` heading after the table, and
`parseNotices` gains the reverse read so a stale or hand-edited NOTICE fails
the freshness compare in `checkRelease`. Components without a NOTICE file omit
the section entirely.

### SBOM module (`scripts/sbom.ts`)

`renderSbom`, `parseSbom` and `purlName` move to `scripts/sbom.ts`
(extract-method; `release.ts` re-exports them so existing callers and tests
keep working). Zero dependencies, CycloneDX 1.6 JSON, generated from
`package-lock.json` through the same `collect()` tree the notices file uses —
one source, so the match check compares two renderings of one tree and any
drift (hand-edited notices, stale file) fails naming the component. Dev-only
lockfile entries stay excluded, which is how M1-02's new devDependencies and
M3-10's Playwright optional dependency are handled when they land: bundled
entries appear in both files or the gate fails; nothing is special-cased.

### Release artefacts

Unchanged mechanics, now exercised through the extracted module: `build`
writes the tarball (`npm pack`, argument array, never a shell string), the
SBOM and a sorted `SHA256SUMS`; no timestamp and no random serial anywhere,
so the same tree yields identical bytes. The notices file is copied into the
package only for the pack and removed afterwards (it is in the package
`files` whitelist).

### Optional-install terms module (`packages/devweft/src/transparency/`)

New port module, imported by others only through `index.ts` (ADR-029); it
imports the store and api ports through their `index.ts` files only.

- `OptionalItem` — `{ item, version, licence, termsUrl, sizeBytes?, source,
  externalBinary? }`: the offer shown before any optional install (browser
  engine, scanner, model runtime, model, plugin, skill).
- `termsOffer(item)` — the display shape (DAMP): name, version, size, source,
  licence and terms link, shown before any download starts. Returns the
  fields a consent prompt renders; it performs no I/O and no network.
- `recordAcceptance(store, item, principal, now?)` — appends a
  `terms-accepted` event `{ item, version, licence, termsUrl, acceptedAt,
  principal }` through the store port. In production the store is the running
  controller's (`devweft serve`, ADR-017 single writer); the module never
  opens a store itself, and CLI callers reach it later through the loopback
  API with the admitted Principal (ADR-018) — serve/api wiring is a later
  task, out of scope here. The principal's `id` and `kind` are recorded from
  the admitted `Principal` (`packages/devweft/src/api/index.ts`), never from
  caller-supplied strings. `acceptedAt` comes from an injectable clock
  (epoch ms; default `Date.now`).
- `hasAcceptance(store, item, version)` — true only for that exact item and
  version; a new version therefore needs fresh acceptance.
- `decline(item)` — a pure decision record: nothing is downloaded, nothing is
  installed, and no acceptance event is written (declining changes nothing).

Validation is fail-closed at the boundary: empty item, version, licence or
termsUrl throws a `TransparencyError` before anything is recorded; a malformed
terms URL (not http/https) is refused. No item is ever treated as bundled by
this module: `externalBinary` offers (Lightpanda, AGPL) are shown as external
downloads and never enter the notices file, which is generated only from the
npm lockfile tree.

### Licence view

CLI already exists (`devweft about --licences`, existing tests). This change
adds a NOTICE-aware rendering path only if the table parse needs it — the
existing table parse already lists every entry; NOTICE sections are additive
text below the table and do not affect the table rows. The web UI About view
is deferred to the later web-ui slice (see scenario table): M5-01's
`packages/web` does not exist in this tree yet and serve/api wiring is out of
scope for this task.

## Platforms

No platform-specific behaviour (ADR-023): the notices file, SBOM, licence gate
and acceptance records are byte-identical on Linux, macOS and Windows. The
optional installs themselves differ per platform, but the terms shown and the
record written before them do not.

## Risks / Trade-offs

- [A parallel worker lands a bundled dependency mid-wave] → The gate is
  lockfile-driven; the new component appears in the regenerated notices file
  and SBOM together, or the gate fails naming it. No file of theirs is edited.
- [An exception file edited by an agent silently widens the allowlist] →
  Validation is fail-closed, the file ships empty, and `docs/licensing/README.md`
  reserves recording to the owner; the check names any malformed entry.
- [Acceptance recorded through a second store writer] → The module takes a
  `Store` from its caller and never calls `openStore`; production wiring is
  the controller's, per ADR-017.

## Open questions

None blocking. The web UI About view and the serve/api acceptance route are
later slices named above; the Lightpanda AGPL decision remains the owner's
(ADR-026).

## Architect review (2026-12-10)

Correction requested and verified: (1) NOTICE text is now carried from NOTICE files of installed packages (realpath-contained), and the check refuses a partial install instead of producing different notices; (2) web workspace components count as bundled only when the Vite build manifest lists them, so argparse@3.0.4 (PSF-2.0, markdown-it CLI only) is excluded without an exception. CI builds the web UI before the licence gate. EXCEPTIONS.json stays empty: only the owner records exceptions. Architect reran: npm run check 1238/0 (4 opt-in skips), web build + release check ok (11 components).
