<!-- Public project introduction. Active development lives in docs/foundation. -->
<p align="center">
  <img src="https://raw.githubusercontent.com/saddam0509/DevWeft/docs/foundation/docs/assets/readme/logo.webp" alt="DevWeft logo" width="200">
</p>

<h1 align="center">DevWeft</h1>
<p align="center"><strong>Many agents. One mission.</strong></p>
<p align="center">An open-source, local-first AI engineering platform for people who want to learn, build and deliver meaningful software.</p>

<p align="center">
  <a href="https://github.com/saddam0509/DevWeft/tree/docs/foundation"><img src="https://img.shields.io/badge/Status-Active%20development-2563EB?style=flat-square" alt="Status: active development"></a>
  <a href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-14B8A6?style=flat-square" alt="Apache 2.0 licence"></a>
  <img src="https://img.shields.io/badge/Architecture-Local--first-0B1026?style=flat-square" alt="Local-first architecture">
  <img src="https://img.shields.io/badge/AI-Free--first-2563EB?style=flat-square" alt="Free-first AI policy">
</p>

<p align="center">
  <a href="#why-devweft">Why DevWeft</a> ·
  <a href="#one-platform-three-journeys">Our vision</a> ·
  <a href="#learning-through-real-problems">Learning</a> ·
  <a href="#current-development-status">Status</a> ·
  <a href="#community-and-contributions">Contribute</a>
</p>

> **Early development — not a public release.** This default branch is the public introduction. The working source, technical documentation and development evidence are in [`docs/foundation`](https://github.com/saddam0509/DevWeft/tree/docs/foundation). The interfaces and learning experience are still being developed. There is no published installer or official live product website yet.

## Why DevWeft

AI has made building software more accessible, but access to AI alone does not create understanding. Generating working code is not the same as knowing why it works, recognising its limitations or being able to fix it when things go wrong.

DevWeft grew out of a concern about the gap between academic learning, practical engineering skills and responsible AI use, particularly among young people entering the technology industry in Bangladesh.

We want to help learners become independent thinkers and capable problem-solvers, not merely consumers of AI-generated answers. At the same time, professional engineers deserve tools that coordinate AI agents reliably, respect their privacy and keep them in control of their work.

Our ambition begins in Bangladesh, but the platform is being designed for an international, open-source community.

**AI should strengthen human judgement, not replace it.**

## One platform, three journeys

| Journey | Who it is for | Experience |
| --- | --- | --- |
| **Learn** | Students, beginners and professionals exploring unfamiliar technologies | Guided missions, interactive exercises, practical feedback and independent assessments. |
| **Build** | Creators, entrepreneurs and independent developers | Turn an idea or real-world problem into a researched, designed, tested and working product. |
| **Engineer** | Experienced developers and engineering teams | Coordinate AI agents, plan and delegate tasks, review evidence and control engineering workflows. |

These are intended to be different experiences over the same engineering foundation, not separate applications. Learn and guided Build are planned; the Engineer foundation is under active development.

```mermaid
flowchart TD
    L["Learn"] --> C["DevWeft engineering core"]
    B["Build"] --> C
    E["Engineer"] --> C
    C --> A["AI agents and model routing"]
    C --> G["Specifications, Git and review"]
    C --> T["Testing, security and evidence"]
    C -.-> P["Optional learning and capability packs (planned)"]
```

## Learning through real problems

Our planned flagship mission, **A Better Place to Live**, begins with an ordinary apartment building.

Residents report water supply problems, broken lifts and maintenance requests in a group chat. The manager struggles to follow up, technicians miss appointments, payments are difficult to reconcile, and the building committee has no reliable record of unresolved issues.

A learner takes on the challenge of understanding this situation and designing a better solution. Rather than asking AI to build everything immediately, they investigate the problem, talk to stakeholders, define requirements, create a prototype, learn Git and OpenSpec, develop the application, test it and explore how to operate it within a realistic budget.

```
Discover → Research → Specify → Design → Build → Test → Deliver → Improve
```

<details>
<summary><strong>Explore the planned learning ecosystem</strong></summary>

- Real-world missions and personalised learning paths across web, mobile, desktop, data, AI, networking, security and infrastructure.
- Short challenges, interactive visual playgrounds, practical laboratories and code comprehension exercises.
- Debugging and failure recovery, system design comparisons, testing automation and responsible AI engineering.
- Virtual software workplaces, collaborative projects, open-source contribution journeys and entrepreneurship.
- AI mentorship that encourages reasoning, progressive hints and independent verification.
- Evidence-based portfolios, multilingual content and educator tools.

These capabilities are planned, not currently available. Learners should be able to build locally without a mandatory paid AI subscription; external services remain subject to their availability, quotas and terms.

</details>

## Local-first by design

- **Your work belongs to you.** Project files, knowledge and learning progress should remain under your control, with no compulsory DevWeft cloud account.
- **Choose your tools.** DevWeft is provider-neutral and designed to reuse authorised agents, models and development tools.
- **Control your costs.** Free-only execution is the default policy; uncertain pricing must not silently become a paid call.
- **Install only what you need.** Optional learning packs, tools, simulations and datasets are part of the modular roadmap. Professionals should not have to download an entire learning library.
- **Keep people in control.** Specifications, task isolation, evidence, security boundaries and human approval matter more than blind automation.
- **Build in the open.** We aim to make the software and its extensible learning ecosystem accessible to contributors worldwide.

## Current development status

DevWeft is in pre-release development. The following reflects the active branch documentation reviewed on 14 December 2026; it is not a claim of independent release acceptance.

| Area | Status |
| --- | --- |
| Local controller, durable task lifecycle, leases and bounded retries | Engineering foundation implemented in the development branch |
| Git-isolated task execution, review and human-controlled integration | Engineering foundation implemented |
| Free-only model eligibility and configurable agent execution | Engineering foundation implemented |
| Web UI — Control Center | Working development implementation; design and acceptance work ongoing |
| Terminal UI — Mission Control | Working development implementation; design and acceptance work ongoing |
| OpenSpec and task-scoped MCP integration | Engineering foundation implemented |
| Design companions and guided Build experience | Planned / under evaluation |
| Interactive learning missions, modular packs and community catalogue | Planned / specified |
| Official website, public installation packages and general availability | Not released |

Platform evidence is currently strongest on Linux. The active branch reports macOS CI evidence only and reduced isolation (L0) on Windows. Do not assume production readiness or equivalent platform support.

For current details, follow the [development README](https://github.com/saddam0509/DevWeft/tree/docs/foundation), [project status](https://github.com/saddam0509/DevWeft/blob/docs/foundation/PROJECT-STATUS.md) and [roadmap](https://github.com/saddam0509/DevWeft/blob/docs/foundation/ROADMAP.md).

## Explore the development work

| Resource | Description |
| --- | --- |
| [Active development branch](https://github.com/saddam0509/DevWeft/tree/docs/foundation) | Source code, current capabilities, screenshots and experimental quick start |
| [Product vision](https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/product/VISION.md) | Mission and product principles |
| [Product requirements](https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/requirements/PRD.md) | Confirmed requirements |
| [Technical architecture](https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/architecture/TECHNICAL-ARCHITECTURE.md) | Runtime topology and engineering decisions |
| [Learning expansion plan](https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/planning/LEARNING-EXPANSION-PLAN.md) | Reconciliation of the learning, design and free-resource vision |
| [Contributing guide](https://github.com/saddam0509/DevWeft/blob/docs/foundation/CONTRIBUTING.md) | Development and contribution expectations |
| [Issues](https://github.com/saddam0509/DevWeft/issues) | Public feedback and tracked work |

The development README contains source-based instructions for experimental exploration. It is not an official end-user installation guide. Use a disposable test environment and do not use sensitive or production data while evaluating early builds.

## Community and contributions

DevWeft is founder-led while the core architecture, interfaces and first learning journey mature. We intend to welcome a broader contributor community once the foundations and contribution contracts are ready.

You do not have to be a software engineer to help shape this project. Educators, students, designers, researchers, industry specialists and open-source maintainers can all bring useful perspectives.

<details>
<summary><strong>How you could contribute</strong></summary>

| Contribution | Examples |
| --- | --- |
| Real-world problems | Describe an everyday problem and its users, constraints and desired outcomes. |
| Learning materials | Suggest original questions, exercises, case studies, learning missions or explanations. |
| Educational review | Help assess clarity, accessibility, technical accuracy and learning outcomes. |
| Language and accessibility | Suggest translations and ways to make learning more inclusive. |
| Engineering | Report reproducible defects, evaluate compatibility, review documentation or propose a focused technical improvement. |

During this early phase, please discuss substantial contributions through [GitHub Issues](https://github.com/saddam0509/DevWeft/issues) before opening implementation pull requests. Do not submit private interview records, credentials, confidential company code, or content you do not have permission to share.

Our planned package ecosystem will allow independently maintained learning materials and optional integrations to grow without bloating the core application. The public registry, package SDK and publishing workflow are not yet available.

</details>

If this mission resonates with you, follow the repository's progress or share a thoughtful suggestion. There is no need to install anything or commit to contributing before the project is ready.

## Licence

DevWeft is open-source software under the [Apache License 2.0](https://github.com/saddam0509/DevWeft/blob/docs/foundation/LICENSE). Third-party tools, future learning materials and community packages may carry their own licences and terms.

---

<p align="center"><strong>Think independently. Build confidently. Contribute openly.</strong></p>
<p align="center">Starting in Bangladesh. Building for everyone.</p>
