# Free router user guide

DevWeft's free router is a local service that lets you use free AI models from your own tools — OpenCode, OpenDesign, or any OpenAI-compatible client — without paying for a model subscription. It runs on your machine and listens on `http://127.0.0.1:42107/v1` by default. You give it a router token, add the router as a provider in your tool, and it tries several free sources in turn until one answers.

## What the free router never does

- It never sends your prompts to paid models. Only sources the catalogue marks as free are used.
- It never shares or rotates accounts to pass provider limits. One account per provider, always.
- It never pretends to be another app or client. It identifies itself as DevWeft.
- It never sends your data to anyone except the source you chose. No telemetry leaves DevWeft.

## Quick start

1. Open DevWeft and go to **Connections › Free router**.
2. Accept the terms shown for Kilo. Kilo is on by default after you consent.
3. Copy the router address and token shown on that page.
   - Default address: `http://127.0.0.1:42107/v1`
   - Token: the router token kept in `<config>/router-token` (32 random bytes, readable only by you).
4. Add the router as a provider in OpenCode (see "Use it from your tools") or use any OpenAI client with the address and token.

From a terminal, `devweft router` does the same:

```
devweft router                         # on or off, address, masked token, order
devweft router sources                 # every source and its status
devweft router consent kilo            # read Kilo's terms; add --accept to agree
devweft router connect groq --key <vault-key-id>
devweft router enable groq
devweft router order groq kilo         # your order; `order auto` switches back
devweft router test groq
devweft router explain                 # why sources are tried in this order
devweft router token                   # prints only the token, e.g. for $(devweft router token)
devweft router token --rotate          # new token; old clients stop working
```

## Connect more sources

Every source in the catalogue is listed below. Only Kilo and the local servers (Ollama and LM Studio) are on by default. Every other source is off until you connect it.

| Source | What you need | Free limits | Things to know |
|--------|---------------|-------------|----------------|
| Kilo | no key | Anonymous, limited per IP address (about 200 requests an hour) | Some providers may log or train on your prompts. Do not send private code you cannot share. |
| OpenRouter | **Sign in with OpenRouter** in Connections › Free router (DevWeft gets a key and keeps it in your vault), or paste a key from openrouter.ai/settings/keys | 20 a minute; 50 a day; 1,000 a day after a one-time $10 credit purchase | Free models are served by third parties whose data policies vary. One account per person; no sharing or reselling. |
| Gemini | sign in at aistudio.google.com, then a free key at aistudio.google.com/apikey | Per-project daily limits at aistudio.google.com/rate-limit; reset at midnight Pacific | May train on your prompts; may be reviewed by people. 18+ only. Not available in the EU, UK or Switzerland. |
| Groq | sign in at console.groq.com, then a free key at console.groq.com/keys | Small per-minute token limit; best for short prompts (10 a minute, 100 a day, 8,000 tokens a minute, 200,000 tokens a day) | No training on your prompts. One account per person; no reselling. |
| NVIDIA NIM | sign up at build.nvidia.com, then a key at build.nvidia.com | Trial credits on sign-up; evaluation only (40 a minute) | Inputs and outputs are logged. Evaluation only, not production work. |
| Cloudflare Workers AI | sign up at dash.cloudflare.com/sign-up, then an API token at dash.cloudflare.com/profile/api-tokens, plus your account id | 10,000 neurons a day, reset at 00:00 UTC | Uses your Cloudflare account's free Workers AI allowance. No training. |
| Z.ai | sign in at z.ai, then a free key at z.ai/manage-apikey/apikey-list | Free Flash models; limits shown in your Z.ai console | Only the free Flash models are used. |
| SambaNova | sign up at cloud.sambanova.ai, then a key at cloud.sambanova.ai/apis | Very small daily request limit (20 a minute, 20 a day, 200,000 tokens a day) | One account per person. |
| Cohere | sign in at dashboard.cohere.com, then a trial key at dashboard.cohere.com/api-keys | 1,000 calls a month on a trial key (20 a minute) | Trial keys are not for production or commercial use. |
| Mistral | sign up at console.mistral.ai, then a key at console.mistral.ai/api-keys | Free API tier unconfirmed; the current docs say free mode has no API access | Free-mode data may be used for training unless you opt out. DevWeft only uses Mistral after a successful test. |
| OmniRoute | your own OmniRoute gateway | Limits of the accounts you added to OmniRoute | Routes through the OmniRoute gateway you run and its accounts. |
| FreeLLMAPI | your own FreeLLMAPI gateway | Limits of the keys you added to FreeLLMAPI | Routes through the FreeLLMAPI gateway you run and its keys. |
| DSH | your own DSH standalone gateway | Limits of your own DSH standalone gateway | Routes through your own DSH standalone gateway. Warning: DSH's OpenCode lane imitates the official OpenCode client, which OpenCode's terms may forbid, and DSH downloads extensions from its own registry. Use at your own risk. |
| Ollama | nothing; it runs on this machine | Runs on this machine; no limits | Runs on this machine. No training. |
| LM Studio | nothing; it runs on this machine | Runs on this machine; no limits | Runs on this machine. No training. |
| LLM7 | a token at token.llm7.io | About 30 requests a minute without a token | Low-trust source: model origins are unclear. Do not send private code. |
| Pollinations | a key at enter.pollinations.ai | 20 a minute and 2,000 a day on zero-price models; needs a positive balance | Low-trust source: community-hosted models. Do not send private code. Some models are community-hosted. |

The "What you need" column uses: no key, a free key, account id + token, sign in, or your own gateway.

## Consent

Some sources ask for your OK before they can be used. This happens when a source's prompts may be trained on or logged, or when it carries a restriction such as adult-only, a region block, non-commercial use, or evaluation only. The router page shows the source's terms and an Accept button. Your acceptance is stored together with the exact terms text it covered.

If a source's terms change in a new release, your old acceptance no longer counts and you are asked again. Kilo needs consent because its free models may train on prompts.

### Workers and training

Accepting a source's terms covers your own chats. Workers follow a separate rule, set per project: by default a project's workers only use sources that never train on prompts (for example Groq, Cloudflare or a local Ollama). A source that may train (Kilo, the Gemini free tier) is skipped for them.

To let a project's workers use those sources too, do one of these:

- add the project with `devweft project add <path> --allow-training`
- run `devweft project training <id> allow` (`deny` turns it off again)
- tick "Allow sources that may train" on the project's Quality stack card

Each change is recorded in the activity log.

## Order

The router decides which source to try first in one of two ways.

**Automatic** (the default). The router scores each eligible source and tries the highest-scoring one first. Local servers (Ollama, LM Studio) always come after the cloud sources, so they answer when you are offline or every cloud source fails. The score looks at, in plain words:

- availability — how often the source has answered recently
- headroom — how much of its daily quota is left
- accuracy and popularity — from the bundled snapshot of model quality: the [LMArena text leaderboard](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) (overall ratings, published 2026-12-23; © LMArena, CC BY 4.0, ratings rescaled to 0–1)
- fit — whether the source supports the tools you asked for and has enough context for your prompt
- speed — how quickly the source tends to answer

Anything unknown counts as neutral. When scores tie, the catalogue order decides.

**My order**. You set the source order on the router page, and it wins. A healthy source you placed higher is tried before any source below it, regardless of its score. Models inside a source are ordered by score.

Every order is explainable: the router page shows, for each candidate, which parts of the score counted and why.

## Use it from your tools

Add the router as an OpenAI-compatible provider using the address and token from **Connections › Free router**.

**OpenCode** — add a provider block to `opencode.json`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "devweft": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "DevWeft free router",
      "options": {
        "baseURL": "http://127.0.0.1:42107/v1",
        "apiKey": "<router-token>"
      },
      "models": {
        "devweft/auto": { "name": "DevWeft auto (free)" },
        "devweft/coding": { "name": "DevWeft coding (free)" }
      }
    }
  }
}
```

Replace `<router-token>` with the router token from the web page. `devweft/auto` is the default model and picks the best free source for each request. `devweft/coding` behaves like `devweft/auto` for now; it is kept so your config will not need changing when coding-specific ordering arrives. You can pin a single source and model as `<source>/<model>` (for example `groq/llama-3.3-70b-versatile`), after which the normal order follows.

**Any OpenAI client** — set these environment variables:

Posix shell:
```
export OPENAI_BASE_URL='http://127.0.0.1:42107/v1'
export OPENAI_API_KEY='<router-token>'
```

PowerShell:
```
$env:OPENAI_BASE_URL = 'http://127.0.0.1:42107/v1'
$env:OPENAI_API_KEY = '<router-token>'
```

**OpenDesign** — add an OpenAI-compatible provider:

```
Base URL: http://127.0.0.1:42107/v1
API key: <router-token>
Model: devweft/auto
```

## When things go wrong

**Needs a key** — the source requires a key you have not added yet. Add it on the router page.

**Needs your OK** — the source needs your consent first. Accept its terms on the router page.

**Key rejected** — the key you saved is wrong or expired. Replace it on the router page.

**Not available in your region** — the source restricts your region. Choose another source.

**Not running** — for a local server (Ollama, LM Studio, or your own gateway): that server is not answering. Start it, then test the source again.

**Router off** — the router starts with DevWeft. If the router page says it is off, the reason is shown there: usually `routerEnabled` is false, or another program uses the port. Change `routerPort` or stop that program, then restart DevWeft.

**Back in …** — a source is cooling down after rate limits. Wait for the time shown, or use another source.

**503 — No free model is available** — no source is ready: connect one or accept its terms on the router page.

**503 — Every free source failed** — every ready source was tried and none answered. The answer lists what was tried and why. Try again later, or connect another source.

## Settings

- `routerEnabled` — turns the router on or off.
- `routerPort` — the loopback port the router listens on (1024–65535; default 42107).
- `routerSignalsRefresh` — off by default. Nothing is downloaded unless you turn it on. When on, DevWeft downloads the public [LMArena text leaderboard](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) (CC BY 4.0, © LMArena) at most once a week and uses its ratings to prefer stronger models in automatic order. It is a plain download; nothing about you is sent. The copy is kept in your DevWeft data folder (`router-signals.json`).

These are user-only settings. A project config file cannot change them.

## DSH and OpenCode Zen

DSH is an optional gateway you run yourself. It is off by default and carries a warning about its OpenCode lane and its own extension registry; use it at your own risk.

OpenCode Zen's free models are used through OpenCode itself, not through the router.
