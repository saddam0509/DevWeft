# Tasks

## 1. Server: read-only local-models route + seam

- [x] 1.1 Failing route test first (`packages/devweft/src/api/local-models-route.test.ts`): read-scope 200 with seam rows, unwired ⇒ 501, throwing seam ⇒ 503, no token ⇒ refused, no store write. Verify it fails before the route exists.
- [x] 1.2 Add `LocalModelsSeam` + route kind/table entry + handler case in `packages/devweft/src/api/api.ts` mirroring `DeviceSeam`; wire the seam in `packages/devweft/src/cli/serve.ts` over catalogue snapshot rows + overlay candidates with stated-numbers-only fit inputs, `profileFromProbe` over the live probe, `recommendLocalModels(..., { role: 'worker' })`, plus `policy{spendPolicy, approvalMode}` from config. Verify targeted test passes.

## 2. Web models: pairing lifecycle, device and local-models parsers

- [x] 2.1 Failing tests first (`packages/web/test/security-model.test.ts`): parse access/pairing bodies, countdown label, `pairingCodeVisible` expiry, 403 ⇒ not-admitted mapping with no mutation control; client calls via stubbed fetch including revoke body. Verify red.
- [x] 2.2 Implement `packages/web/src/security-model.ts` (pure parsers + lifecycle predicates) and same-origin calls in `packages/web/src/api.ts` (`getRemoteAccess`, `issuePairingCode`, `revokeRemoteSession`, `getDeviceSnapshot`, `getLocalModels`). Verify green.
- [x] 2.3 Failing tests then parsers for device readings (`--` on null) and local-models rows (recommended only when fit ≠ does-not-fit ∧ eligible; unknown-fit rows never recommended) in `packages/web/test/device-view.test.ts` + `local-models.test.ts` against `device-view-model.ts` / `local-models-model.ts`. Verify green.

## 3. Web views: Security, Device, Local models + Settings tabs

- [x] 3.1 `security-view.tsx`: access state, policy summary, create-code panel with 1 s countdown tick clearing state at expiry/close/unmount, sessions list with confirm-gated single-flight revoke, explicit failure states. Covered by the model tests in 2.1 (view is a thin renderer over the tested model).
- [x] 3.2 `device-view.tsx`: readings table with `--` unknowns, GPU list, sampled-age line, recommendation + reasons, refresh/retry. `local-models-view.tsx`: recommendations table + text-only install guidance (owner approval required, no install control).
- [x] 3.3 Wire tabs in `settings-view.tsx` (General / Security / Device / Local models); append the single `.sec-` CSS block at the END of `packages/web/src/styles.css`. Verify `npm run web:test` and `npm run web:build` pass.

## 4. Validation and live verification

- [x] 4.1 Run `npm run check` (root `node_modules` symlinked from the main checkout for the run, removed before finish) and `openspec validate web-security-device --strict`; record summary lines here.
- [x] 4.2 Live verification: build `npm run sea` with the node-v26 PATH; copy the test home to `/tmp/claude-1000/s/420666277159/scratchpad/be123e55/home`; serve with `DEVWEFT_HOME=<copy> dist/devweft serve` (record PID); open via `dist/devweft ui` one-time URL (never to a file); Playwright screenshots 1440 dark, 1440 light, 390 into the scratch dir (Security open, pairing code shown, Device, Local models). Issue/revoke a code locally only; pair no real device; stop only the recorded PID.
- [ ] 4.3 Remove the `node_modules` symlink; confirm `git status` shows only allowed files; finish the task and report to the architect session.

## Notes

- Worker scope per AGENTS.md: no commits, no push, no archive, no edits to ADRs, PROJECT-STATUS.md, SESSION-HANDOVER.md, MASTER-PROGRAMME.md, `openspec/specs/` or `graphify-out/`. `openspec validate --all` at integrate time is the lead architect's step.
- 4.1 evidence (2026-12-14): `npm run check` green (2188 pass / 29 skipped / 0 fail; boundaries pass after routing the serve seam import through `api/index.ts`). `npm run typecheck` clean. `openspec validate web-security-device --strict` valid. `npm run lint` flags three pre-existing files untouched by this change (`tasks-sheet.tsx`, `roles-view.ts`, `mcp/task-notes.test.ts`); every file this change touched lints clean on its own (`oxlint --deny-warnings <files>` exit 0).
- 4.2 evidence (2026-12-14): `npm run sea` built (node v26.15.0). Test home copied to `/tmp/claude-1000/s/420666277159/scratchpad/be123e55/home`; served with the built binary (PIDs 36583, then 79695 after the Device-view fix rebuild; both stopped by PID). Routes verified by curl with the home's bearer token: `/v1/remote/access` off/no hosts/no sessions; `/v1/device` measured readings, GPU unknown; `/v1/local-models` one unknown-fit row + policy free-only/manual. Playwright captures (fresh `devweft ui` URL per context, never to a file): sec/device/local/general 1440 dark, sec/local 1440 light, sec/device/local 390. Pairing code issued locally, shown with "Expires in 4:59", removed from DOM on Close (`CODE_AFTER_CLOSE_PANELS=0`, twice); no real device paired; code value not recorded here.
- Review corrections (REVIEW 8f79d299, 2026-12-14): D1 superseded — Security/Device/Local models are real Settings-area sections (21 sections; `sections.ts`/`palette.ts`/`main.tsx`), the in-section strip is removed, eyebrow reads `SETTINGS / SECURITY` etc.; pairing panel padded with a space token keeping the hairline border; Device Refresh is inline left-aligned; `/v1/local-models` lists only `access:'local'` candidates and excludes gateway-route candidates (marker-based, new seam test `cli/local-models.test.ts`), empty list shows the Ollama/LM Studio guidance text. Checks: typecheck clean, web tests 606/0, `npm run check` 2224 pass/26 skip/0 fail, openspec strict valid, `npm run sea` rebuilt; r2 captures in the same scratch dir.
