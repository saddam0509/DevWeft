# DevWeft on a low-spec machine

This guide is for students using DevWeft on an older laptop — for example 8 GB RAM, no graphics card, and a slow disk. It describes DevWeft as it is today.

## Use free cloud sources first

You do not need a local model to use DevWeft. Start with DevWeft's free router, which tries several free sources in turn until one answers (see [the free router guide](FREE-ROUTER.md)).

The free router runs on your machine and listens on `http://127.0.0.1:42107/v1` by default. From a terminal:

```text
devweft router                 # on or off, address, masked token, order
devweft router sources         # every source and its status
devweft router test kilo       # test a source
devweft router explain         # why sources are tried in this order
```

Add the router as a provider in OpenCode:

```json
{
  "provider": {
    "devweft": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "DevWeft free router",
      "options": {
        "baseURL": "http://127.0.0.1:42107/v1",
        "apiKey": "<router-token>"
      },
      "models": {
        "devweft/auto": { "name": "DevWeft auto (free)" }
      }
    }
  }
}
```

Replace `<router-token>` with the router token from the Connections › Free router page. DevWeft never sends prompts to paid models. Only sources the catalogue marks as free are used.

## Use a local model server for offline or private work

If you are offline, or you want your prompts to stay on this machine, run a local model server such as Ollama or LM Studio and DevWeft will use it.

DevWeft discovers local servers on loopback only:

- Ollama on port 11434 (setting `discoveryOllamaPort`)
- LM Studio on port 1234 (setting `discoveryLmstudioPort`)

Before DevWeft recommends a model for local execution, it estimates whether the model fits this device and checks that it is allowed. Fit never bypasses eligibility: a model that does not fit is shown with its required memory and is never recommended for local execution here.

The estimate is honest about what it does not know:

- VRAM is unreadable on this probe, so DevWeft never claims a model fits the GPU. It only checks free RAM.
- When the KV-cache size per token is unknown, it defaults to 0.5 MB per token.
- When runtime overhead is not stated, it defaults to 596 MB.

Every substitution is listed in the estimate's assumptions. If your machine has 8 GB RAM, a small quantised model (for example a few billion parameters at 4-bit) may fit CPU-slow; a large model will not. Downloads always need your approval and never happen silently.

## One worker at a time

The Free student recipe sets `maxWorkers` to 1, so DevWeft runs one worker at a time and leaves RAM free for your editor and browser. Apply it in Setup, or run `devweft recipe apply free-student`.

Workers use the free router only after you allow it once: in Setup › Free models, choose **Allow for workers**. A worker whose project has not allowed training only uses sources that never train on prompts, such as a local model server.

- Close other apps while working, especially browsers and electron apps.
- Re-open only what you need for the task.
- The web UI and the terminal UI (`devweft tui`) show the same work. Use whichever feels faster on your machine.

If everything is slow:

- Use `devweft/auto` through the free router instead of a local model.
- Choose a smaller model.
- Work offline with a small local model only when it fits.
- If a free source runs out of quota, the router shows how long to cool down. Switch to another source or wait. There is no paid fallback — DevWeft never spends money.

## If something goes wrong

- Needs a key — add it on the Connections › Free router page.
- Needs your OK — accept the source's terms on the router page.
- Key rejected — replace the key on the router page.
- Not available in your region — choose another source.
- Not running — for Ollama or LM Studio, start the server, then test the source again.
- Router off — the router page shows the reason, usually `routerEnabled` is false or another program uses the port. Change `routerPort` or stop that program, then restart DevWeft.
- 503 — No free model is available — connect a source or accept its terms on the router page.
- 503 — Every free source failed — the answer lists what was tried and why. Try again later, or connect another source.
