# Tasks: webui-live-bugfixes-and-dev-proxy

- [ ] 1.1 Fix `keysResult.value.rows` in `packages/web/src/providers-hub.tsx` and `packages/web/src/provider-agent-dialogs.tsx`.
- [ ] 1.2 Fix `tasksByProject` (`rows`) and `toast` declaration order in `packages/web/src/projects-agents-pages.tsx`.
- [ ] 1.3 Add `packages/web/src/env.d.ts`, fix `FocusDoc`/`FocusableEl` typing in `packages/web/src/focus-return.ts` and `main.tsx`, enable `allowImportingTsExtensions` in `packages/web/tsconfig.json`, and run web typecheck in `scripts/typecheck.ts`.
- [ ] 1.4 Call `refreshDiscoveryDevice()` before initial `discoveryService().scan(false)` in `packages/devweft/src/cli/serve.ts`.
- [ ] 1.5 Prefer `PATHEXT` shims on Windows in `packages/devweft/src/discovery/detect.ts` and remove `shell: true` with args in `packages/devweft/src/listing/listing.ts`.
- [ ] 1.6 Add optional `/v1` dev proxy using `DEVWEFT_CONTROLLER_URL` in `packages/web/vite.config.ts`.
- [ ] 1.7 Rebuild `packages/web`, verify `npm run typecheck`, targeted tests, and live Windows Web UI Providers/Dialogs/Discovery with zero console exceptions.
- [ ] 1.8 Run `openspec validate webui-live-bugfixes-and-dev-proxy --strict` and update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md`.
