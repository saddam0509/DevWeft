# Architect tiers, model steps and provider stops

This page is the operator guide for the pre-built architecture: who plans, who
is the backup, who does the work, which model step a task uses, and what happens
when a provider allowance runs out.

## The shipped architecture

| Role | Default | Model ladder (light / standard / deep) |
| --- | --- | --- |
| Architect primary | `claude-code` (anthropic) | `claude-haiku-4-5` / `claude-sonnet-4-5` / `claude-opus-4-5` |
| Architect backup | `codex` (openai) | `gpt-5.5-mini` / `gpt-5.5` / `gpt-5.5-codex` |
| Worker | `opencode-free` (opencode) | `coding-free-fallback` for all three steps |
| Reviewer | `claude-code`, then `codex` | same ladders |

The keys above are the shipped starting point. A key that is not in
`allowedRunners` is never chosen; the plan reports `not listed` instead of
inventing a model.

## Edit the architecture

Create `<config>/architecture.json` (the config root is printed by
`devweft doctor`). Shape:

```json
{
  "version": 1,
  "tiers": [
    {
      "id": "claude-code",
      "provider": "anthropic",
      "label": "Claude Code",
      "ladder": {
        "light": "anthropic/claude-haiku-4-5",
        "standard": "anthropic/claude-sonnet-4-5",
        "deep": "anthropic/claude-opus-4-5"
      }
    }
  ],
  "architect": { "primary": "claude-code", "backups": ["codex"] },
  "workers": ["opencode-free"],
  "reviewers": ["claude-code", "codex"],
  "weights": {
    "trivial": "light",
    "small": "light",
    "standard": "standard",
    "heavy": "deep",
    "critical": "deep"
  }
}
```

An invalid file is refused with every issue named; the built-in plan is not
applied in its place. With no file, the built-in plan is used and the command
says `source: built-in`.

Run `devweft architect status --weight heavy` to see the plan. Add `--json` for
one machine-readable object.

## How the task weight is chosen

The classifier reads the task's stored fields only; no model call:

| Signal | Effect |
| --- | --- |
| Objective shorter than 60 characters | −1 |
| Objective longer than 600 characters | +2 |
| Trivial words (typo, rename, comment, docs, format, …) | −2 each, at most two |
| Heavy words (refactor, migration, schema, security, auth, race, …) | +2 each, at most three |
| More than 4 / 8 acceptance bullets | +1 / +2 |
| Selected skills | +1 |
| Three or more dependencies | +1 |
| A retry | +1 |
| `critical` / `security` / `breaking` / `p0` label | +4 |
| `trivial` / `docs-only` label | −4 |

Score → weight: ≤ −3 trivial, ≤ 0 small, ≤ 3 standard, ≤ 6 heavy, else critical.
A trivial task on an "Opus" architect runs the light model; a critical task runs
the deep model.

## Failover and hand-back

1. The primary architect is active while its provider is not limit-paused and a
   ladder key is listed.
2. A recorded pause on the primary provider makes the first available backup the
   active architect. The plan records the primary's reset as `handbackAt`.
3. The note says, in plain words, when DevWeft hands the role back. Once the
   clock passes that time the primary is active again. No restart is needed and
   nothing is stored in a second place.

A pause is stored in `limit_pauses` for the matching account, so a restart keeps
it. `devweft quota` shows the same pause.

## What the plan does to real work

`serve` rebuilds the plan when it launches a task whose role is `architect` or
`reviewer`. The launch uses:

- the task's weight, from its stored objective, acceptance criteria, skills,
  dependencies and attempt count, to pick the ladder step;
- the active architect, primary or backup, as the model family;
- the listed candidate for that model key, so an unlisted key is never started.

Each such launch records one `architect-launch` event with the tier, model,
weight, step, `onBackup` and `handbackAt`. The paused primary is read from
`limit_pauses` at every launch, so once the reset passes the next launch uses the
primary again with no timer and no restart. That is the automatic hand-back.

A launch is refused, not guessed, when `architecture.json` is invalid
(`architecture-config-invalid`) or no architect model is listed
(`no-architect-model`). The task stays leased and the event names the reason.
Other roles keep the lease-owner or coder-chain model choice.

## How a provider stop is recognised

The detector reads worker output lines. It knows these published messages:

| Provider | Example line | Reset |
| --- | --- | --- |
| Claude Code | `You've hit your session limit · resets 3:45pm` | clock time |
| Claude Code | `Usage limit reached · limit resets 3:45pm` | clock time |
| Codex | `You've hit your usage limit. … purchase more credits or try again at 3:42 PM.` | clock time |
| Cursor | `You've hit your usage limit. Upgrade for more usage.` | none |
| Grok | `You've reached your Grok Bot usage limit. It resets in 2 days.` | days |
| Antigravity | `Individual quota reached. … Resets in 143h57m55s.` | countdown |
| Gemini | `Quota exceeded` / rate-limit messages | none |

A line that offers a purchase, an upgrade or a wait is marked `disguised`. It is
a provider stop, not a request for user input. A line with no limit phrase is
ignored, so ordinary conversation and real questions do not pause an account.

On the first stop in an attempt, DevWeft:

- records one `provider-stop-detected` event (token, attempt, provider, kind,
  window, disguised, reset, evidence line);
- pauses every account whose provider belongs to that family until the named
  reset;
- leaves the attempt running (the agent may be wrapping up) — the scheduler's
  existing eligibility, lease and exit handling take over.

A stop without a reset time records the event and sets no pause. It never
invents a time.

## Where to see the plan

- CLI: `devweft architect status [--weight <w>] [--json]`.
- TUI: open the palette (`:`) and choose `Architect plan`. The overlay shows
  the active architect, its model, the step and the hand-back time. Esc closes
  it.
- Web: Settings shows the **Architect plan** panel beside store recovery. It
  reads the same plan from `GET /v1/architecture` and never writes.

The API route and both surfaces are read-only. A failed read shows a message,
never a guessed architect or time. (ADR-017/018)

## Check it yourself

```bash
devweft architect status                       # built-in plan, standard weight
devweft architect status --weight trivial      # the light step is chosen
devweft architect status --weight critical     # the deep step is chosen
devweft architect status --json                # machine-readable plan
```

After a real limit, `devweft quota` shows the paused account and
`devweft events` shows one `provider-stop-detected` event with the evidence
line. When architecture or review work launches, one `architect-launch` event
names the tier (primary or backup), the model, the weight, the step and the
hand-back time.

## Store import conflicts

`devweft store import <dir>` no longer replaces an existing row silently. It
compares every exported row by primary key: identical rows are left alone, and a
row with other values refuses the whole import, naming the table, key and
columns. Pass `--replace-conflicts` only when you mean to replace them. A
refused import leaves no store behind.

## Limits and current gaps

- The plan chooses the launch model for architecture and review tasks. It does
  not start a separate long-running architect process: the leased worker runs
  on the architect model.
- The Web and TUI show the standard-weight plan. A per-task weight is only in
  dispatch and the CLI's `--weight`.
- Weight classification is a heuristic. It never blocks work; add a `critical`
  label to raise a task by hand.
- An unrecognised new provider message leaves today's stall supervision in
  place: a delay, never lost work.
- Reset times are local to the controller's clock, as providers print them.
