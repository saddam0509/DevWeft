# Windows live UX & runtime audit — 2026-12-21

**Branch:** `feat/ux-audit-rnd-ideation` (preserved prior work at `6627fe38`)  
**Host:** Windows (native, win32/x64, 8 cores, 16 GB RAM, L0 sandbox only)  
**Method:** Started a fresh disposable `devweft serve --home <scratch> --port 0`, opened the real embedded Web UI in Chromium at 1280×800, probed `/v1/*` API endpoints, inspected console/network logs, and ran `tsc --noEmit -p packages/web/tsconfig.json --allowImportingTsExtensions`.

## Live Defects Found

| ID | Severity | Area | Evidence / Root cause | Fix target |
|---|---|---|---|---|
| WIN-01 | **P0 crash** | Web UI — Providers | Live console exception: `TypeError: t.value.map is not a function`. [providers-hub.tsx:75](../../../../packages/web/src/providers-hub.tsx#L75) calls `keysResult.value.map(...)`, but `listVaultKeys()` returns `PageResult` (`{ rows, total }`). | `webui-live-bugfixes-and-dev-proxy` |
| WIN-02 | **P0 crash** | Web UI — Add/Edit Provider & Agent dialogs | [provider-agent-dialogs.tsx:127](../../../../packages/web/src/provider-agent-dialogs.tsx#L127) passes `keys.value` (`PageResult`) into `setVaultKeys(VaultKeyView[])`; line 132 then calls `vaultKeys.map(...)`. | `webui-live-bugfixes-and-dev-proxy` |
| WIN-03 | **P0 runtime** | Web UI — Projects & Project Detail | [projects-agents-pages.tsx:89](../../../../packages/web/src/projects-agents-pages.tsx#L89) stores `PageResult<TaskSummary>` inside `Record<string, TaskSummary[] \| null>`; line 257 references `toast` before declaration (TDZ `ReferenceError`). | `webui-live-bugfixes-and-dev-proxy` |
| WIN-04 | **P0 gate gap** | Typecheck CI/local | [scripts/typecheck.ts](../../../../scripts/typecheck.ts) only runs `tsc --noEmit` on the root tsconfig, never `packages/web/tsconfig.json`. That let WIN-01..03 pass green builds and tests. | `webui-live-bugfixes-and-dev-proxy` |
| WIN-05 | **P1 wrong data** | Discovery / Setup wizard | `GET /v1/setup/discovery` returned `{ cpuCores: 0, memoryGb: 0, gpu: null, recommendedWorkers: 0 }` while `GET /v1/device` returned real `8 cores / 16198 MB RAM / recommended 1`. `serve.ts:5889` caches `scan(false)` before `refreshDiscoveryDevice()` runs. | `webui-live-bugfixes-and-dev-proxy` |
| WIN-06 | **P1 Windows shims** | Discovery & serve startup | On Windows, `where.exe` returned extensionless POSIX shims (`...\npm\codex`, `...\npm\opencode`), leaving `version: null` and `models: []` for Codex, OpenCode, and Cursor Agent. Startup also emitted Node `[DEP0190]` from `shell: true` with an args array. | `webui-live-bugfixes-and-dev-proxy` |
| WIN-07 | **P1 DX/errors** | Web dev server | [packages/web/vite.config.ts](../../../../packages/web/vite.config.ts) has no `/v1` proxy, so running Vite directly instead of `devweft serve`'s embedded `/ui?t=...` fails every API request. | `webui-live-bugfixes-and-dev-proxy` |
| WIN-08 | **P2 UX/copy** | Projects empty state | Empty-state copy instructs users to click `"Add project…"` or run `devweft project add <name> <path>`, while the button says `Register project` and only takes a raw absolute path. | `project-open-and-workspace-resume` |
| WIN-09 | **P1 missing UX** | Opening existing projects | No native/API folder browser, no repo/OpenSpec scanner, no recent workspaces picker, and no TUI open-project flow. | `project-open-and-workspace-resume` |
| WIN-10 | **P1 missing UX** | TUI mouse | `packages/devweft/src/tui/app.ts` uses only `useInput` and `usePaste`. Zero SGR mouse tracking (`?1000h`/`?1006h`), zero click/wheel support. | `tui-mouse-support` |
| WIN-11 | **P0 product gap** | Ideation / Requirements Chat | Only task-scoped worker steering notes exist (`conversation.sendNote`). No multi-turn AI chat to discuss ideas, produce BRS/PRD docs, or generate validated OpenSpec changes. | `ai-requirements-chat-and-spec-pipeline` |
| WIN-12 | **P1 product gap** | Onboarding & End-to-End | 22 sections / 9 areas with jargon and no guided "Start here" flow from idea/repo through default quality stack (OpenSpec + Graphify + Ponytail + skills) to deploy. | `guided-onboarding-and-plain-ux`, `default-quality-stack-and-deploy-lifecycle` |

## What worked live on Windows
- `devweft serve --home <tmp> --port 0` started cleanly (~15s first boot), picked L0 sandbox, detected Playwright Chromium, and served `/ui?t=...` with valid session cookie auth.
- Core GET routes returning `200`: `/v1/version`, `/v1/dashboard`, `/v1/projects`, `/v1/providers`, `/v1/agents`, `/v1/accounts`, `/v1/quota`, `/v1/resources`, `/v1/roles`, `/v1/recipes`, `/v1/vault/keys`, `/v1/skills`, `/v1/skills/registry`, `/v1/skills/paths`, `/v1/plugins`, `/v1/setup/plugins`, `/v1/supervision`, `/v1/doctor`, `/v1/device`, `/v1/local-models`, `/v1/recovery`, `/v1/architecture`, `/v1/architecture?weight=heavy`, `/v1/learning/paths`, `/v1/learning/goal`, `/v1/packs`, `/v1/packs/profiles`, `/v1/design-companions`, `/v1/task-templates`, `/v1/about/licences`.
- OpenSpec validation baseline: `openspec validate --all --strict` passed **70/70**.
- Discovery correctly found OmniRoute (`http://127.0.0.1:20128`, reachable, authRequired), Claude Code (`2.1.286`), Codex, OpenCode, and Cursor Agent.

## Not yet tested in this audit
- Creating a project, planning/dispatching a real worker on Windows named pipes, and clicking every modal/form inside a populated project. That will run during Step 5 end-to-end verification after the P0/P1 fixes land.
