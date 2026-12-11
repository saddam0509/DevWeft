# EGM + TokenEconomizer compatibility probe (2026-12-11)

Read-only probe (OpenCode worker, `omniroute/coding-free-fallback`). No plugins enabled,
nothing installed, no global OpenCode/OmniRoute/DSH config modified. Skills applied: **none**.

## Why they appear disabled in Unified CLI (`grok inspect`)

Both plugins are **project-scope only** in DevWeft and **absent from the user-level**
`enabledPlugins` in `~/.claude/settings.json`:

- `/home/sadi/Projects/DevWeft/.claude/settings.json` (project): `tokeneconomizer@tokeneconomizer: true`, island
  `egm@egm: true` — see `docs/decisions/ADR-042-TOKENECONOMIZER-AND-EGM.md`.
- `~/.claude/settings.json` (user): 25 plugins enabled; **neither** `tokeneconomizer@…`
  **nor** `egm@…` present. No `disabledPlugins` key anywhere (user settings checked);
  no `TE_DISABLE` in the environment (only unrelated `VTE_VERSION` matched the grep pattern).

`grok inspect --json` (Grok Build 2.0.15 [unified], run in DevWeft) shows the correlation
exactly:

| plugin | grok `enabled` | in user `enabledPlugins` | provides |
|---|---|---|---|
| egm | **false** | **no** | skills 8, agents 10, hooks false |
| tokeneconomizer | **false** | **no** | skills 0, agents 0, hooks true |
| all 25 others | true | yes | — |

Registered scopes in `~/.claude/plugins/installed_plugins.json`:

- `tokeneconomizer@tokeneconomizer` 0.1.0 — scope **project** (`projectPath` DevWeft),
  installPath `~/.claude/plugins/cache/tokeneconomizer/tokeneconomizer/0.1.0`.
  Marketplace `tokeneconomizer` is a **directory** source at `/home/sadi/Projects/TokenEconomizer`
  (`known_marketplaces.json`) — which is why there is no `marketplaces/tokeneconomizer/`
  clone dir; the cache copy is authoritative for the plugin payload.
- `egm@egm` 0.2.0 — scopes **project** (DevWeft) **and user** (both entries present,
  same cache path `~/.claude/plugins/cache/egm/egm/0.2.0`). But the user-scope entry has
  **no user `enabledPlugins` flag**, so Grok (and Claude outside DevWeft) treats it as
  discovered-but-disabled. Its marketplace is GitHub `google/elephant-goldfish-model`.

**Blocker for Unified CLI discovery:** Grok/Unified CLI reads enablement from the
**user-level** `enabledPlugins` map only. Project-scope enablement in
`DevWeft/.claude/settings.json` is not honoured by `grok inspect` (its plugins list labels
both as `scope: "user"` with `enabled: false`, and neither's skills/agents/hooks are loaded:
0 `egm-*` skills, 0 EGM agents in the 808-skill/134-agent inspect output; TE's `te-hook`
appears 0 times in the 19 loaded hooks). Fixing this for Grok would require enabling at
user scope — a global-config change, out of scope for this probe and explicitly
**not recommended auto-applied** (see verdict).

Claude Code inside DevWeft is unaffected: project scope + project `enabledPlugins: true`
is the sanctioned ADR-042 arrangement, and ADR-042 records a verified headless session
(recorded, error log empty).

## EGM has no hooks (confirmed)

- Cache `~/.claude/plugins/cache/egm/egm/0.2.0/.claude-plugin/plugin.json` keys:
  `agents, author, description, displayName, documentationUrl, homepage, icon, keywords,
  license, name, privacyPolicyUrl, repository, supportUrl, termsOfServiceUrl, version`
  — **no `hooks` key**, no `hooks/` directory anywhere in the cache or marketplace clone.
- Content is skills + agents only: `skills/` (egm-bootstrap, egm-brainstorm, egm-draft,
  egm-drift-report, egm-lite, egm-resolve, egm-review, egm-review-loop) and
  `.claude-plugin/agents/` (10 reviewers). Grok agrees: `provides.hooks: false`.
- Consequence: enabling EGM anywhere adds **zero hook surface** — no duplicate-firing risk.
- OpenCode: EGM ships only an *experimental V1 bundle installer*
  (`adapters/opencode/install.py`, "Install an experimental OpenCode V1 bundle without
  changing user config", refuses to overwrite). It was **not** run and should not be run
  without explicit owner/architect approval — it writes a new bundle dir. Currently
  nothing EGM-related is linked into `~/.config/opencode/plugins/`.

## TokenEconomizer install state (confirmed)

- Clone present: `/home/sadi/Projects/TokenEconomizer`; plugin payload at
  `.../plugin/` (`.claude-plugin/plugin.json` name `tokeneconomizer` v0.1.0,
  `commands: ./slash-commands/`; marketplace.json at clone root with `source: ./plugin`).
- `te` binary: `~/.tokeneconomizer/bin/te` (155-byte shim written by the plugin at session
  start: `exec /home/sadi/Projects/TokenEconomizer/plugin/scripts/te "$@"`). Not on `PATH`
  as bare `te` — TeammateIdle/PowerShell matchers unaffected.
- `~/.tokeneconomizer/config.json` (secrets not inspected/printed):
  `{ "microskills": "envfacts+distiller", "toolprune": "propose" }` — matches ADR-042
  (`toolprune=propose`: proposes only, nothing hidden until `te toolprune apply`).
- ADR-042 owner exception present and intact:
  `~/.config/opencode/plugins/tokeneconomizer.ts -> /home/sadi/Projects/TokenEconomizer/plugin/opencode/tokeneconomizer.ts`
  (alongside the pre-existing `model-failover` dir). The TS plugin is a translator to the
  shared Python dispatcher (`te-hook --host opencode`), fails open, and does nothing under
  `TE_DISABLE=1` / `TE_SIDECALL=1`.

## Hook overlap analysis (event names only)

TE Claude hooks — `plugin/hooks/hooks.json` (the Claude-facing file; the plugin-root
`hooks.json` is the Antigravity variant with `SessionStart/PreInvocation/Stop`):
**`SessionStart`, `UserPromptSubmit`, `PostToolUse`, `PostToolUseFailure`, `Stop`,
`SessionEnd`** — all calling one dispatcher, `"${CLAUDE_PLUGIN_ROOT}/scripts/te-hook"`.

Existing project hooks — `DevWeft/.claude/settings.local.json`:
**`PreToolUse`** (matchers `Bash|Grep` → `graphify hook-guard search`;
`Read|Glob` → `graphify hook-guard read`) and **`SessionStart`** (matcher `compact` →
`graphify hook-guard compact`).

User hooks — `~/.claude/settings.json`: events `SessionStart, UserPromptSubmit, Stop,
StopFailure, SubagentStart, SubagentStop, TeammateIdle, PreToolUse, PostToolUse,
PostToolUseFailure, PermissionRequest, PostCompact, SessionEnd` — **every command is the
Orca agent-hook shim** (`~/.orca/agent-hooks/claude-hook.sh/.cmd`). No TE, no graphify,
no GateGuard strings there.

Fact-Forcing Gate: lives in the **ECC plugin** (user-enabled), at
`~/.claude/plugins/cache/ecc/ecc/2.2.3/hooks/hooks.json`. Event names it registers:
`PreToolUse, UserPromptSubmit, PreCompact, SessionStart, PostToolUse, PostToolUseFailure,
Stop, SessionEnd`, with `gateguard-fact-force` specifically on **PreToolUse**
(matchers `Edit|Write|MultiEdit|NotebookEdit`, `PowerShell`) and `context-gate` on
UserPromptSubmit. (ECC's `hooks.json` is what Grok loads as plugin hooks for the five
hook-carrying user plugins: career-ops, gsd-core, headroom, impeccable,
understand-anything — ECC itself reports `provides.hooks: false` in Grok, interestingly,
yet its hooks file exists; either way it is already enabled today and coexists.)

Overlap verdict:

- **Same event name ≠ duplicate handler.** Multiple hooks on one event run in sequence;
  double-firing only matters if the *same* command is registered twice. TE's `te-hook`
  appears **0 times** in user settings, project settings.local, and Grok's loaded hook list.
- TE and the Fact-Forcing Gate are **complementary by design** (ADR-042): gate = PreToolUse
  (before the tool, edit/write only); TE = UserPromptSubmit/PostToolUse/SessionStart/Stop/
  SessionEnd (after/around the tool). No shared event+phase conflict beyond the generic
  `PreToolUse`-adjacent ones that already coexist (ECC gate on edits, graphify guard on
  Bash/Grep/Read/Glob searches — different matchers, different phases).
- `SessionStart` overlap is matcher-disjoint: project graphify = `compact` only; TE =
  (unmatched) session start. Both will run at a compact-restart — intended, cheap, fail-open.
- Grok today loads **none** of TE's hooks (plugin disabled) and loads the project graphify
  guards (3 `graphify hook-guard` targets in its 19-hook list). Enabling TE at user scope
  would add its 6 events once — no handler would then exist twice, because Claude-side
  project enablement and Grok-side user enablement read the *same* plugin definition;
  a given runtime (Claude Code in DevWeft, or Grok)-no—see caveat below.

**Caveat (the real double-fire risk):** if TE were enabled at **user scope** in Claude
settings *in addition to* its current project-scope registration, a Claude Code session
in DevWeft could register the plugin's hooks twice (user + project merge). That is the
one configuration to avoid. Grok-only enablement does not have this problem (Grok does
not read DevWeft's project `.claude/settings.json` enabledPlugins), but any change must
be made in Grok's own config surface by the owner/architect, not by editing Claude user
settings blindly.

## Disable mechanisms checked

- `TE_DISABLE=1` — per-session opt-out documented in ADR-042 and the OpenCode TS plugin
  header (also `TE_SIDECALL=1` for TE's own side calls). Not set in this worker's env.
- `disabledPlugins` — absent from `~/.claude/settings.json` and from DevWeft project
  settings. Nothing is explicitly disabled; TE/EGM are simply **not enabled at user scope**.
- Grok marketplace section in inspect output is empty (`marketplaces: []`); Grok derives
  its plugin list from Claude's installed-plugins registry + user `enabledPlugins`.
  No separate Grok-side disable entry was found in `~/.grok/config.toml` (no plugin refs).

## Compatibility verdict

- **Leave project-enabled as ADR-042: YES.** Claude Code in DevWeft works (ADR-042
  headless verification), OpenCode workers get TE via the sanctioned symlink, EGM adds no
  hooks. This probe changed nothing.
- **Unified CLI / Grok visibility: owner-only decision.** Making `grok inspect` show them
  enabled requires user-scope enablement (Grok ignores project scope). For EGM that is
  low-risk (skills/agents only). For TE it must be done once, in one scope per runtime,
  to avoid the user+project double-registration described above — architect to choose
  Grok-config vs Claude-user-settings route and verify with a single headless session
  (hook count + empty TE error log) before/after.
- **Do not auto-enable anything.** No user-scope edits, no EGM OpenCode adapter run,
  no `te toolprune apply` (stays `propose`) without explicit approval.
- **Recommendation: owner-only** (enablement beyond project scope); **no** to automatic
  enabling from workers. If the architect wants Grok to use TE/EGM, do it as a reviewed
  one-off change with the double-fire check above.

### Enable recommendation summary

| plugin | keep project-enabled (ADR-042) | enable for Grok/Unified CLI |
|---|---|---|
| TokenEconomizer | **Yes** — already correct; hooks complementary, fail-open | **Owner-only**, single-scope, verify hook count |
| EGM | **Yes** — skills/agents only, zero hooks | **Owner-only** (low risk); OpenCode adapter **no** without approval |

Skills applied: **none**. Evidence: this note + `grok inspect --json` snapshot taken
2026-12-11 (603,404 bytes, Grok Build 2.0.15 [unified]).
