# Design: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88)

Traceability: PRD DW-005, DW-021, DW-011, DW-003, DW-024, DW-023;
ADR-041 decisions 3–4, ADR-021, ADR-031, ADR-017, ADR-018, ADR-016.
Ports: `models` (overlay loader rules), `config` (schema/validate/
write), `roles` (RolesConfig), `platform` (owner-only ACL),
loopback API (`createApiServer` seams), `cli/serve.ts` (handler),
`cli/index.ts` (command dispatch). Source of facts: the technology
register and the in-repo gateway tests; nothing is invented.

## Problem

The overlay file can only be hand-edited: `loadReviewedOverlay` refuses
whole files that are not owner-only, are invalid, lack review fields, or
declare a gateway route, and the living spec says DevWeft never writes
the file. There is no write path, no recipe module, and no bundled
setup data, so a new user's first ten minutes still require hand-writing
two JSON files. UX-API-CONTRACTS.md fixes the route table and the
`Recipe`/`RecipePlan`/`RecipeSummary`/`ReviewedOverlayEntry` shapes this
change implements behind.

## Decisions

### D1. One overlay validator, one overlay writer

The write path reuses the loader's entry rules exactly (required keys,
authorised access classes, finite non-negative costs, positive-integer
context, gateway refusal) by extracting a shared entry validator in
`models/overlay.ts`; the loader keeps byte-identical refusal behaviour.
`appendOverlayEntry(path, entry, opts)` merges the entry into the
existing file (replacing a same provider/model entry), writes the whole
document atomically (sibling temp at mode 0600, then rename — the
`config/write.ts` pattern), and on Windows re-applies the owner-only ACL
through `Platform.applyOwnerOnlyAcl`; on POSIX the temp is created 0600
so the renamed file is owner-only before any other process can read it.
The directory is created owner-only first (`Platform.ensureRoots` is
the serve path's existing step). A write never widens permissions: a
target that already exists keeps its 0600 mode through the rename.

### D2. Confirmation is the only write authorisation

`POST /v1/overlay/entries` (contract shape
`{ entry, confirmation: { reviewedBy, acknowledged, evidence } }`) is
local-scope and human-gated server-side like every other mutation
(ADR-017); the serve handler then requires `acknowledged === true`,
bringing `evidence` from the confirmation (the entry's own evidence
must agree when both are present), and stamps `reviewedAt` at write
time from the controller clock. The stored `reviewedBy` is the
confirmation's. No confirmation, no write — including from recipes (D4).

### D3. Recipes are validated JSON data; the schema refuses unknown keys

`Recipe` matches UX-API-CONTRACTS exactly. Validation is hand-written
(no dependency): every level refuses unknown keys, ids are slugs,
`audience`/`costClass` are the contract enums, `evidenceDate` is an ISO
date, `requires` kinds are `agent|gateway|local-server|key`, `config`
is validated key-by-key against the config schema (`KEY_SPECS` +
`validateConfigObject` semantics), `roles` through
`validateRolesConfig`, and each overlay entry through D1 with the
addition of `claimedFree`/`evidenceUrl` (entry evidence is required;
`evidenceUrl` is an http(s) URL or `null`). Import refuses anything
that fails, naming the issue; the imported recipe is validated and
returns a summary, and is held in memory by the controller for plan/
apply in that session (persistence across restarts is out of scope —
recipes are contributed as files, ADR-041 decision 4).

### D4. Plan is pure; apply re-checks the plan identity and the overlay flag

`planRecipe(recipe, machine)` is pure: it diffs the recipe's config and
roles against the effective config, lists overlay changes (an entry not
already stored, or a stored entry that differs), reports each
unmet `requires` entry with a plain-language `fix`, and lists
`unverifiedFree` models — those with `claimedFree: true` whose evidence
cannot back a zero cost at apply time. Apply requires the live
`planId` (controller-held, 10-minute expiry, single use): an expired or
unknown plan is refused. Apply writes config and roles through
`setConfigValue`, and writes overlay entries **only** when
`confirmOverlay === true`; otherwise overlay changes are skipped (the
plan still names them). An entry whose free claim is unverified
(`claimedFree: true` but no stated zero cost, or an `access` that is not
`local`/`free-tier`) is written with cost absent (unknown), never zero,
and reported in the applied plan's `unverifiedFree` (ADR-021, DW-023).
A recipe cannot confirm on the user's behalf (ADR-041 D3): the flag in
the apply body is the confirmation, and the write reuses D2's writer
with the recipe evidence as the confirmation evidence.

### D5. Bundled recipes state only grounded facts

Five JSON files ship under `packages/devweft/recipes/` (added to the
npm `files` whitelist; embedded into the SEA bundle via a generated
module so one binary needs no sidecar files — the loader reads the
embedded copy first and the package directory as the dev fallback).
Every entry carries `evidence` text, an `evidenceUrl` (public primary
source) or `null`, and `claimedFree: true` **only** where that source
states the model/tier is free, with `evidenceDate` on the recipe.
OmniRoute facts come from the register and the gateway adapter tests
(loopback base `http://127.0.0.1:20128`, route id
`coding-free-fallback`; never assumed free) — no other port or API is
invented. Magpie has no port/alias stated anywhere in the repository,
so its recipe requires the gateway generically (fix text names the
loopback URL the user configures) and claims no free model. Local
runners use access `local` (free by class, ADR-021); student free-tier
entries claim `claimedFree` only for the free tier the cited source
states, with cost absent otherwise.

### D6. Serve owns the writes; seams stay structural

`api/api.ts` gains a `RecipesSeam` (structural, like `RolesSeam`) and
routes: `GET /v1/recipes`, `GET /v1/recipes/:id`, `POST
/v1/recipes/:id/plan`, `POST /v1/recipes/:id/apply`,
`POST /v1/recipes/import` (a literal segment, declared before `:id`),
and `POST /v1/overlay/entries` delegated to the handler command path.
`ServeHandler` implements the seam and the overlay write: human-gate,
validate, write via D1/`setConfigValue`, reload config, reload the
overlay file into `reviewOverlayEntries`, rebuild candidates, and
re-point the controller — so the next tick uses the new evidence
without a restart. Existing `GET /v1/overlay` (store rows) is
unchanged; the file entries are the candidate evidence.

### D7. CLI mirrors roles: loopback only, prompt before dial for overlay add

`devweft overlay add` and `devweft recipe …` are new loopback-client
modules beside `roles.ts` (never open the store). `overlay add` parses
`provider/model`, `--access`, `--cost-input`, `--cost-output`,
`--context`, `[--tools]`, `--evidence`, `[--yes]`; before dialling it
asks `I reviewed this evidence (y/N)` through `CliIo.prompt` and
refuses (exit 2) unless the answer starts with `y` (case-insensitive)
or `--yes` was given; it never supplies `acknowledged` itself without
that answer. `recipe apply` plans, prints the changes and missing
items, then applies with the returned `planId` (and
`confirmOverlay` when `--confirm-overlay`); `recipe export --out`
writes the current effective config, roles and overlay entries (no
secrets exist in any of them) as an importable recipe file by default
`owner-setup`, `audience: professional`, `costClass: mixed`.

## Platform differences

POSIX: temp file created 0600, rename preserves owner-only. Windows:
same atomic rename plus `Platform.applyOwnerOnlyAcl` on the config
directory (ADR-032) and a read-back through the existing loader on
reload. SEA: bundled recipes are embedded (D5), so the single binary
serves `recipe list` identically.

## Open questions settled

- Where do imported recipes live across restarts? → In-memory for the
  controller session; contribution happens by committing the JSON file
  (ADR-041 D4). No new persisted state in this change.
- Does `GET /v1/overlay` change? → No; it lists store rows as today.
  The file is candidate evidence, reloaded by serve (D6).
- Who sets `reviewedAt`? → The controller, at write time (D2); clients
  never forge it.

## Architect review (2026-12-11)

One worker correction round plus architect fixes, verified with real runs on the owner's machine. Correction 1: plans take gateway and local-server endpoints from the cached discovery report (the owner's OmniRoute at 127.0.0.1:8080, reachable with authRequired, gives no "missing" entry and a "needs a key" hint); the human plan prints one line per change; overlay entries are stamped with the confirming principal and the apply-time clock, with the recipe id in the evidence, and are written only with `confirmOverlay === true`. Architect fixes: a second apply rewrote the recipe's default port (20128) over the discovered URL because unchanged keys were taken from the raw recipe; apply now pins each recipe key with its planned or current value (regression test: two applies keep 8080; real run confirmed); `recipe` and `overlay` added to per-command help and its test; merged docs/foundation (key vault) keeping both sides. Known, honest state: after applying omniroute-gateway without a key, `roles preview` reports the chain blocked (`not-listed`) until a key lets the gateway list its models; the wave 10 setup wizard guides key, test and listing. Reran: `tsc` 0; lint 0; `npm run check` (CI=true) 1842 pass / 0 fail / 26 skipped; `openspec validate --strict` valid.
