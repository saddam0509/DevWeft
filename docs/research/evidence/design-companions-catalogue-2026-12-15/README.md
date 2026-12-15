# R-P01c design companions catalogue + read-only probes (evidence)

Date filed: 2026-12-15. Task: IMPL R-P01c (`9b2daf84`), OpenSpec change
`design-companions` tasks 2.1, 2.2, 2.3.
Basis: PRD DW-025; [ADR-021](../../../decisions/ADR-021-PROVIDER-CATALOGUE-ELIGIBILITY-ACCOUNTS.md)
(unknown price = paid), [ADR-028](../../../decisions/ADR-028-RELEASES-GATES-BRANCH-POLICY.md)
(no auto-install), [ADR-035](../../../decisions/ADR-035-TELEMETRY.md) (no telemetry).
Register slice (R-P01b): [design-companions-register-2026-12-15](../design-companions-register-2026-12-15/README.md).
Runtime proof for OpenDesign detection/launch guidance: [opendesign-poc-2026-12-14](../opendesign-poc-2026-12-14/README.md).

Scope of this slice: catalogue data with honest labels, read-only detection
probes, and owner-run install guidance. No launch, MCP connection, evidence
linking or surfaces (tasks 3.x, 4.x). Nothing is downloaded, installed,
launched or written by this module.

## What was built

New module `packages/devweft/src/companions/` (behind `index.ts`, ADR-029):

| File | Contents |
|---|---|
| `catalogue.ts` | `DESIGN_COMPANIONS` (5 owner-selected), `DESIGN_COMPANION_CANDIDATES` (OpenPencil, Pencil Project, Doop — not listed until `approved`), `BUILT_IN_MERMAID`, `listDesignCompanions`, `companionLabel`, `isMayBePaid` |
| `probes.ts` | `detectCompanion`, `createCompanionProbePort`, `expandHome` over injected seams (loopback HTTP / install-path existence / PATH lookup) |
| `loopback.ts` | Production bounded loopback GET (127.0.0.1/localhost/::1 only, redirects refused) |
| `guidance.ts` | `companionInstallGuidance` — pure owner-run steps, licence line, warnings |
| `types.ts` | Shared shapes (probe spec, detection, guidance, seams) |
| `index.ts` | Module port |

## Catalogue ordering and labels (task 2.1)

Listed order (no companion installed): OpenDesign first and default;
Excalidraw, Penpot, Open CoDesign; Pencil.dev last, labelled
`proprietary · may be paid`. Free entries sort before may-be-paid entries;
declared order breaks ties within each group; the entry id breaks remaining
ties deterministically. A may-be-paid entry is never the default, even when
it asks to be. Unknown price = paid (ADR-021): unpriced entries are labelled
`may be paid` and sort after every free entry. Register candidates
(OpenPencil, Pencil Project, Doop) are excluded until their register entry
is `approved`. Mermaid is the built-in (MIT, free), not part of the ordered
list; Pencil.dev stays last in the ordered list.

## Probe matrix (task 2.2)

Every probe names its platform and is read-only: loopback HTTP GET, install
path existence (contents never read), PATH binary lookup. Verdicts:
`found` (any probe found), `unknown` (any probe timed out, rejected or is
unreadable — and also when no probes are configured), `not-found` (every
probe conclusively absent, including a conclusive connection-refused on
loopback). Evidence records the kind, target and plain-words detail behind
each outcome.

Stubbed outcomes asserted in `probes.test.ts`:

| Probe | found | not-found | unknown |
|---|---|---|---|
| Loopback URL (OpenDesign 127.0.0.1:47457) | HTTP status answered | status 0 (refused) | null (timeout) or rejection |
| Install path (per platform) | path exists | path absent | path unreadable (throws) |
| PATH binary (`od`) | resolved | not on PATH | lookup rejects |
| No probes configured | — | never claimed absent | `unknown` |

Per-platform install paths: Linux `~/.local/share/…`, macOS
`/Applications/…`, Windows `%LOCALAPPDATA%\…` expanded against the injected
home directory. The catalogued commands are: OpenDesign loopback
`http://127.0.0.1:47457` (OA-28 PoC web port) + `od` on PATH; Excalidraw and
Penpot loopback (self-hosted defaults, port 3000 / 9001); Open CoDesign and
Pencil.dev desktop-install paths. Production seams default to the loopback
HTTP probe, `fs.existsSync` and a PATH resolver; tests inject every seam.

## Owner-run install guidance (task 2.3)

`companionInstallGuidance` returns plain text only: title, ordered steps the
user runs herself, the licence line and canonical source URL, and warnings.
OpenDesign guidance points only at source/Docker routes (no telemetry),
states the desktop builds' non-disableable telemetry, warns that Local AI
preselects a paid CLI and tests it immediately (choose Local AI → OpenCode
or a free BYOK route), and names `od mcp install` only inside a never-run
warning. Pencil.dev guidance states proprietary terms and unknown (= paid)
cost. Guidance asserts: identical repeat builds (pure value), no
installer/download function on the value, and a source scan showing the
companions module spawns no process and fetches nothing executable.

## Verification

- `node --test packages/devweft/src/companions/*.test.ts` — 30 tests, all pass
  (7 catalogue, 14 probes, 9 guidance).
- `npm run typecheck` — exit 0.
- `npx oxlint --deny-warnings packages/devweft/src/companions` — exit 0.
- `node scripts/check-boundaries.ts` — `boundary check: ok`.
- `openspec validate design-companions --strict` — reported in the worker DONE.
- Repo-wide `npm run lint` currently reports pre-existing errors in
  `packages/devweft/src/tui/model.ts` and `packages/devweft/src/mcp/task-notes.test.ts`,
  untouched by this task (visible on the pre-change tree as well).

Note: loopback/install-path ports are defaults to be confirmed against each
companion's current release at launch time (task 1.5 re-test duty); probes
accept only canonical artefacts or user-confirmed paths (forks exist).
