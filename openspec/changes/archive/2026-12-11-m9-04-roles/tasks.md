# Tasks: M9-04 Roles designer backend (GitHub #86)

## 1. Specification

- [x] 1.1 Create change `m9-04-roles`: `proposal.md`, `design.md`,
  delta specs for `roles`, `configuration`, `provider-eligibility`,
  `architect-leadership`, `worker-execution`, `client-api`, `cli`;
  verify with `openspec validate m9-04-roles --strict`

## 2. Roles module + config key (TDD)

- [x] 2.1 Failing-first: `roles/roles.test.ts` preview table
  (eligible primary, fallback, all blocked, free-only rule,
  budget-ceiling rule, tool-calls rule, disabled, ranked default)
  and `roles/validate.test.ts` (unknown role, duplicate role,
  malformed chain, negative ceiling)
- [x] 2.2 Implement `packages/devweft/src/roles/` (`index.ts` port:
  types, `defaultRolesConfig`, `validateRolesConfig`, rule
  reasons, `previewRoles` over `eligible()` + `rank()`), no I/O
- [x] 2.3 Config: `roles` key in `config/schema.ts` (new `roles`
  kind + `roles-tighten` trust), validation in `config/validate.ts`,
  tighten-only in `config/resolve.ts` (`isWider`, `ConfigValue`),
  JSON-schema property; failing-first tests in
  `config/roles-config.test.ts` (validation + tighten-only +
  default), keep `config/*.test.ts` green

## 3. Wiring: coder selection, architect chain, blocking event (TDD)

- [x] 3.1 Failing-first dispatcher test (`cli/serve-roles.test.ts`):
  coder chain primary launched, blocked chain refused naming the
  role, empty chain unchanged
- [x] 3.2 Wire in `cli/serve.ts`: `roles` option on the dispatcher,
  coder launch resolution, leadership architect-chain pool in
  `buildController`, scheduler candidate pool for the coder chain
  (blocking event payload gains `role`)
- [x] 3.3 Leadership test: architect chain bounds the pool,
  non-chain candidate never leads, vacancy when chain ineligible;
  keep `leadership/**` and existing serve tests green unchanged

## 4. API + CLI (TDD)

- [x] 4.1 Failing-first API tests (`cli/serve-roles-routes.test.ts`;
  the module-boundary check requires the serve fixture to live with
  `cli/`, as `serve-leadership-routes.test.ts` does): GET, preview,
  human-gated validated PUT, unwired seam 501
- [x] 4.2 Routes + `RolesSeam` in `api/api.ts`/`types.ts`;
  `rolesSeam()` + PUT handler (human gate, `setConfigValue`) in
  `cli/serve.ts`; wire in `runServe`
- [x] 4.3 CLI `cli/roles.ts` (`show|set|enable|disable|preview`,
  loopback only) + `cli/index.ts` registration + USAGE;
  failing-first `cli/roles.test.ts` (injected client, unreachable
  ⇒ exit 4, never `openStore`)

## 5. Gates

- [x] 5.1 Gates run 2026-12-11 (CORRECTION 1 applied the same day —
  `RolesSeam` declared in `api/api.ts` beside the other seams,
  `rules({...})` helpers in both roles test files, generic fake
  client in `cli/roles.test.ts`, useless-fallback spreads dropped):
  - `npx tsc --noEmit -p .`: exit 0
  - `npm run lint` (oxlint): exit 0
  - `node scripts/check-boundaries.ts`: ok
  - `openspec validate m9-04-roles --strict`: exit 0 (valid);
    `openspec validate --all --strict`: 36 passed, 0 failed
  - `CI=true npm run check`: exit 1 — 1684 tests, 1661 pass,
    22 skipped, 1 fail. The sole failure is the known load-sensitive
    `runbook owner path` e2e test in `cli/project-e2e.test.ts`
    (its internal wait expires under machine load; sibling wave-9
    workers run suites concurrently). Rerun alone:
    `node --test packages/devweft/src/cli/project-e2e.test.ts` —
    2 pass, 0 fail, exit 0 (runbook 31.9 s, real-serve 2.3 s).
    Earlier full runs (pre-correction) showed the second heavyweight
    e2e (`real serve dispatches…`) flaking the same way; it passed
    in this run. All 52 tests added by this change pass in every
    run, targeted and full-suite.

## 6. Review

- [x] 6.1 Lead architect reviews, archives and updates status
