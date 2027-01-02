# ADR-041: Guided setup, key vault, roles designer and premium web and terminal UX

Status: Accepted 2026-12-11 by the owner. Decisions 1–6 were answered in conversation: "1. Go with your recommandation. 2. Use OS own keychain tools. 3. Yes. 4. All of them. I want to develop continuously. … 5. I'm giving you the full power. Surprise me, in a good way! 6. I want parallel process when possible." Amends [ADR-021](ADR-021-PROVIDER-CATALOGUE-ELIGIBILITY-ACCOUNTS.md) (reviewed overlay writes, keychain access method) and extends [ADR-019](ADR-019-WEB-UI-FRAMEWORK.md) and [ADR-020](ADR-020-TUI-AND-CLI.md).

## Context

Release 0.1 works, but the first ten minutes are hard. A user must hand-edit JSON config and a reviewed overlay before any model can run, must know `provider/model` ids, sets architect roles through `leader set`, and has nowhere safe to keep API keys. The web UI and the TUI are functional but plain. DevWeft's mission is students first, then learners and professionals, as a charity and an open-source contribution, so ease of setup is a product requirement, not polish.

## Decision

1. **Web UI stack (decision 1).** Keep React 19 + Vite + strict TypeScript (ADR-019) and add three dependencies, subject to the licence gate and the SBOM:
   - `motion` (MIT) for animation;
   - Radix UI primitives (MIT) for accessible components;
   - `lucide-react` (ISC) for icons.

   Styling uses DevWeft's own design tokens (CSS custom properties), not a CSS framework. All motion respects `prefers-reduced-motion`. The UI is responsive from 360 px to wide desktop and targets WCAG 2.2 AA.
2. **Key vault (decision 2; settles ADR-021's open keychain access method).** Secrets are stored through the operating system's own tools, launched with argv arrays at absolute paths and never through a shell:
   - Linux: `secret-tool` (libsecret / Secret Service);
   - macOS: `security` (Keychain);
   - Windows: DPAPI through `powershell.exe` into an owner-only file. As built (M9-02), the backend calls .NET `ProtectedData` (CurrentUser) with base64 on stdin and stdout, because the `SecureString` cmdlets fail to autoload when Node inherits a PowerShell 7 module path; the file inherits the folder's owner-only ACL.

   Where no keychain tool exists, the fallback is an AES-256-GCM file encrypted with a key derived from a user passphrase (scrypt), clearly warned. DevWeft stores only metadata in its database:
   - id, provider, label and account;
   - created, last-used and last-verified times;
   - expiry and rotation reminder;
   - which roles and recipes use the key.

   A secret is never returned by the API after it is saved, never logged, and never written into a checkout. Workers receive only the key their role needs, through the sandbox environment. An encrypted backup export and import exists. A leak guard scans task branches for known key patterns and for vault secrets before review, and blocks with a clear reason.
3. **Reviewed overlay from the UI (decision 3; amends ADR-021 and the provider-eligibility spec).** DevWeft may write an entry to the user-level `reviewed-overlay.json` only when the user explicitly confirms it in the UI or CLI. The confirmation records `reviewedBy`, `reviewedAt` and the evidence text the user accepted. The file stays owner-only. Validation, refusal of gateway routes and fail-closed loading are unchanged. Nothing is ever written without that confirmation, and a recipe cannot confirm on the user's behalf.
4. **Starter recipes (decision 4).** Ship five recipes as versioned JSON with dated evidence:
   - Free student;
   - Offline and private;
   - OmniRoute gateway;
   - Magpie gateway;
   - Subscription power user.

   Applying a recipe shows a plan of every change first. A recipe never marks a model free by itself: free claims are re-verified at apply time, and any that cannot be verified fall back to "unknown = paid". Recipes can be exported, imported and contributed by pull request.
5. **Discovery.** A local, read-only discovery finds:
   - installed agent CLIs: OpenCode, Claude Code, Codex, Gemini CLI, Cursor;
   - running gateways (OmniRoute, Magpie) and local model servers (Ollama, LM Studio) on loopback only;
   - API-key environment variable names (never their values);
   - the device profile.

   It never contacts the internet unless the user presses "Test connection", which makes one minimal call to that provider.
6. **Roles designer.** A new `roles` configuration section assigns each role a primary model plus an ordered fallback chain, with per-role rules: free-only, budget ceiling, tool calls required. The roles are Architect, Planner, Coder, Reviewer, Tester and Docs. The existing eligibility, ranking and leadership modules evaluate it. A preview shows who runs now and what happens when a member hits its limit.
7. **Terminal mission control.** The Ink TUI becomes an adaptive multi-pane view: agents, task board, live log of the selected agent, provider health, an events ticker and a command palette, with mouse support and themes. It also gets a setup wizard in the terminal for headless machines. It keeps ADR-020's bounded memory.
8. **Delivery (decision 6).** Work runs in parallel waves through the ADR-039 queue. Backend contracts are fixed first in [UX-API-CONTRACTS](../architecture/UX-API-CONTRACTS.md), so UI and backend workers proceed at the same time.

## Amendment 1 (2026-12-14): Learn area

The owner decided on 2026-12-14 that Learn is "It's own area" (OA-27). The Web UI navigation in DESIGN §06 therefore gains a ninth top-level area, **Learn**: missions, the mission view, research and portfolio ([learning-paths](../../openspec/changes/learning-paths/proposal.md), [plan](../planning/LEARNING-EXPANSION-PLAN.md)).

- Learn sits after Knowledge.
- In beginner grouping it can be promoted, but it never hides the other eight areas.
- The TUI gets a matching mission view, not a new pane layout.

All other decisions in this ADR are unchanged.

## Consequences

- Three new web dependencies are bundled. The licence gate, third-party notices and SBOM cover them.
- The keychain tools differ by OS. Tests use injected runners, and real-OS behaviour is checked in the existing sandbox-os CI jobs.
- Writing the overlay from the UI turns a manual safety step into a confirmed one. The confirmation text and the evidence are therefore shown in full and stored.
- No telemetry is added (ADR-035). Discovery stays local.

## Reversal

Each part is behind an existing seam:
- the UI components are behind the web package;
- the vault is behind a `SecretStore` port with OS implementations;
- recipes are data files;
- roles are a config section with a default equal to today's behaviour.

Any of them can be removed without changing the controller.

## Amendment 2027-01-02: Git tokens in the vault (owner decision)

The key vault (decision 2) may also hold tokens for Git accounts. The controller may hand one account's token to a Git process it started, for a single command and only for that account's host, through a private one-command credential helper. The token never appears in arguments, environment variables, Git configuration, files, logs or API responses, and is never given to a worker. Host API calls made by the controller send it only to that account's host. All other vault rules are unchanged. Delivered by OpenSpec change `git-accounts-and-hosts`.
