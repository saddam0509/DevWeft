## 1. Controller static serving (api module)
- [x] 1.1 Tests first (`packages/devweft/src/api/web-ui.test.ts`): admitted GET `/` serves fixture `index.html` + asset with strict CSP; unadmitted refused with envelope and no bytes; bearer and UI-cookie bootstrap flows; absent dist keeps 404 envelope; traversal refused; SPA fallback; `/ui` bootstrap still redirects to `/`.
- [x] 1.2 `uiDistDir` option in `api/types.ts` + `ApiServerOptions`; static serving block in `api/api.ts` behind `admit()` read scope with CSP headers and path-safety checks; serve passes the default dist path (auto-detected `packages/web/dist`, `ServeOptions.uiDistDir` override) only when it exists.

## 2. Web package (`packages/web`)
- [x] 2.1 Scaffold: `package.json` (exact pins: react 19.3.1, react-dom 19.3.1, vite 8.4.2, @vitejs/plugin-react 6.3.1, markdown-it 15.0.3; dev: typescript 5.9.3, @types/react 19.3.1, @types/react-dom 19.3.0), `vite.config.ts` (base `/`, outDir `dist`, no inline assets), `tsconfig.json`, `index.html`, `src/main.tsx`.
- [x] 2.2 Pure core with tests first (`packages/web/test/`): `failure.ts` (network → unreachable+retry; 401/403 codes → not-admitted + `devweft ui`; envelope message passthrough; empty), `scope.ts` (`canApprove`), `logwindow.ts` (`visibleRange`, `nextScrollTopAfterAppend` incl. 100k-line bounded window), `markdown.ts` (`html:false`, http/https-only anchors; skips cleanly when markdown-it absent).
- [x] 2.3 App views: task list + detail (status, events), virtualised live logs over `EventSource('/v1/events')`, approvals list with scope-gated approve + confirmation, explicit failure/empty states, inert Markdown rendering; landmarks/labels/focus/`aria-live` baseline; external stylesheet only — zero inline `style` (log spacers are binary-decomposed preset classes).

## 3. Root wiring and checks
- [x] 3.1 Root `package.json`: `web:build` and `web:test` scripts; `.gitignore`: `packages/web/dist/`, `packages/web/node_modules/`.
- [x] 3.2 Install exact pins with `--save-exact --ignore-scripts` into this worktree only; `npm run web:build` produces `packages/web/dist` (327 kB JS / 113 kB gzip, hashed assets, no `unsafe-inline`/`unsafe-eval`); `npm run web:test` green (16 pass).
- [x] 3.3 `npm run check` green with and without installed web packages (996 pass / 0 fail / 1 pre-existing skip; markdown tests skip cleanly when absent); `openspec validate m5-01-web-ui-foundation --strict` green; live smoke through `devweft serve`: unadmitted `/` → 401 envelope, bootstrap → 303 + HttpOnly/SameSite=Strict cookie, bearer asset → 200.

## 4. Review
- [x] Lead architect reviews, archives and updates status.
