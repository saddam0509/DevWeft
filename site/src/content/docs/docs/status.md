---
title: Status and limits
description: What works today, what's planned, and the known limits of the early preview.
---

DevWeft is an **early preview**. There is no tagged release yet and no download: you build it from source. The first release (0.1) is waiting on the owner's final acceptance tests.

## Works today (source build)

- The controller, task lifecycle, retries and restart recovery
- Per-task Git branches, with merges left to you
- Sandbox levels on Linux, tested on real hardware
- Free-only mode with your own price records
- Control Center (web) and Mission Control (terminal)
- Parallel agents with a guard against overlapping files
- Architect and backup roles, and pausing at provider limits
- Backups, health checks, export and import
- The first learning mission

## Planned

- First tagged release with a downloadable, signed program
- The guided **Build** path for your own project ideas
- A hosted learning pilot for classrooms
- Automatic switching between local and free hosted models for students. Today a local model runs as one more OpenCode model, and setup detects Ollama and LM Studio
- Running task workers on Claude Code, Codex or other agent CLIs directly. Today workers run through OpenCode, or an agent you register yourself
- A network allowlist for the L1 sandbox

## Known limits

- **Windows** runs at L0 only, with reduced isolation.
- **macOS** sandboxes have only been tested on GitHub's build machines, not yet on a real Mac with a real agent.
- **L1** lets agents reach the internet.
- **Node.js 24** is needed to build and run from source.
- `devweft task approve-merge` always refuses; you merge with Git.
- The model catalogue is empty until you opt in to refreshing it, so you need your own price records.

Follow progress in the [roadmap](https://github.com/saddam0509/DevWeft/blob/main/ROADMAP.md) and the [issues](https://github.com/saddam0509/DevWeft/issues).
