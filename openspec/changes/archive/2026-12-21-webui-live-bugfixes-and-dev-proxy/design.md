# Design: webui-live-bugfixes-and-dev-proxy

## Changes
1. **Unwrap `PageResult.rows`:** fix `providers-hub.tsx:75` (`keysResult.value.rows`), `provider-agent-dialogs.tsx:127` (`keys.value.rows`), and `projects-agents-pages.tsx:89` (`result.value.rows`).
2. **Fix TDZ bug:** move `toast` declaration above `projects-agents-pages.tsx:257`.
3. **Typecheck `packages/web`:** add `packages/web/src/env.d.ts` (CSS module declaration), fix `FocusDoc`/`FocusableEl` compatibility in `focus-return.ts` / `main.tsx`, enable `allowImportingTsExtensions` in `packages/web/tsconfig.json`, and run `tsc --noEmit -p packages/web/tsconfig.json` inside `scripts/typecheck.ts`.
4. **Refresh device before initial discovery scan:** in `serve.ts`, call `await activeHandler.refreshDiscoveryDevice()` before the initial cached `discoveryService().scan(false)` so `GET /v1/setup/discovery` never caches zeros.
5. **Windows shims & DEP0190:** in `discovery/detect.ts`, resolve Windows `.cmd`/`.exe` shims via `PATHEXT` before extensionless POSIX shims; in `listing/listing.ts`, avoid `shell: true` with an args array (use `cmd.exe /c` on Windows) to eliminate Node `DEP0190`.
6. **Vite dev proxy:** add optional `server.proxy['/v1']` targeting `process.env.DEVWEFT_CONTROLLER_URL` (when set, or `http://127.0.0.1:45031` fallback note — never fails production build).

## Platform notes
- Linux/macOS: unaffected by Windows shim resolution; `cmd.exe /c` branch only executes on `win32`.
- Windows: fixes zeroed device readings, extensionless npm shims, and `DEP0190` warning.
