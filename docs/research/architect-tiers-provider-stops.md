# Architect tiers and provider stop messages — research

Date: 2026-12-19. Scope: what to learn from magpie, and the exact messages the
coding agents print when a plan allowance runs out. Sources are linked; the
strings are copied from the cited pages and are the base of the detector rules
in `packages/devweft/src/architect/profiles.ts`.

## 1. magpie: what it does, and what DevWeft should not copy

magpie is a local model gateway with a desktop app. It runs on
`127.0.0.1:3425`, speaks the OpenAI, Anthropic and Gemini APIs, and translates
between them so any agent can use any provider's model. Its features:

- **Providers and accounts**: subscriptions, API keys and local endpoints, each
  model named `provider/model`.
- **Routing groups**: several accounts, keys, models or providers behind one
  group name; when one runs out of quota or is rate limited, the next answers
  before the agent sees an error.
- **Intent routing**: a small, fast model decides which model each turn goes to
  ("a quick question", "writing or fixing tests"), and the tool rounds stay on
  that model.
- **Library**: instructions, MCP servers, skills, hooks and subagents written
  into each agent's own files.

Links: <https://usemagpie.ai/docs/start>,
<https://usemagpie.ai/docs/routing-groups>, <https://usemagpie.ai/docs/intent>,
<https://github.com/yetone/magpie/blob/main/docs/reference.md>.

**Decision for DevWeft.** The gateway layer (API translation, request-level
account rotation) belongs to a tool DevWeft does not own and does not need to
duplicate. DevWeft orchestrates separate agent processes, so it cannot see a
request; it can see the agent's output and its own accounts. This change copies
the *ideas* — tiers, a model per task weight, failover, a reset time — at the
orchestration layer, with no proxy, no new dependency and no paid fallback.

**What magpie still misses, and this change adds:**

1. A per-role model ladder: a chosen family runs its light model for easy work.
2. A recorded hand-back: the plan names when the primary architect returns.
3. A disguised-stop rule: a limit that reads like a question is classified as a
   provider stop.

## 2. Published limit messages

### Claude Code

- `You've hit your session limit · resets 3:45pm`
- `You've hit your weekly limit · resets Mon 12:00am`
- `You've hit your Opus limit · resets 3:45pm` / `Sonnet limit`
- `Usage limit reached · limit resets 3:45pm` with
  `Continuing automatically at 3:45pm · Esc to cancel`
- Warnings: `You've used 85% of your session limit · resets 3:45pm`
- With usage credits: `5-hour limit resets [time] - continuing with usage credits`

Sources: <https://support.claude.com/en/articles/12466728-troubleshoot-claude-error-messages>,
<https://code.claude.com/docs/en/errors>, <https://code.claude.com/docs/en/costs>.
The session and weekly limits are shared across models; the Opus/Sonnet limits
apply to that family only.

### Codex CLI

One sentence with a plan-specific tail:

- Free/Go: `You've hit your usage limit. Upgrade to Plus to continue using Codex (…), or try again at …`
- Plus: `You've hit your usage limit. Upgrade to Pro (…), visit … to purchase more credits or try again at 3:42 PM.`
- Pro: `You've hit your usage limit. Visit … to purchase more credits or try again at …`
- Business/Enterprise: `… send a request to your admin or try again at …`
- Model-only: `You've hit your usage limit for <limit>. Switch to another model now, or try again at …`

Sources: <https://everpod.ai/guides/codex-usage-limit-reached>,
<https://www.thinkfacility.com/errors/codex-youve-hit-your-usage-limit>,
<https://github.com/openai/codex/blob/main/codex-rs/protocol/src/error.rs>.
`codex exec` does not retry; the run exits 1.

### Cursor

- `You've hit your usage limit. Upgrade for more usage. Get more credits on higher plans.`

Source: <https://didreset.com/errors/cursor-you-have-hit-your-usage-limit-upgrade-for-more-usage>,
<https://engineerfoodie.in/blog/cursor-usage-limit-reached>.

### Grok

- `You've reached your Grok Bot usage limit. It resets in {N} days.`
- `Use a reset token from settings …`
- The X Subscription pool refreshes weekly; prepaid credit does not reset.

Sources: <https://didreset.com/errors>, <https://docs.grok.com/help/models-and-usage/usage-limits>.

### Antigravity (Google)

- CLI: `⚠ Individual quota reached. Please upgrade your subscription to increase your limits. Resets in 143h57m55s.`
- `RESOURCE_EXHAUSTED (code 429): Individual quota reached. … Resets in 167h39m40s.`
- `Third-party quota reached. Please switch to Gemini models or upgrade your subscription …`
- `Your AI credits balance is too low to continue.`

Sources: <https://openmead.com/en/errors/antigravity-individual-quota-reached>,
<https://antigravity.google/docs/cli/commands/usage>,
<https://github.com/google-antigravity/antigravity-cli/issues/789>.

### Gemini CLI

- `Quota exceeded` / rate-limit messages from the API, with a `retry-after`.

## 3. Why these look like user input

The user's report is confirmed by the strings above: a limit ends on a question
or an offer, not only on an error. Examples:

- Codex: "…purchase more credits or try again at 3:42 PM."
- Antigravity: "Please upgrade your subscription …"
- Claude Code: "Continuing automatically at 3:45pm · Esc to cancel"

An orchestrator that treats a trailing question as a prompt waits for a person
who is not there. The detector therefore marks the line `disguised` whenever it
both names a limit and offers a purchase, upgrade or wait, and pauses the
account for the reset instead of waiting.

## 4. Reset time forms seen in the wild

| Form | Example | Handling |
| --- | --- | --- |
| Clock time, local | `resets 3:45pm` | Today at that time, tomorrow if already past |
| Clock + date | `try again at Dec 7th, 2026 10:03 AM` | The written date, even if past |
| Weekday + time | `resets Mon 12:00am` | The next such weekday |
| Countdown | `Resets in 143h57m55s` | Now plus the countdown |
| Hours and minutes | `resets in 5 hours and 3 minutes` | Now plus the delta |
| Days | `It resets in 2 days` | Now plus the days |
| None | Cursor's message | No pause is invented; the event is still recorded |

## 5. Limits of this research

- The strings come from documentation and user reports dated between September
  and December 2026; a vendor can change wording at any time. An unrecognised
  line leaves today's stall supervision in place, so the failure is a delay, not
  data loss.
- Cursor and Antigravity do not publish an error reference; their strings come
  from user reports.
- The reset time is local to the controller. A machine in another timezone can
  pause for a longer or shorter time; work is never lost.
