---
title: FAQ
description: Short answers to common questions about DevWeft.
---

### Is DevWeft free?

Yes. DevWeft is open source under the Apache 2.0 licence and needs no account. The AI models your agents use are a separate matter: DevWeft's free-only mode stops it from starting a model unless you've recorded that the model is free.

### Does it come with an AI model?

No. Task workers run through OpenCode, with the models you have set up for it: free, local or paid. Claude Code and Codex can lead as architect and reviewer.

### Will it spend my money?

Not by itself. In free-only mode a model with an unknown price counts as paid and won't run, and there is no paid fallback. Check prices on the provider's own page before you record a model as free, because DevWeft trusts what you record.

### Can it push to my main branch?

No. Agents work on their own branches. DevWeft can push only task branches and `ai/integration`, and only if you allow it. Merging into your main branch is up to you. See [Connect a Git repository](../git-and-github/). *(Releases after 0.1.7.)*

### Can DevWeft integrate a task as soon as I pass it?

Yes, into `ai/integration`, if you turn on **Integrate automatically after a passed review** for the project. You still review each task and merge into your main branch yourself. *(Releases after 0.1.7.)*

### Does it send my code or usage data anywhere?

DevWeft has no telemetry and no DevWeft account. If you connect a Git remote, DevWeft contacts that host only when you connect it or ask it to push or use GitHub. Your agents talk to their model providers under those providers' terms, so a local model keeps everything on your machine.

### Does it work on Windows?

Yes. Download `devweft-windows-x64.exe` from the [releases page](https://github.com/saddam0509/DevWeft/releases/latest), or build from source. Agents run with reduced isolation (sandbox level L0); for stronger isolation, use Linux or macOS. WSL2 should work but hasn't been tested yet.

### Can I use local models?

Setup finds Ollama and LM Studio servers. Full support for coding tasks on local models is still being built.

### I'm a student. Where do I start?

Follow [your first 10 minutes](../first-10-minutes/), then try the [learning mission](../learn/). Neither needs a paid model.

### Why is my task stuck at `ready`?

The model isn't eligible yet. See [If the task just waits](../first-real-agent/#if-the-task-just-waits).
