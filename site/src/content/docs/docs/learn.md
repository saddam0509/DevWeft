---
title: Learning missions
description: Learn real software work through a story-led project, inside the same tool professionals use.
---

DevWeft can teach as well as work. Its **Learn** mode wraps the normal workflow (research, specification, code, tests, a local run) in a story with checkpoints and hints, so students practise the real thing rather than a separate tutorial app.

## The first mission: A Better Place to Live

In `apartment-maintenance-001`, residents of a building report faults in a chat group, the manager chases technicians by phone, and the committee wants to know what's going on. Your job is to build the system that fixes that, one checked step at a time.

The mission is installed on your machine the first time you run `devweft serve`. Follow it in the web UI, the terminal UI or from the command line:

```bash
devweft learn paths      # the learning paths and which ones are ready
devweft learn status     # where you are in the mission
devweft learn aids       # hints for the current step
```

## How it treats learners

- **Your progress stays on your computer.** Nothing is uploaded.
- **Hints come in levels**, so you can ask for a nudge before the answer.
- **Progress is based on evidence**, such as tests that pass, not on clicking Next.
- **Explanations from an AI mentor** run only if you have set up an eligible model. Without one, DevWeft says so and carries on without them.

## What's ready and what isn't

The mission and the learning views work in the source build today. The mission's story text is still a draft. A guided **Build** path, where you bring your own project idea and get an adaptive plan, is designed but not built yet, and so is a hosted version for classrooms. See [Status](../status/).
