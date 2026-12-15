# R-P01 design companions: licence, version and terms verification

Date filed: 2026-12-15. Task: IMPL R-P01b (`4b3842f4`), OpenSpec change
`design-companions` tasks 1.1, 1.2, 1.3 and 1.5 (register slice only).
Basis: PRD DW-025/DW-023; [ADR-021](../../../decisions/ADR-021-PROVIDER-CATALOGUE-ELIGIBILITY-ACCOUNTS.md)
(unknown price = paid), [ADR-028](../../../decisions/ADR-028-RELEASES-GATES-BRANCH-POLICY.md)
licence review before adoption, [ADR-035](../../../decisions/ADR-035-TELEMETRY.md) (no telemetry).
Companion selection and catalogue table: [design-companions](../../../../openspec/changes/design-companions/design.md).

Method: primary sources only — each project's LICENSE file fetched from its canonical
repository, GitHub releases API for the latest stable tag seen on the verification date, and
the vendor's own pricing/terms/download pages for Pencil.dev (now pen.dev, which publishes no
open licence). Nothing was installed or run by this task. The OpenDesign runtime result is not
repeated here: the bounded OA-28 proof of concept at v0.27.4 already ran locally
([opendesign-poc-2026-12-14](../opendesign-poc-2026-12-14/README.md)). "No telemetry seen" means
none was found in the primary LICENSE/README/docs reviewed; no runtime traffic capture was done.

## Results — owner-selected companions (task 1.1)

| Companion | Register status | Licence (primary file) | Latest release seen | Terms / data-flow notes |
|---|---|---|---|---|
| [OpenDesign](https://github.com/nexu-io/open-design) (`nexu-io/open-design`) | R-P01 companion 1, default | Apache-2.0 ([LICENSE](https://raw.githubusercontent.com/nexu-io/open-design/main/LICENSE)) | `open-design-v0.27.4` (2026-12-09) — also the OA-28 PoC pin | Local-first; source/Docker routes send no telemetry (env-gated in source, cleared in PoC). Official macOS/Windows desktop builds send safety and reliability telemetry that cannot be turned off (upstream PRIVACY.md at v0.27.4, per design.md D3). `od mcp install` writes global agent configuration and is never run by DevWeft. Forks/mirrors exist: accept only canonical release artefacts or a user-confirmed path. |
| [Excalidraw](https://github.com/excalidraw/excalidraw) | R-P01 companion 2 | MIT ([LICENSE](https://raw.githubusercontent.com/excalidraw/excalidraw/master/LICENSE), © 2020 Excalidraw) | v0.18.1 (2026-04-21) | Portable `.excalidraw` sketch files; the tool itself calls no model. Hosted excalidraw.com vs local/self-hosted copy stays the design.md open question — default local or self-hosted only, hosted link user-chosen. |
| [Penpot](https://github.com/penpot/penpot) | R-P01 companion 3 | MPL-2.0 ([LICENSE](https://raw.githubusercontent.com/penpot/penpot/develop/LICENSE)) | 2.20.0 (2026-12-09) | Self-hosting is free and keeps designs on the user's server; the hosted service would receive them. MPL-2.0 is file-level copyleft — fine for detect/link use; any bundling or modification needs the usual licence gate. MCP connection goes through the specialist approval gate per task. |
| [Open CoDesign](https://github.com/OpenCoworkAI/open-codesign) (`OpenCoworkAI/open-codesign`) | R-P01 companion 4 | MIT ([LICENSE](https://raw.githubusercontent.com/OpenCoworkAI/open-codesign/main/LICENSE), © 2026 OpenCoworkAI Contributors) | v0.4.0 (2026-11-27) | BYOK desktop generator: multi-model (Claude, GPT, Gemini, Kimi, GLM, Ollama) with the user's own key or agent subscription, so "free" depends entirely on the model route chosen — unknown/paid routes must be refused before dispatch (ADR-021). Several same-name forks exist; accept only the canonical project's artefacts or a user-confirmed path. |
| [Pencil.dev](https://www.pen.dev/) (now pen.dev) | R-P01 companion 5, labelled; never default | Proprietary — no open licence; [Terms of Use](https://www.pen.dev/terms) (High Agency, Inc., effective 2026-10-26) plus EULA | Downloads page ([pen.dev/download](https://www.pen.dev/download)): macOS/Windows desktop, Linux AppImage/tarball, CLI `@pen.dev/cli` | Task 1.2: recorded as **proprietary, cost unknown (treated as paid)** — label "proprietary · may be paid", sorted last, never the default (ADR-021). A $0 free tier exists ([pricing](https://www.pen.dev/pricing), seen 2026-12-15: limited agent days and hosted generations) alongside paid Pro ($16/user/month) and Team/Enterprise plans, so paid exposure is real once limits are exceeded or hosted AI is used. "Full editor, local `.pen` files" is the vendor's pricing-page claim; telemetry and hosted-data terms were not audited. User-supplied install only; DevWeft never bundles, installs or signs the user in. |

Mermaid (MIT) needs no entry: it is already built into the Web UI and stays always available.

## Results — evaluation candidates (task 1.3)

Candidates are register-only until their status becomes `approved`; the catalogue lists a
candidate only after approval (spec: specialist-integrations). Licence verification alone is
not approval, and listing here grants nothing.

| Candidate | Register status | Licence (primary file) | Pin seen | Data flow |
|---|---|---|---|---|
| [OpenPencil](https://github.com/open-pencil/open-pencil) (`open-pencil/open-pencil`) | candidate (P1), not approved | MIT ([LICENSE](https://raw.githubusercontent.com/open-pencil/open-pencil/master/LICENSE), © 2026 Danila Poyarkov and contributors) | v0.18.0 (2026-12-06) | Scriptable editor opening `.fig`/`.pen`/`.sketch`; headless CLI (`@open-pencil/cli`), MCP server for agents, desktop integrations, plus built-in AI whose model route is unverified — treated as unknown = paid until checked. Hosted demo (`cloud.openpencil.dev`) is user-chosen only. |
| [Pencil Project](https://github.com/evolus/pencil) (`evolus/pencil`) | candidate (P1), not approved | GPL-2.0 ([LICENSE.md](https://raw.githubusercontent.com/evolus/pencil/master/LICENSE.md)) | 4.1.0 (2026-12-07) | Local desktop wireframing (macOS/Windows/Linux) with stencil libraries; README states a built-in MCP server on loopback (`http://127.0.0.1:1919/mcp`) since v4 — upstream claim, to smoke-test before any reliance. GPL-2.0 copyleft review required before any bundling consideration (register adoption rule); detect-only needs no gate exception while nothing is bundled. |
| [Doop](https://github.com/doop-design/doop) (`doop-design/doop`) | candidate (P2), not approved | AGPL-3.0 ([LICENSE](https://raw.githubusercontent.com/doop-design/doop/main/LICENSE)) | desktop-v0.17.1 (2026-12-14) | Multiplayer canvas with a server: self-host via `docker compose up` (embedded Postgres) or use hosted doop.design after sign-in (accounts, shareable `/c/<id>` links, presence and activity feed — design data leaves the machine). Built-in MCP server; built-in agent runs on a connected subscription/API key or the server's `ANTHROPIC_API_KEY`, so model-route eligibility must be checked per task (unknown = paid, ADR-021). AGPL-3.0 copyleft review required before any bundling consideration. |

## Detection and launch guidance (task 1.5)

Recorded in [REGISTER.md](../../../technology-register/REGISTER.md) § "R-P01 design companions",
from the OA-28 PoC evidence ([opendesign-poc-2026-12-14](../opendesign-poc-2026-12-14/README.md)):

- Detection reports **version + smoke-test result**, not just presence: e.g. OpenDesign 0.27.4
  found but its OpenCode adapter failing on OpenCode v2.4.4 is shown as `unknown` with the
  stderr reason ("Unrecognized flag: --dir … --pure"), never as a plain "found".
- Launch guidance must warn that OpenDesign's onboarding **"Local AI" preselects Claude Code
  (a paid subscription CLI) and starts "Testing connection…" through it immediately**, before
  the user chooses; users are told to pick "Local AI → OpenCode" or BYOK on a verified free
  route explicitly. The first screen also promotes paid cloud sign-up above the local options.
- **Re-test on the next OpenDesign release** (adapter compatibility and free-model pinning);
  reporting the break upstream is the owner's choice (public action).

## Limitations

- Versions, dates and pen.dev prices are as seen on 2026-12-15; release tags and pricing move.
- Open CoDesign's canonical repository was identified by GitHub search plus homepage/README
  coherence (`OpenCoworkAI/open-codesign`, pushed 2026-12-08); numerous same-name forks exist,
  so catalogue detection must accept only the canonical project's release artefacts or a
  user-confirmed path (same rule as OpenDesign).
- Excalidraw's encrypted-collaboration and Penpot/Pencil Project/Doop MCP statements are upstream
  README claims, not locally smoke-tested by this task; per design.md D5 they stay unproven until
  a pinned local smoke test passes.
- Nothing was installed or run for tasks 1.1–1.3 or 1.5; runtime behaviour beyond the existing
  OpenDesign PoC (1.4) is unverified.
- No licence claim is made beyond the top-level LICENSE files read; component-level trees still
  pass the ADR-028 gate before any adoption.
