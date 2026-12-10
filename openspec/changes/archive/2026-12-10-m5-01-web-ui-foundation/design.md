# Design — M5-01 web UI foundation

Implements the first slice of the living `web-ui` spec under ADR-019 (React 19 + Vite + TypeScript SPA, same-origin behind ADR-018 admission, strict CSP) and ADR-018 (one `admit()` gate, error envelope, SSE resume, one-time UI cookie bootstrap). No ADR conflicts; no new ADR needed.

## Decisions

1. **Serving lives in the api module, gated by directory existence.** `createApiServer` gains one option, `uiDistDir?: string`. When it is set and resolves to an existing directory containing `index.html`, non-`/v1/` GET/HEAD requests are served from it; otherwise the request path is exactly today's (404 error envelope). `devweft serve` computes the default (`<repo>/packages/web/dist` relative to `src/cli/serve.ts`, so installed and source layouts both resolve) and passes it only when `index.html` exists there; `ServeOptions.uiDistDir` (`null` disables) overrides for tests and operators. The SEA embedding of dist (ADR-019) is a packaging task outside this slice: the source-layout path is the contract here.
2. **Static responses pass the same `admit()` gate with a `read` scope declaration**, before any file existence is revealed. Bearer-token (cli) and UI-cookie principals both work, exactly as for `/v1/` reads; the bootstrap route (`GET /ui?t=…`) is untouched and still redirects to `/`, which now serves the SPA when built. SPA fallback: extensionless paths fall back to `index.html`; missing files with an extension return the 404 error envelope. No `index.html` is ever served to an unadmitted browser.
3. **Strict CSP on every static response**: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`, plus `X-Content-Type-Options: nosniff`. There is no `'unsafe-inline'` and no `'unsafe-eval'` anywhere; Vite emits only external `.js`/`.css` assets, and the app uses no inline handlers. `connect-src 'self'` covers both `fetch` and `EventSource` to `/v1/events`. The virtualised log therefore never uses inline `style` heights either: spacer heights are multiples of the 20px row height and are rendered as a binary decomposition of preset CSS classes (`chunk-0`…`chunk-17`, heights 20px·2^k), so any offset up to 100k rows costs at most 18 empty divs and zero inline style.
4. **Path safety**: the URL path is percent-decoded, split, and refused (404 envelope) if any segment is `..`, contains a backslash or NUL; the candidate file is then re-checked to sit under the resolved dist directory before reading. Tests cover `%2e%2e%2f` traversal against a fixture dist.
5. **Views use only the existing contract.** Tasks: `GET /v1/tasks?project=<id>` and `GET /v1/tasks/<id>` (read scope). Logs: `EventSource('/v1/events')` with browser-native resume (`Last-Event-ID` is re-sent by the browser on reconnect; the server replays exactly the missed events — covered by existing client-api tests). Approvals: tasks in `awaiting-review`, filtered client-side from the task list. No endpoint changes.
6. **Scope gate is client-side presentation over a server authority.** The UI never sends an approval mutation unless its session scopes include `local` or `approve` (`canApprove` in the web package, unit-tested both ways). Today `admit()` grants cookie (ui) and bearer (cli) principals `local`, so an admitted UI session is scoped; the gate function exists so a future read-only session shape hides the control instead of offering a doomed action. The server stays authoritative: a refused or unavailable approval (403 envelope, or the serve handler's current 501 `protected-approval-unavailable`) is displayed verbatim in the UI and no state is claimed changed. Confirmation shows the item (id, status, objective text as data) before exactly one POST — the diff summary itself arrives with the diff-viewer slice (decision 9).
7. **Virtualised logs are pure math + a windowing renderer.** `visibleRange` computes the rendered slice (start/end indexes and spacer heights) from scroll metrics; the component renders only that slice plus overscan, so DOM size is bounded for a 100k-line history held in memory. `nextScrollTopAfterAppend` encodes the anchor rule: at/near the bottom the view follows the tail; scrolled back, the scroll position is kept and a "N new" indicator appears instead. Both are unit-tested without a DOM; a browser timing measurement is deferred to the Playwright slice.
8. **Markdown renders with `html: false`** (markdown-it escapes all raw HTML, so `<script>`/handlers/raw blocks display as inert text), linkify off, and a `link_open` renderer override that drops the anchor tag for any href whose scheme is not `http:`/`https:` (the link text remains). The single `dangerouslySetInnerHTML` in the app mounts only this escaped-by-construction output; the CSP is the backstop, and the living-spec script scenario is unit-tested at the string level. No sanitizer dependency is introduced.
9. **Failure states are pure mappings, not spinner-until-timeout.** The API client maps network failure → "controller unreachable" (retry button), 401/403 admission codes → "not admitted — run `devweft ui`" (no redirect loop), other envelopes → their message, and empty collections → an explicit empty state. The mapper and the scope gate are pure functions with node:test coverage; the components render exactly one of these states.
10. **Accessibility baseline is structural in this slice**: `header`/`nav`/`main` landmarks, one `h1` per view with ordered headings, `label` for every control, real `<button>`s (Tab/Enter/Space native), `:focus-visible` outlines, state never by colour alone (text labels accompany status), and an `aria-live="polite"` region announcing batched SSE summaries (counts, not per-line) without moving focus.

## Dependencies (exact pins, installed only in this worktree)

| Package | Version | Licence | Purpose |
|---|---|---|---|
| react | 19.3.1 | MIT | UI runtime (ADR-019) |
| react-dom | 19.3.1 | MIT | DOM renderer |
| vite | 8.4.2 | MIT | Build to static assets |
| @vitejs/plugin-react | 6.3.1 | MIT | React Fast Refresh / JSX transform in Vite |
| markdown-it | 15.0.3 | MIT | Markdown with raw HTML disabled |
| typescript | 5.9.3 | Apache-2.0 | Type-checking the web package |
| @types/react | 19.3.1 | MIT | React types |
| @types/react-dom | 19.3.0 | MIT | ReactDOM types |

Install uses `--save-exact` and `--ignore-scripts` (decision: no dependency install script runs; Vite/Rolldown ship their binaries as optional platform packages, so the build works without script execution — verified by `web:build`). Transitive dependencies resolve from the root lockfile, as with any npm workspace install; each direct dependency above was registry-verified before pinning. `@types/markdown-it` is deliberately not added: `src/markdown.ts` declares the small structural subset it uses, keeping the pin surface minimal.

## Platform differences (Linux, macOS, Windows)

- Serving: the dist path is derived with `fileURLToPath`/`path.join` and `path.resolve`, so separators and drive letters on Windows behave the same; refusal of backslash-containing URL segments is platform-independent (on Windows a backslash would otherwise be a separator).
- Build: Vite output is identical across platforms (hashed assets under `dist/assets/`); no shell scripts are involved (`web:build` invokes npm workspace scripts only).
- The app itself is browser-only; EventSource/fetch semantics used here are uniform across desktop browsers. Firefox/Safari verification remains an open question from ADR-019 and is not claimed by this slice.

## Living-spec scenarios: covered here or deferred

Covered by a named test in this slice (server tests in `packages/devweft/src/api/web-ui.test.ts`, web tests in `packages/web/test/`):

- Same-origin serving behind admission — "Unadmitted browser is refused" (401 envelope, no file bytes), "Admitted browser loads the SPA" (bearer and cookie-bootstrap flows serve `index.html` plus assets; `/v1/` still answers).
- Strict CSP — "CSP violation is blocked" and "External resource load is refused" as header assertions on index and asset responses (the browser-side block is the platform's, asserted via the emitted policy: `default-src 'self'`, `script-src 'self'`, `connect-src 'self'`, `frame-ancestors 'none'`, no `unsafe-inline`/`unsafe-eval`), plus the traversal refusal.
- Markdown — "Script in Markdown is inert" (escaped output, no `<script>` tag, no handler attributes) and "Ordinary Markdown still reads well" (headings/lists/code render; `javascript:` hrefs lose their anchor).
- Virtualised logs — "100k-line log stays responsive" at the windowing-math level (bounded rendered range for 100,000 lines) and "Live tail appends without losing position" (`nextScrollTopAfterAppend` cases).
- Approval gate — "Unscoped approval refused with envelope" (no control rendered without scope, pure-function test; server-side refusal behaviour is pre-existing client-api behaviour) and the confirmation-then-one-POST flow is component wiring over the tested gate.
- Failure states — "Controller unreachable shown, not blank" and "Session not admitted shown" (pure mapper tests; components render the mapped state with retry / `devweft ui` guidance).
- Untrusted content — "Script in Markdown is inert" above; all other content (task text, log lines, event payloads) is rendered as React text children only.

Deferred to later slices, by design:

- Mermaid sandboxed diagrams ("Malicious diagram cannot run script", "Diagram loads only when viewed") — later slice with its own change; this slice's CSP (`object-src 'none'`, no external loads) is the pre-existing guardrail.
- Diff viewer ("Diff content with markup stays inert") — later slice; approvals in this slice show item/objective text only and say no diff is available yet.
- Remaining views ("Each view loads its data" for projects/evidence/providers/skills/doctor) — later slices; the nav shell labels them as upcoming rather than rendering blanks.
- Browser-level proof (100k-line scroll timing, axe-core, keyboard walk) — Playwright slice (OA-14); this slice unit-tests the pure logic those checks will exercise and implements the structural accessibility baseline.
- SEA asset embedding of `dist` (ADR-019) — packaging slice; serving from the built directory is the interim contract.

## Testing notes

- Root `npm run check` must stay green with **no installed packages**: web tests live in `packages/web/test/` (outside the root `packages/*/src/**` glob), pure-logic tests need no dependencies, and the Markdown test detects an absent `markdown-it` and skips with a clear message. The boundary checker scans `packages/web/src`; every bare import there is a declared dependency of the web package.
- Server tests build a tiny fixture dist in a temp directory (one `index.html`, one asset) — never the real `packages/web/dist` — and run `createApiServer` directly, mirroring `api.test.ts`.

## Architect review (2026-12-10)

Accepted as written. Static serving: decoded path, `..`/backslash/NUL refused, resolved and contained under dist; behind the same `admit()` gate as the API; strict CSP (`script-src self`, `frame-ancestors none`), `nosniff`. Markdown: markdown-it with `html: false`, only http(s) anchors kept, CSP backstop. Dependencies exact-pinned (React 19.3.1, Vite 8.4.2, markdown-it 15.0.3; approved under the 2026-12-10 core rule, OA-16); runtime ones are listed in THIRD-PARTY-NOTICES via the release renderer. Known nit: a dropped unsafe link leaves a stray closing anchor, which browsers ignore.
