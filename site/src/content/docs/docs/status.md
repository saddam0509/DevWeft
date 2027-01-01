---
title: Status and limits
description: What works in DevWeft 0.1.6, what's planned, and the known limits.
---

DevWeft **0.1.6** is an early release. It ships as self-contained Linux x64 and Windows x64 binaries (unsigned, with SHA256 checksums) on the [releases page](https://github.com/saddam0509/DevWeft/releases/latest), and still runs from source with Node.js 24.

## Works today

- The controller, task lifecycle, retries and restart recovery
- Per-task Git branches; you review, integrate and merge
- Chat & spec: an idea becomes requirements, an OpenSpec change and small tasks
- The built-in free-model router, on by default, across the free providers you connect (Kilo only after you consent)
- Workers on OpenCode through the router, installed coding CLIs, and agents you register
- Parallel workers sized to your machine, with a guard against overlapping files; new workers wait while memory pressure is high
- Architect and backup roles, and pausing at provider limits
- The web UI and the terminal UI, with the same projects, tasks and actions
- Sandbox levels on Linux, tested on real hardware
- Backups, health checks, export, import, upgrade and rollback
- An update notice in the web UI, terminal UI and CLI, and one-step `devweft upgrade` that checks the download against the release checksums
- Choosing the chat model from the free router's list
- Learning missions and paths

## Planned

- Signed binaries, a macOS download, and an npm package
- The guided **Build** path for your own project ideas
- A hosted learning pilot for classrooms
- A network allowlist for the L1 sandbox

## Known limits

- **Windows** runs at L0 only, with reduced isolation. The Windows binary is built and checked on GitHub's Windows machines; reports from real PCs are welcome.
- **macOS** sandboxes and memory-pressure readings have been tested on GitHub's build machines, not yet on a real Mac with a real agent.
- **L1** lets agents reach the internet.
- Merging into your main branch is a button in the web UI and `M` in the terminal UI, for a person at the machine only. `devweft task approve-merge` records a merge you made yourself with Git.
- Free tiers change. Quotas, terms and which models are free stay yours to check; an unknown price counts as paid.

Follow progress in the [roadmap](https://github.com/saddam0509/DevWeft/blob/main/ROADMAP.md) and the [issues](https://github.com/saddam0509/DevWeft/issues).
