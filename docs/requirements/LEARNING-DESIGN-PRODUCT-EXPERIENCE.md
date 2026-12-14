# DevWeft — Interactive Learning, Design & Zero-Cost Product Development

**Product expansion specification and architect handoff**  
**Version:** 1.0 · 14 December 2026  
**Repository:** [saddam0509/DevWeft](https://github.com/saddam0509/DevWeft/tree/docs/foundation)  
**Integration baseline:** `docs/foundation` (reconcile live HEAD before work)  
**Status:** Owner-requested product direction; detailed architecture, candidate integrations, phase boundaries and thresholds are proposals pending repository-native review. This file is an input to OpenSpec, not an already approved or validated OpenSpec change.  
**Audience:** Claude (lead architect), eligible standby architects, product/design contributors and implementation workers.  
**Product identity:** **DevWeft — Many agents. One mission.**

---

## 0. Instruction to Claude and subsequent architects

Treat this document as an extension to the existing DevWeft product and the owner's continuous-development mandate, not a separate application, a replacement plan or permission to discard completed work. The owner wants this direction researched, specified, incorporated into the product roadmap, and progressively delivered, including the public-facing website and branch README. The implementation must be real and verifiable, not a collection of mock UI screens or empty scaffolds.

1. Confirm the current Git HEAD and active architect lease. Read the current `AGENTS.md`, `PROJECT-STATUS.md`, `SESSION-HANDOVER.md`, `docs/planning/MASTER-PROGRAMME.md`, `docs/planning/DEVELOPMENT-PLAN.md`, `ROADMAP.md`, `docs/operations/OWNER-ACTIONS.md`, `docs/operations/ARCHITECT-HANDOVER.md`, `docs/product/VISION.md`, `docs/requirements/PRD.md`, `docs/architecture/TECHNICAL-ARCHITECTURE.md`, `docs/architecture/EXECUTION.md`, ADRs, technology/skills registers, `openspec/config.yaml`, living specs, and active issues/changes. Use Graphify before code exploration in accordance with the repository's instructions. Read root `DESIGN.md`, `brand.tokens.json`, and `packages/website/docs/DESIGN.md` before UI or website design.
2. Produce a gap and overlap analysis with evidence: existing capability, partial implementation, new work, open decision, blocked work, and obsolete/conflicting proposal. Do not recreate capabilities already present. In particular, DW-025 and DW-026 already exist; extend these requirements and allocate additional IDs only if necessary under the repository convention.
3. Reconcile this expansion with the current authoritative master programme and release acceptance work. Do not silently defer, weaken or redefine existing release gates. Assign the expansion to justified roadmap phases, rather than arbitrarily changing release version numbers. Record dependencies and owner actions. Continue independent authorised work even if an optional integration is blocked.
4. Research the candidate technologies at pinned versions, inspect actual source/license files and terms, and conduct bounded proof-of-concept tests using existing permissions. Prefer native interfaces and reuse; never introduce a second scheduler, controller, provider router or competing orchestration framework. Existing approved adapters, provider configurations and security controls remain intact.
5. Convert the agreed scope into actual OpenSpec changes with proposals, delta specs, design and tasks. Follow ADR-036 and `openspec/config.yaml`; cite PRD IDs, ADRs, actual issue (or `none yet`) and affected EXECUTION scenarios. Reuse existing living specs rather than introduce duplicate capabilities. Use the installed OpenSpec version and commands; do not upgrade tooling solely for this task.
6. Follow the standing architect/worker operating model: lease-holding architect coordinates and reviews; OpenCode workers use the approved free route, isolated task branches/worktrees, explicit skills, scoped files, acceptance tests and evidence. Respect existing provider limits, owner-only approvals, and active worker sessions. No changes to global OpenCode, OmniRoute, DSH, watchdog, credentials, sign-ins, or live user projects merely to enable a new integration. Do not introduce a paid fallback.
7. Integrate, test, independently review, correct, document, commit/push and reconcile the next eligible work in accordance with `AGENTS.md`. Only the authorised integration branch may receive routine integration; do not force push, merge protected `main`, change repository settings or publish the website without owner approval. The `website` permanent branch must follow the existing sync process. The owner should retain control of the final publication and release acceptance.
8. Update the product vision, PRD, architecture, roadmap, technology register, planning register, relevant ADRs, operational docs, status/handover and issues as appropriate. Record what is implemented, tested, independently verified, accepted and released separately. The website and README must reflect this distinction. Avoid promising availability on the strength of this proposal alone.

**First architect deliverables:** a concise baseline/overlap report, proposed decision and dependency map, OpenSpec change plan, owner-action list if applicable, roadmap placement, website/README content inventory, and an executable task breakdown. Do not stop merely because these reports are finished; continue eligible approved work under the standing mandate.

## 1. Vision and outcome

DevWeft should help people turn real problems into reliable software, without requiring paid AI subscriptions or prior mastery of a particular coding tool. A learner should be able to investigate a real problem, decide what to build, research and design it, define specifications, instruct AI agents, test, deploy and maintain a useful solution. A professional should be able to use the same tools with substantially less instructional friction and full control within existing safety policies.

This is **learning by solving real problems**, not an LMS, a collection of tutorial videos, a chatbot that writes an application without teaching, or an online IDE that replaces the DevWeft core. Learning is embedded in the actual engineering workflow. Learners own their work, can inspect the files and can continue outside DevWeft.

### 1.1 Audiences and experience presets

| Audience / preset | Need | Expected experience |
|---|---|---|
| Learn | Students, non-CSE learners, beginners, career switchers, professionals learning new technologies | Story-led missions, progressive guidance, practical checkpoints, visual explanations and reflection |
| Build | Independent creators, entrepreneurs, intermediate developers | Bring an idea, assisted discovery, architecture/design, implementation and delivery with optional mentoring |
| Engineer | Experienced developers and teams | Existing professional workflow, direct control, specifications, delegation, quality gates and optional learning on demand |

These are suggested UX presets, not separate products, permission roles or capability tiers. Users may switch within the same project without data loss or artificial restrictions. Proposed assistance levels: guided, collaborative, professional, autonomous (the latter only within already authorised execution scope). Product-level “autonomous” must never mean unapproved external actions, unlimited spend or bypassed reviews. Do not confuse these product presets with the internal DevWeft development architect roster.

### 1.2 Product success

- A beginner completes a practical mission and explains the problem, data model, permissions, test results and deployment decisions in their own words.
- The solution works in a reproducible environment, not just as generated code or a preview.
- The learner can recover from a realistic failure, make a small change and retain a portable project and evidence portfolio.
- A professional can use research, design, testing and free-resource integrations without mandatory educational steps.
- The free-only path incurs no new paid service usage within verified constraints, and remains safe if quotas expire or plans change.
- The public website and README communicate the expanded vision accurately, distinguishing available capabilities from proposed ones.

## 2. Scope, boundaries and traceability

**In scope:** mission library, interactive scenarios, bring-your-own-problem, research/evidence workspace, AI mentorship, specification guidance, optional design integrations (OpenDesign first), Git/project onboarding, free resources beyond LLMs, build/test/deploy/operate workflow, practical assessments, portable portfolio, local Web UI/TUI access, website and README updates, extensibility for specialist domains.

**Out of initial scope:** replacing existing agents/routing; building a full design editor or hosting provider; compulsory accounts, cloud learning servers or telemetry; automatic import of real private messaging data; commercial apartment ERP, payment gateway, public app-store distribution, shared university LMS, certificate marketplace; integration of every candidate tool; automatic installation, external publication or real-data production deployments. These are not prohibitions on later properly approved work.

### 2.1 Baseline traceability

The following are repository references observed on `docs/foundation` during preparation. Re-check at execution time. The local runtime uses a single writer, loopback HTTP/JSON + SSE, MCP, SQLite and isolated workers; Web UI is React/Vite and TUI uses Ink. The marketing website is a separate static package. Existing PRD items already support the expansion.

| Concern | Existing PRD | Relevant existing decisions / contracts |
|---|---|---|
| Learning and accessibility | DW-021, DW-026 | Product vision, M6 roadmap, ADR-019/020 UI, ADR-023 platform |
| Design and specialist tools | DW-025, DW-012 | ADR-024 skills, ADR-034 plugins, ADR-038 integration-first |
| Provider discovery, free-only | DW-005/006/011/016/018/023 | ADR-021 catalogue/account policy; ADR-038; existing owner configuration |
| Project research and knowledge | DW-013/015/025 | ADR-025 knowledge; ADR-026 evidence/browser |
| Git and specification | DW-014/022/026 | ADR-022 isolation, ADR-028 branch/release policy, ADR-036 OpenSpec |
| Execution and recovery | DW-004/007/008/009/010/024 | ADR-016/017/018, EXECUTION.md; current continuity programme |
| Tests and delivery | DW-017/022/023 | ADR-026 evidence, ADR-028 approval, ADR-031 config |
| Local-first/security | DW-001/002/019/023 | ADR-018/022/027/031/033/035 |
| Website and README | DW-001/003/021/025/026 | MASTER MM-12–16, brand contract, ADR-029 as amended, ADR-035 |

Do not assume these ADRs approve new dependencies or every design proposed below. Check current amended decisions and exact clauses; propose an ADR where contracts need to change. Existing release gates and owner-action obligations remain authoritative.

## 3. Learning product requirements

Requirement identifiers `LX-*` below are provisional local trace IDs for this brief. Carry them into the eventual native specs with current PRD/ADR citations. “Shall” denotes desired product behaviour, not present implementation. P0/P1/P2 indicate suggested delivery priority (not current release numbers).

| ID | Priority | Requirement |
|---|---|---|
| LX-01 | P0 | Provide optional Learn/Build/Engineer entry paths with a shared project identity and no loss of existing features. Resume progress after restart; existing projects retain their behaviour. (DW-003/021/026) |
| LX-02 | P0 | Provide a versioned mission library with story, role, problem, prerequisites, estimated effort, objectives, deliverables, constraints, rubrics and completion criteria. (DW-021/026) |
| LX-03 | P0 | Present interactive story events and questions, collect learner answers and evidence, support hints, revision and branching based on learner choices. Never require one arbitrary technology stack to pass a mission. (DW-026) |
| LX-04 | P0 | Support research in DevWeft or import from external sources: Markdown/text, PDF/document, CSV/spreadsheet, images, URLs and interview notes, subject to supported parsers and approval. Label source, date, confidence, assumptions and verification state. (DW-013/025/026) |
| LX-05 | P0 | Guide problem definition, stakeholder analysis, alternatives, success metrics, MVP scope and prioritisation before implementation; allow experienced users to skip lessons while retaining approved engineering gates. (DW-015/022/026) |
| LX-06 | P0 | Introduce specifications through the learner's own feature, explain OpenSpec, show actual generated artifacts and validation output, link acceptance scenarios to real test evidence. (DW-022/026, ADR-036) |
| LX-07 | P0 | Teach local Git, diffs, commits, branches, conflict handling and rollback; GitHub is optional and requires scoped user authorisation. Keep a local-only completion route. (DW-014/026) |
| LX-08 | P0 | Provide guided AI mentorship with adaptive hints, explanations, trade-offs, questions, review and context-aware recommendations, governed by normal cost/privacy policies. (DW-021/023/026) |
| LX-09 | P0 | Delegate approved implementation to the existing agent/task engine. Show truthful task state, chosen model if known, changes and evidence; use checkpoints and existing fallback/recovery. (DW-008/009/010/024/026) |
| LX-10 | P0 | Teach testing using unit, integration and browser E2E checks, manual exploration and acceptance tests; show actual outputs and explain failures. (DW-017/022/026) |
| LX-11 | P0 | Support a complete local run/test/backup/restore path with a documented optional zero-cost hosted pilot; deploy only with explicit approval. (DW-016/022/023/026) |
| LX-12 | P1 | Enable Bring Your Own Problem: adaptive plan from user's description, context, skill level, goals, hardware, available providers and budget; no mandatory predefined story. (DW-015/016/026) |
| LX-13 | P1 | Introduce realistic fault simulations in isolated fixtures/labs with clear objectives, reset, recovery, evidence and reflection. (DW-010/017/022/026) |
| LX-14 | P1 | Assess competencies using artifacts, demonstrable changes, explain-back and observed tests; export a portable, privacy-reviewed portfolio. Separate learner work from AI-generated contribution. (DW-022/026) |
| LX-15 | P1 | Allow professional access to research, design, infrastructure and testing capabilities independently of missions. (DW-025/026) |
| LX-16 | P2 | Support reviewed third-party mission packs, authoring tools, localisation, team projects and instructor rubrics without mandatory central account infrastructure. (DW-012/021/025/026) |
| LX-17 | P0 | Provide accessible, low-bandwidth onboarding, local resume, no-inference activities and clear unsupported-platform states. English initial; prepare localisation architecture, including Bangla, without claiming translation coverage. (DW-002/003/021/023) |
| LX-18 | P1 | Extend learning through operational maintenance, change requests, incident response, monitoring, security review and subsequent releases. (DW-010/022/026) |

### 3.1 Learning workflow and state

Suggested lifecycle (separate from existing task states):

```mermaid
flowchart LR
    A[Choose mission or own problem] --> B[Discover and research]
    B --> C[Define outcomes and MVP]
    C --> D[Specify and design]
    D --> E[Select tools and build]
    E --> F[Test and explain]
    F --> G[Run locally or deploy with approval]
    G --> H[Operate and improve]
    H --> I[Portfolio and next mission]
    F -->|Evidence missing or test failed| D
    H -->|Change request| C
```

Represent mission/chapter state with stable IDs, version, project link, progress, learner decisions, evidence refs and explicit states such as `not-started`, `in-progress`, `needs-revision`, `blocked`, `verified`, `completed`. Architect shall refine the state model, use controller-owned writes, and map task execution through existing APIs. Mission completion must not imply product release or all tasks verified. Reopening an upstream decision should identify affected downstream evidence instead of silently discarding work or invalidating unrelated tasks.

Provide deterministic resume after crash, quota pause, or learner exit. If model services are unavailable, preserve the project and offer pre-authored lessons, research notes, manual exercises and local verification without calling unapproved models. Progress should be evidence-based, not determined by time spent or AI messages sent.

### 3.2 Mentor behaviour contract

- Ask useful discovery questions before making solution assumptions; explain uncertainty, sources and alternatives in language appropriate to learner skill.
- Default to graduated hints: question → concept → targeted hint → partial example → implementation walkthrough. Permit direct help on request; do not trap learners in a forced Socratic loop.
- Provide a clear “why” for important choices, expose real files/diffs and encourage the learner to inspect and run tests. Do not invent execution results or cite unread evidence.
- Distinguish AI-generated suggestions, verified facts, learner input and actual system/tool results. Assess using rubric and deterministic checks when possible, not mentor self-evaluation alone.
- Keep mentorship distinct from execution/review authority. Mentor outputs are untrusted proposals; permission and cost checks belong to the controller. No prompt or mission content may override system policy.
- Use task-appropriate eligible models; favour pre-authored material, caching, deterministic checks and bounded context. Track actual usage where known, do not guarantee uninterrupted free inference.
- Explain concepts just in time: HTTP, database, authentication, roles, Git, specs, accessibility, testing, deployment, networking, backups and security as they become relevant. Teach reading/debugging code and small manual modifications, not prompting alone.

### 3.3 Bring Your Own Problem

Allow the user to enter a natural-language problem, attach research, state constraints or answer optional clarifying questions. Generate a versioned proposed plan with stakeholder hypotheses, research gaps, learning goals, alternative solutions, MVP, risk profile, resource plan, specification tasks, tests and milestones. User can revise the plan and approve next actions. Do not infer consent to access external data, create accounts or deploy. Support returning users importing an existing project instead of making a new one. Use the same mission format and evidence model rather than a second workflow engine.

## 4. Flagship mission — A Better Place to Live

**Mission ID:** `apartment-maintenance-001` (proposed). **Level:** beginner, adjustable. **Target:** a complete, useful multi-user maintenance workflow. **Budget:** no additional service subscriptions within reviewed limits; hardware, electricity, network and labour are not literally free. **Estimated effort:** 15–25 hours is an initial planning hypothesis, to be calibrated through pilots, not a promise. Initial delivery may use an installable PWA before a native app, as a reasoned trade-off rather than a fixed learning requirement.

### 4.1 Story

A newly admitted university student lives in a multi-storey apartment building. Residents report problems in a busy WhatsApp group. The building manager replies and contacts technicians, but sometimes loses complaints, forgets follow-ups, discovers a technician did not arrive, cannot reconcile a payment or receives complaints about incomplete work. The committee wants accountability and a clear monthly expense record. The student wants to solve this without paying for an AI subscription or recurring infrastructure for a small pilot.

Use fictional names, simulated chat messages, dummy residents and synthetic expense records by default. Present the story as an interactive conversation, with stakeholder personas and evolving events, not a long chapter of prose. The learner identifies the problem, interviews or simulates interviews with stakeholders, explores whether process changes, a spreadsheet or software are appropriate, then decides on a solution. Do not presume that an app is always the answer.

Example events: 4B reports a water pump issue, manager promises a technician, 7A reports a lift fault, technician misses appointment, a resident reports unfinished work, committee requests a monthly cost report. Learner identifies gaps and proposes a workflow; mentor challenges missing ownership, prioritisation, follow-up and privacy.

### 4.2 Roles and MVP

| Role | Minimum expected capabilities |
|---|---|
| Resident | Authenticate; create complaint with title/description and optional safe attachment; see own complaints and status; confirm/reject completion or request reopening |
| Manager | View building's complaints, triage priority, assign technician, schedule visit and follow-up, update status, enter expenses and supporting references, handle missed visits |
| Committee | View authorised building-level summaries, expense records, overdue work and audit history; review closure or expense exceptions as defined by approved requirements |
| Technician | Optional direct account later; for first MVP the manager may record technician assignment, visit and work outcome without requiring technician onboarding |

Proposed lifecycle: `submitted → acknowledged → assigned → in-progress → resolved → closed`; support overdue/no-show, cancelled and reopened transitions as explicit rules. Separate status from follow-up deadlines; do not overload a single state. Define allowed transitions and role permissions; record who changed what and when. For a small pilot include complaint reference, category, priority, notes, assignment, expected date, visit outcome, cost, receipt reference, feedback, timestamps and audit history. Avoid unnecessary resident identity data. Store amounts using currency-aware integer minor units or another tested exact representation, not imprecise floating point calculations.

MVP excludes automatic WhatsApp scraping or ingestion, payment processing, accounting reconciliation with banks, emergency dispatch, multi-building commercial SaaS and app-store publication. Provide clear direction that urgent hazards should use the building's emergency procedure, not rely on an experimental app. For future messaging integration, require official permitted APIs, consent, terms review and cost checks.

### 4.3 Interactive chapters and evidence

| Chapter | Learner action | Evidence / gate |
|---|---|---|
| 1. Problem discovery | Inspect simulated messages, identify pains, stakeholders and possible non-software solutions | Problem statement and stakeholder map with learner rationale |
| 2. R&D | Interview/simulate interviews, research alternatives and import own findings | Sources, hypotheses, gaps, process map, research summary |
| 3. Product planning | Define success indicators, prioritise features, agree MVP and exclusions | Requirements, role matrix, acceptance criteria |
| 4. Specification | Learn OpenSpec using complaint submission and missed-visit features | Inspectable spec/proposal, validation output and trace to tests |
| 5. Design | Sketch, generate alternatives using optional OpenDesign, review accessibility and user flows | Wireframes, design choices, prototype review and export |
| 6. Architecture and resources | Compare local and hosted approaches, choose data model and services | ADR-style rationale, architecture/data-flow diagram, cost/terms plan |
| 7. Git and implementation | Initialise local Git, optionally connect GitHub, direct AI agents, inspect diffs, make a manual change | Source repository, safe commit history, real task evidence |
| 8. Test and secure | Verify roles, duplicate submissions, error handling, cost and status flows | Unit/integration/E2E reports, security and accessibility checks |
| 9. Run/deploy | Run locally, optionally publish a separately authorised pilot | Runbook, actual working environment, deployment evidence if applicable |
| 10. Operate | Restore backup, handle missed visit, introduce a new committee request | Restore evidence, simulated incident record, follow-up OpenSpec change, reflection |

Each chapter includes clear goal, small assignments, optional explanation, hint levels, real project artifacts, acceptance evidence and a recap. Actual deployment cannot be a mandatory requirement for a local-only learner. The local journey and hosted journey have distinct completion labels.

### 4.4 Reference technical path (candidate, not mandated)

- React + TypeScript + Vite PWA for mobile/desktop browsers. Teach installability, network errors and limits of offline data. Optional Android path with Expo or Flutter later.
- Local route: reviewed local backend/database with synthetic data, e.g. SQLite plus a suitable server or an isolated local service. Use the simplest approved toolchain that demonstrates server-side authorisation; do not use a public client-only datastore for confidential production information.
- Hosted route candidate: Cloudflare Pages static hosting plus Supabase Auth/PostgreSQL/Storage. Implement and test Row Level Security (RLS), role/building isolation, private storage and safe server-side operations. Never ship a service-role secret in client code. Confirm auth email delivery limits, file size, data locality, database limits, inactivity behaviour and restoration options before launch.
- Git locally; optional private GitHub repository by explicit user consent. Use secret scanning and `.gitignore`; never commit private conversations, resident details, backups, credentials or service keys.
- Optional encrypted Google Drive backup (or reviewed local/other destination) via approved scoped access. Use a consistent application/database export, checksums, encryption with a separately held recovery key, retention and a tested restore process. Drive is not the live transactional database. A copied file is not proof of restorable backup.
- Playwright, unit tests and API checks where applicable. Use deterministic fixtures, not real residents. A live deployment may use no runtime AI at all; development AI does not imply an ongoing inference bill.
- Provider subdomain and installable PWA are preferred for the no-subscription pilot. Native app store fees, SMS, paid email, custom domains, hosting egress and excess usage may incur costs. Explain them before choosing a path.

Architecture alternatives and trade-offs should be presented to learners, with actual service terms verified before provisioning. Do not imply any service remains free forever.

### 4.5 Reference acceptance tests for the mission

| ID | Given / when | Then |
|---|---|---|
| AM-01 | Authenticated resident submits valid complaint | Unique reference, submitted status, timestamp and manager visibility are recorded |
| AM-02 | Unauthorised/other resident accesses complaint or attachment | Access denied by backend and storage policy, not only hidden UI |
| AM-03 | Manager assigns repair with a due date; synthetic clock passes deadline without attendance | Overdue/no-show surfaced; follow-up can be recorded |
| AM-04 | Repair is incomplete and resident requests reopening | Valid state transition, reason and audit event are preserved |
| AM-05 | Manager records expense; committee views month summary | Authorised total and detail agree; unauthorised resident denied |
| AM-06 | Duplicate request or temporary network interruption occurs | No silent loss or duplicate expense/complaint; clear retry outcome |
| AM-07 | Backup created and restored into fresh isolated environment | Integrity, record count and key workflow checks pass without exposing secrets |
| AM-08 | Learner changes acceptance criterion via approved spec | Related test/evidence is updated and verified; unrelated history retained |
| AM-09 | Invalid file upload or invalid status transition attempted | Rejected safely, with understandable feedback and no data corruption |
| AM-10 | Deployment fails or optional service becomes unavailable | Local project and evidence remain intact; user sees blocker and safe alternatives |

## 5. Mission library and specialist learning paths

Start with one fully delivered vertical slice. Build further missions on reusable capability contracts and actual learner feedback. The following is a target catalogue, not a requirement to implement twenty applications in parallel.

| Mission | Real-world problem | Learning outcomes | Suggested level |
|---|---|---|---|
| A Better Place to Live | Apartment maintenance | Discovery, full-stack, PWA, data, roles, testing | Beginner |
| My Campus Companion | Classes and deadlines | Native mobile, state, local notifications | Beginner |
| The Local Shop | Inventory, sales, expenses | Desktop, local database, reporting | Beginner |
| A Business Goes Online | Local shop lacks online presence | Web, SEO basics, DNS, hosting, accessibility | Beginner |
| Campus Lost & Found | Lost belongings | Search, files, moderation and privacy | Beginner |
| Digital Restaurant | Manual orders | API, QR, real-time workflow | Intermediate |
| Smart Expense Manager | Unclear family expenses | Analytics, visualisation, data quality | Intermediate |
| The Connected Office | Unreliable small-office network | TCP/IP, DNS, DHCP, firewall, troubleshooting in lab | Intermediate |
| Never Lose Your Files | Accidental deletion | Encryption, backup, recovery, retention | Intermediate |
| Release Without Fear | Updates break functionality | CI/CD, test automation, regression, rollback | Intermediate |
| Secure My Application | Insecure app | OWASP, auth, secure storage, threat modelling in authorised labs | Intermediate |
| My Intelligent Assistant | Hard-to-find internal knowledge | RAG, citations, embeddings, privacy, MCP | Advanced |
| From Spreadsheet to Insights | Fragmented operational data | ETL, SQL, BI, reproducibility | Intermediate |
| My First Game | Educational game | Godot, assets, game loop, distribution | Intermediate |
| Build Your Own Cloud | Need reliable self-hosting | Linux, containers, proxy, TLS, monitoring | Advanced |
| The Growing Startup | Slow service | Performance, profiling, caching, load, cost | Advanced |
| Intelligent Automation | Repetitive office work | Workflows, API integration, approvals | Intermediate |
| Build Your Own MCP Server | AI needs a specific tool | MCP schemas, tool permissions, validation and Inspector | Advanced |
| Rescue a Legacy Application | Undocumented unreliable code | Code exploration, refactoring, testing, migration | Advanced |
| Launch Your Own Startup | Personal product idea | Discovery through operations, capstone portfolio | Capstone |

Teach networking/security only on owned, authorised or isolated training infrastructure; never run scans against third parties or use real sensitive records. Offer continuations for existing projects: convert the apartment PWA to mobile, add reporting, secure the API, automate tests, recover an incident, build a constrained MCP tool or improve performance. Preserve the original project and evidence.

## 6. Research, design and specialist integrations

### 6.1 Functional requirements

| ID | Priority | Requirement |
|---|---|---|
| DX-01 | P0 | Discover supported existing design tools and expose capabilities, version, OS, configuration and approval requirements. No mandatory download. (DW-005/012/025) |
| DX-02 | P0 | Evaluate OpenDesign as first optional AI design adapter; enable project-linked design generation/edit/preview/export or documented handoff when safely supported. (DW-025/026) |
| DX-03 | P0 | Support lightweight diagrams/wireframes through approved existing rendering or Excalidraw/Mermaid candidates. Maintain editable source and portable export. (DW-003/025) |
| DX-04 | P0 | Enforce equivalent model eligibility, privacy, execution, sandbox and permission policy for design and research tools; fail closed if adapter cannot establish safe eligibility. (DW-012/023/025) |
| DX-05 | P0 | Link research, visual assets, tokens, screen specs, prototypes and implementation tasks through versioned project artifacts. Record source/license/provenance. (DW-013/022/025/026) |
| DX-06 | P1 | Offer alternative tools and manual/import workflow; professional users can use these without entering Learn mode. (DW-025) |
| DX-07 | P1 | Review accessibility, responsive layout, design-to-code fidelity, safe previews, asset rights and implementation evidence. (DW-022/025/026) |

### 6.2 Integration candidate shortlist

| Candidate | Intended role | Priority / decision needed |
|---|---|---|
| [OpenDesign](https://github.com/nexu-io/open-design) | Agent-assisted design workspace, prototypes, assets and handoff through MCP/export | Primary evaluation. Verify pinned release, license per component, actual OpenCode/provider routing, network behavior, no hidden paid paths and install footprint. |
| [Excalidraw](https://github.com/excalidraw/excalidraw) | Collaborative-style sketches and process diagrams, portable editable files | P0 evaluation; existing renderer/import or isolated embed before new dependency. |
| [Mermaid](https://github.com/mermaid-js/mermaid) | Diagram-as-code in documentation and Git | P0; reuse current support if present, safe rendering configuration. |
| [OpenPencil](https://github.com/open-pencil/open-pencil) | Scriptable visual editor, design tree, CLI/MCP, design handoff | P1; evaluate formats, OS support, assets and license. |
| [Penpot](https://github.com/penpot/penpot) | Professional UI/UX, design systems, prototypes | P1; evaluate self-hosting overhead, supported MCP/export, licensing. |
| [Pencil Project](https://github.com/evolus/pencil) | Accessible wireframing and prototyping | P1 alternative; verify current upstream capabilities and releases. |
| [Doop](https://github.com/doop-design/doop) | Human/AI collaborative design canvas | P2; assess server, collaboration, auth and cost assumptions. |
| [Inkscape](https://inkscape.org/) / [Blender](https://www.blender.org/) | Vector assets and 3D/game/media work | Specialist future adapters; manual workflow first. |

OpenDesign and OpenPencil upstream documentation advertise agent/MCP capabilities. Treat those as upstream claims until a local pin and actual integration smoke test prove them. OpenDesign's installer may suggest editing global agent configuration; do not run it blindly. Prefer explicit user-approved project-scoped invocation or a safe external-tool handoff. If no safe API is available, expose export/import and document the limitation rather than circumventing policy. Do not embed the entire third-party UI or fork upstream by default.

### 6.3 Free LLM access and provider governance

Preserve OpenCode, OmniRoute and the owner's existing DSH route/plugin. Evaluate [FreeLLMAPI](https://github.com/tashfeenahmed/freellmapi) as an optional compatible endpoint **only after** source, terms, authentication, licensing, outbound network, usage rights and actual provider-by-provider eligibility checks. Upstream currently describes it as for personal experimentation; that makes blanket professional/commercial approval inappropriate. An OpenAI-compatible API does not prove each upstream endpoint is free, permitted or suitable for confidential data. No rate-limit evasion, account cycling contrary to terms, scraping restricted endpoints, reverse-engineered unauthorised access or promised aggregate token allowance. If a router cannot prove safe per-request eligibility and prevent paid fallback, reject it for free-only execution. No nested router loops. Do not modify existing owner-configured routes merely to test a candidate. Use fake adapters and isolated reviewed configs first.

### 6.4 Broader optional tool register

| Domain | Evaluation candidates |
|---|---|
| Local AI | Ollama, llama.cpp (hardware-aware, no mandatory model download) |
| Specifications / knowledge | Existing OpenSpec and Graphify; current knowledge port before new indexes |
| Web / backend | React/Vite, SvelteKit, Hono, FastAPI, Node.js |
| Mobile / desktop | Expo/React Native, Flutter, Tauri, Electron |
| Databases | SQLite, PostgreSQL, PocketBase, Supabase |
| Testing | Existing browser adapter, Playwright, Vitest, pytest, Bruno, Maestro, Appium |
| Accessibility/performance | axe-core, Lighthouse |
| Security | Gitleaks, Semgrep, Trivy, OWASP Juice Shop (local lab) |
| Infrastructure / network | Docker or Podman, Caddy, Nginx, Wireshark, Coolify or Dokploy |
| Monitoring / automation | Uptime Kuma, Grafana, Prometheus, Node-RED, Activepieces |
| Backup | Restic, Rclone, approved Google Drive export |
| Data / games | DuckDB, Jupyter, Metabase, Godot, Blender |
| MCP | Official SDKs, MCP Inspector, project-scoped safe test servers |

Reconcile duplicates with the existing technology register; these are candidates, not a shopping list or automatic installation mandate. Each assessment records pin, canonical URL, license and notices, data flow, install dependencies, runtime costs, maintenance, supported platforms, resource use, security boundary, adapter choice and evidence; then `candidate`, `approved`, `deferred` or `rejected` per actual register conventions. Prefer deterministic tools and on-demand capabilities.

## 7. Free Resource Catalogue and project cost governance

The existing model catalogue and free-only policy remain authoritative for inference. Extend the concept to project resources without duplicating provider routing. The new resource catalogue is a reviewed evidence and recommendation layer for hosting, databases, storage, design, deployment, testing, source control and optional external APIs. Do not conflate free software licensing with free runtime services.

### 7.1 Requirements

| ID | Priority | Requirement |
|---|---|---|
| FR-01 | P0 | Classify resource as local/open-source, free tier, trial/credits, subscription already owned, metered/paid, unknown or unavailable; do not mark trials or unknown prices permanently free. (DW-005/023, ADR-021) |
| FR-02 | P0 | Record canonical source, review date, plan/version, usage limits, regional eligibility, credit-card requirement, data handling, inactivity/expiry, acceptable-use/commercial restrictions and alternatives. (DW-012/023) |
| FR-03 | P0 | Display estimated incremental monthly and one-off costs, assumptions, confidence and quota status where evidenced; distinguish forecast from actual billing. (DW-023/024) |
| FR-04 | P0 | Prevent DevWeft-initiated external provisioning or usage if cost/terms are uncertain, approval missing, quota exhausted or paid fallback possible under free-only mode. (DW-023, ADR-021/031) |
| FR-05 | P0 | Present manual or local alternatives; when all eligible capacity is exhausted, checkpoint and pause only affected work; do not cycle accounts or violate service terms. (DW-006/010/011/023) |
| FR-06 | P1 | Support opt-in refresh, change warnings and reviewed replacement/migration plans; never silently migrate user data or switch service accounts. (DW-005/014/023) |

Proposed resource record: `resource_id`, `category`, `provider`, `plan`, `license_or_terms`, `cost_class`, `currency`, `known_limits`, `usage_status`, `requires_card`, `regions`, `commercial_use`, `data_policy`, `expires_at`, `last_verified_at`, `source_urls`, `trust_state`, `alternatives`, `approval_scope`. Store only non-secret metadata. Keep actual credentials in existing secret/account services. Unknown and stale evidence require conservative handling. Catalogue updates should follow existing opt-in/local-first rules; no mandatory cloud lookup or telemetry. DevWeft cannot guarantee costs for actions performed directly outside its control; disclose that boundary and explain how users can configure provider-side limits.

### 7.2 Example apartment pilot resource plan

| Need | Candidate path | Cost target and condition |
|---|---|---|
| Development and design | DevWeft, OpenCode, reviewed free inference, optional OpenDesign | $0 incremental if approved tools and eligible quota available |
| Source control | Local Git, optional GitHub Free | $0 within plan; private repository recommended for unpublished work |
| Frontend hosting | Cloudflare Pages Free / approved alternative | $0 within current plan limits; provider subdomain |
| Auth and data | Local server/database or Supabase Free | $0 within reviewed usage limits; verify auth, storage, backups and inactivity rules |
| Backup | Local encrypted export; optional Google Drive free storage | $0 within available quota; authorised access and restore test |
| Tests | Local Playwright/unit tests; optional reviewed free CI | $0 incremental; CI minutes, hardware and network are finite |
| Mobile access | Installable PWA | No app-store registration required for web distribution |
| Operations | Local logs and health checks; optional free monitoring | $0 target with verified limits; no SLA implied |

Use actual account and plan constraints when available. This is an illustrative path, not a validated deployment or universal guarantee. Do not add paid AI inference to the running resident application unless separately scoped and approved. Do not create cloud resources or publish a pilot as a side effect of completing the mission.

## 8. Proposed architecture and implementation contracts

Keep DevWeft's existing controller as the single writer and execution authority. Existing CLI/TUI/Web API admission, SSE, project state, SQLite Store, EvidenceStore, KnowledgeIndex, skill registry, accounts/secrets, Catalogue/eligible(), sandbox, browser and checkout contracts should be reused. New names are conceptual responsibilities, not a requirement for separate services or packages. Start as a cohesive bounded module with clear ports rather than premature microservices.

```mermaid
flowchart TB
  UX[Control Center / Mission Control / CLI] --> API[Existing loopback API and admission]
  API --> CTRL[Existing single-writer controller]
  CTRL --> LEARN[Mission, mentorship and assessment module]
  CTRL --> PROJ[Project research, artifact and resource records]
  CTRL --> TASK[Existing task execution, review and recovery]
  LEARN --> TASK
  CTRL --> STORE[(Existing Store and EvidenceStore)]
  PROJ --> STORE
  TASK --> SAFE[Existing sandbox, Git, permissions and eligible providers]
  SAFE --> TOOL[Optional reviewed design, test and deployment adapters]
  MARKETING[Separate static marketing website] -. truthful examples and documentation .-> UX
```

### 8.1 Suggested responsibilities and contracts

- **Mission registry / loader:** local bundled declarative mission definitions, schema and version validation; version pin per enrolment, migration only with explicit compatibility rules; future community packs reviewed and installed by permission.
- **Mission state:** controller-owned project enrolment, chapter state, decisions, linked task/requirement IDs, completion evidence and version; transaction-safe updates and durable restart recovery. Avoid duplicating task status or direct DB writes by UI.
- **Mentor adapter:** bounded project context, learner goals, rubric and selected sources; returns suggestions/explanations, never privileged execution. Use existing routing and cost eligibility, with fake/no-inference implementations for tests.
- **Research and artifact layer:** reuse KnowledgeIndex/EvidenceStore; versioned references, hashes, source license/provenance, learner verification state and export manifests. Parse supported formats safely, reject oversized or unsafe content, escape/sanitise rendered data. Uploaded documents and web pages are untrusted and may contain prompt injection. No remote indexing by default.
- **Design adapter:** discover, describe capabilities, validate, prepare scope, execute through existing permitted path or handoff, import/export, record evidence and cleanup. MCP access is explicit and least-privileged. Isolate generated HTML/JS in sandboxed previews, enforce CSP and prevent filesystem/credential access.
- **Resource plan:** reviewed catalogue entries, cost classification and selected resources; preflight external actions and persist redacted evidence; runtime policy enforcement only where DevWeft can control execution.
- **Assessment / portfolio:** rubric evaluation based on real artifacts, observed tests and learner explanations, with clear evidence gaps and contribution attribution. Export local Markdown/JSON and selected safe artifacts; no automatic upload or public sharing.
- **Test / deployment adapters:** leverage existing execution and browser interfaces; preview, preflight, plan, approve, execute, verify, rollback. Explicit environment and target. No production mutation by default.

Suggested persisted concepts: `mission_definition`, `mission_enrolment`, `chapter_progress`, `learner_decision`, `research_source`, `artifact_ref`, `assessment_record`, `resource_record`, `project_resource_plan`, `simulation_run`, `portfolio_export`. These are logical entities only; architect should inspect existing schema, avoid duplicate tables, choose migration strategy, project scoping, retention, deletion semantics and transaction boundaries. Add API endpoints/events only after checking existing API conventions, authorisation and version compatibility. No untrusted mission/mentor code may invoke controller internals directly.

### 8.2 Mission-as-code format

Example structure; validate and adapt to repo conventions. Ship a single first-party versioned pack first, not a public registry backend.

```text
missions/
  apartment-maintenance/
    mission.yaml
    README.md
    story/
      introduction.md
      resident-messages.json
      stakeholders.json
    chapters/
      01-discovery.md
      02-research.md
      03-requirements.md
      04-specification.md
      05-design.md
      06-architecture.md
      07-implementation.md
      08-testing.md
      09-deployment.md
      10-operations.md
    rubrics/
    fixtures/
    simulations/
    templates/
    resources/
    acceptance/
```

Illustrative manifest (not validated schema):

```yaml
schema_version: 1
id: apartment-maintenance-001
version: 1.0.0
locale: en
level: beginner
name: A Better Place to Live
license: Apache-2.0 # confirm content license and separate asset rights
objectives:
  - problem-discovery
  - specification-driven-development
  - application-testing
completion_paths: [local, hosted-optional]
constraints:
  synthetic_data_default: true
  incremental_budget: 0
  currency: USD
  external_actions_require_approval: true
chapters:
  - id: discovery
    content: chapters/01-discovery.md
    evidence: [problem-statement, stakeholder-map]
    prerequisites: []
  - id: research
    content: chapters/02-research.md
    evidence: [research-log, process-map]
    prerequisites: [discovery]
```

Mission manifests must never be trusted to grant permissions or waive existing policy. Validate file paths against traversal and symlink escapes, file sizes and supported schema versions. Content assets have separate license/provenance. Executable labs require explicit approval, sandboxing and isolation; no auto-execution on import. Untrusted scripts, prompt injection, unknown dependencies and external destinations must fail closed. Keep installed pack content separate from learner-specific data.

### 8.3 Simulation and assessment

Realistic events: duplicate complaint, no-show technician, accidental deletion, role bypass attempt, provider quota exhaustion, host outage, storage near limit, new committee request, failed deployment, new team member. Run via deterministic fixtures, fake adapters, isolated repositories or disposable databases. Each event has preconditions, expected observed results, safe reset and explanation. Never deliberately break a real deployed project.

Use rubric levels such as `not-evidenced`, `developing`, `demonstrated`, `independently-demonstrated`, with documented criteria and linked evidence. Avoid uncalibrated numeric competency scores or claims of accredited certification. A portfolio may contain research report, specs, diagrams, prototypes, test report, selected Git refs, deployment evidence, operations runbook, reflection and AI contribution summary. Review/redact before export. Learners may decline public sharing or GitHub. Instructor or mentor sign-off is optional and distinguishable from deterministic checks.

### 8.4 Security, accessibility, device and operational constraints

- Local-first, no telemetry, no mandatory accounts. Keep the existing loopback admission and CSP. Marketing website cannot reach a local DevWeft instance or credentials by default.
- Honour project boundaries, least privilege and OS-specific sandbox capabilities. Windows L0 is reduced isolation, macOS CI evidence is not real-hardware evidence, Linux hardware support must be verified for new tools individually. Do not run risky labs where isolation is inadequate; show a supported alternative.
- Provider requests must not carry secrets, personal records or private source to unapproved endpoints. Use synthetic data and explicit user consent. New design agents may have their own inference path; verify it and block bypasses.
- Accessibility target WCAG 2.2 AA for new web surfaces; keyboard navigation, focus, landmarks, labels, non-colour status, readable diagrams and reduced motion. TUI supports current widths, terminal accessibility, plain output and no-colour mode. Preserve existing UI behaviour.
- No mandatory local LLM, containers, emulators or large downloads; use device-aware discovery, lightweight assets and on-demand install approval. Record disk/RAM requirements and alternatives. Cache non-sensitive pre-authored learning content for offline use.
- Provide backup/restore, deletion/export, bounded logs, predictable migration/rollback and error recovery. Use deterministic operations rather than periodic AI calls for health/status. No new analytics, tracking pixels or usage reporting by default. Pilot metrics are local or voluntarily shared with consent.

## 9. Product UX — Control Center and Mission Control

Use existing brand system, typography, layout, tokens, navigation and design assets. Do not invent a second visual identity. Academy/Labs/Missions are naming proposals; owner has requested the capability, not fixed the final names. Recommended working label: **Learn**, with **Missions** for learning projects.

### 9.1 Control Center (local web UI)

- First-run onboarding: choose goal (Learn, Build, Engineer), existing project or new problem, hardware/resources and assistance preference. Existing users can dismiss or change this without disturbing active jobs.
- Learn hub: featured mission, library with level/time/skills/requirements/cost assumptions, resume, bring-your-own-problem and local progress. Clearly distinguish installed/available/planned missions.
- Mission view: story, stage map, current task, hints, mentor discussion, research and artifact panel, acceptance checklist, real task/test status, review and next step. Use progressive disclosure rather than crowding the screen. Chapters should be actionable, not long reading pages.
- Research workspace: stakeholder notes, evidence imports, sources, assumptions, diagram/edit/export and approval prompts. Design workspace: approved tool discovery, sketch/preview/export and linked specs. Existing professional projects can access these independently.
- Resource planner: show reviewed alternatives, account/card constraints, quota/terms status, cost estimate, approval and unavailable state. Explain how to continue locally or offline.
- Verification workspace: show actual tests, trace, logs, screenshots, failures, fixes, retests; distinguish simulated fixture from real agent/tool output. Portfolio page: evidence-based competency, export/redaction and optional follow-on mission.
- Use responsive layouts, safe previews, loading/empty/error/offline states, clear keyboard interactions and accessible text equivalents for diagrams. No fake chat, fake charts or decorative provider health data in the real product. Reuse existing routes/components when possible; avoid regression of Overview/Tasks/Approvals/Agents/Settings.

### 9.2 Mission Control (TUI) and CLI

Provide functional access to mission discovery, start/resume, current chapter, decisions, artifacts, checklist, linked tasks, tests, resource warnings and export. Illustrative CLI surfaces (not existing commands, final names require contract review): `devweft learn list`, `devweft learn start <mission>`, `devweft learn status`, `devweft learn resume`, `devweft learn export`. Existing task and Git commands remain authoritative. Do not force advanced visual editing into TUI; open an explicitly requested local design tool/browser via existing safe mechanism or provide a path/export. Offer stable machine-readable output where repository conventions allow. Maintain wide/standard/narrow and non-TTY behaviour.

## 10. Public marketing website requirements

This is a required product deliverable, not an optional documentation afterthought. Extend the current `packages/website` static marketing application without replacing its established design system or route architecture. The observed build has hash routes and owner-operated publication; reconcile latest routes before adding new ones. Keep `packages/web` (actual Control Center) distinct from the marketing website. Website demonstrations must not pretend to be running product features.

### 10.1 Information architecture and copy direction

| ID | Priority | Deliverable |
|---|---|---|
| WEB-01 | P0 | Refresh home page narrative to include learning by solving, design, build and professional engineering while retaining the DevWeft brand and existing orchestration story. (DW-021/025/026, MM-12/16) |
| WEB-02 | P0 | Add a dedicated Learn/Missions explainer (candidate route `#/learn`); story-first flagship mission, guided workflow, outcomes, audience and status. Link from home, audiences and get-started. |
| WEB-03 | P0 | Add an interactive browser-only apartment mission demo: simulated chat → identify problems → choose MVP scope → inspect sample OpenSpec → compare architecture → preview test/deployment/evidence. Label it “Illustrative learning demo” until actual product exists. No live model calls, account sign-in, telemetry or fake data claims. |
| WEB-04 | P0 | Add or extend design/integration and providers pages to explain optional OpenDesign and alternatives, free model/resource policy, reviewed availability and constraints. Do not promote unapproved candidates as integrated. |
| WEB-05 | P0 | Update audiences, how-it-works, architecture, platforms, open-source and get-started content and links as necessary; communicate beginner, creator and professional paths. |
| WEB-06 | P1 | Add a mission catalogue preview with clear available vs planned labels, category filters and outcome cards. Provide accessible static fallback, links to real docs or appropriate roadmap. |
| WEB-07 | P0 | Preserve brand token parity, static hosting, existing hash navigation/deep links, accessibility, reduced motion, no analytics, performance and owner publication gate. |
| WEB-08 | P0 | Use verified product captures for available functions; proposed learning visuals must say concept or simulation. Update real screenshots when implemented and verified. |

Suggested homepage messaging (copy proposal, final approval subject to actual state):

- Brand: **DevWeft — Many agents. One mission.**
- Hero: **From a real-world problem to working software.**
- Supporting text: “Learn, design, build and deliver with coordinated AI agents, open-source tools and professional engineering workflows. Start with the resources you already have.”
- Primary CTA: Get started (existing verified setup). Secondary CTA: Explore learning missions (demo or actual documented capability, labelled correctly).
- Three paths: Learn by solving. Build with fewer barriers. Engineer with confidence.
- Cost claim: “Free-first, local-first. No unexpected paid AI usage within supported policy boundaries.” Do not say “unlimited AI”, “free forever”, “one click to production” or “works on every OS” unless independently proven and properly qualified.

### 10.2 Interactive website experience

The premium feel should come from useful interactions and authentic visuals, not excessive motion. Maintain current `TerminalStage`, `UiFragment`, architecture explainers and real product capture conventions if still present. Suggested components:

1. A three-path selector showing tailored goals and relevant product surfaces without duplicating whole pages.
2. A lightweight, self-contained simulated resident-message exercise; visitor selects the problems, gets deterministic feedback and advances through a sample mission. No network dependency, no persistent personal input, no misleading AI response.
3. An accessible workflow explorer connecting discovery, research, OpenSpec, design, agents, tests, deployment and operations. Include real artifact snippets and a textual alternative.
4. A resource plan explainer with transparent free-tier assumptions, reviewed date and optional/local alternatives; no live price guarantee.
5. Mission previews with learning outcomes, effort range marked illustrative and available/planned state. Use actual product screenshots only when current, captured from a scratch home with synthetic data.
6. A professional workflow section demonstrating how the same core supports teams, with review gates and safe execution. Keep the professional path equally visible.

Follow root `brand.tokens.json` and locked `packages/website/docs/DESIGN.md`; current brand uses Midnight/Electric/Cyan/Teal/Violet/Frost rather than the retired pine/ochre scheme. Use Violet only in its reserved role and not normal text where contrast fails. Respect existing layout/animation patterns, responsive behaviour, reduced-motion setting, keyboard and touch support, and asset licenses. Use lightweight SVG/CSS or existing components before adding animation dependencies. No external analytics, fonts or trackers introduced without review. Do not add fake customer testimonials, fabricated adoption metrics, account sign-up or waitlist backend by default.

### 10.3 Website acceptance

- Every existing and new hash route navigates, deep-links and refreshes successfully in the production preview; correct links under configured deployment base.
- Apartment demo is keyboard/touch operable, has meaningful deterministic feedback, can reset/replay and works without third-party calls; reduced-motion mode is fully usable.
- At desktop and mobile widths, no clipping, keyboard trap, unreachable CTA or horizontal scroll from diagrams; test labels, focus, contrast and accessible alternatives. Capture local evidence at representative viewport sizes.
- Current/planned status and limitations match README and release evidence, including OS and free-resource restrictions. Every claim has a traceable source. No API keys, real resident data, local private paths or sensitive logs in bundles/assets.
- Run current `npm run website:test`, `npm run website:build`, local preview and relevant browser/interaction checks; verify actual script names before executing. Preserve static deployment and update `packages/website/docs/DEPLOY.md` for added routes if needed. Public publication, DNS and branch settings remain owner actions.

## 11. GitHub README redesign — `docs/foundation`

The root `README.md` is the first experience for people discovering the branch. Redesign it to be visually attractive, interactive within GitHub's supported Markdown capabilities, practical and honest. This is a required deliverable; do not remove existing verified installation, runbook, safety or architecture references simply to make the page shorter.

### 11.1 Content and visual structure

Recommended order (adapt to actual content and evidence):

1. Branded header using repository-owned logo and banner, tagline, concise value proposition, Apache-2.0 license and evidence-based release/platform status. Use relative asset paths that resolve on `docs/foundation`.
2. In-page navigation to What it does today, Learn, Build, Engineer, Design/Integrations, Quick start, Architecture, Safety, Roadmap, Contributing. Links to actual documentation, repository issues and marketing website only if an appropriate public URL exists; otherwise link website preview instructions and source directory.
3. Three audience/experience summaries with a clear distinction between currently supported functionality and proposed roadmap. Include product screenshots of real Control Center and Mission Control with informative alt text.
4. A real-world mission story teaser with small workflow diagram and link to detailed mission docs; if not implemented, label it “Planned learning experience” and link the proposal/roadmap rather than an unavailable CLI command.
5. Feature and integration matrix: supported/optional/experimental/planned, platform restrictions, evidence links. Include OpenCode and existing supported routing; OpenDesign, FreeLLMAPI and alternatives only with actual qualification.
6. Fast start: prerequisites, exact tested commands, local sandbox/fake-runner path, first 10 minutes runbook, troubleshooting, real free-provider setup after eligibility review. Preserve existing release/owner-acceptance limitations. Avoid instruction that accidentally modifies the user's real project or installs unreviewed tools.
7. Architecture diagram (Mermaid), safety and privacy, no-spend policy, known limits, release/roadmap, contribution guidance, docs map, license and third-party notices.

### 11.2 GitHub-compatible interactivity

- Use table of contents with anchor links, Mermaid diagrams, `<details><summary>…</summary>` collapsible sections, linked screenshots/GIFs, accessible static SVG/PNG assets and optionally native Markdown task lists for roadmap entries that are actually tracked.
- Use small, repository-hosted visual sequences for a tour of mission steps, agent workflow, setup and testing. If a GIF is used, provide a static alternative and avoid excessive file sizes/motion. Do not use external image trackers or badges that transmit reader data without review; no generated fake metrics, fake build/release badges or unverified download links.
- GitHub sanitises HTML and does not provide arbitrary executable JavaScript or a React runtime in README. Do not promise live filtering, embedded forms, custom JS, iframes, automatic demos or clickable complex SVG interaction. Put genuine interactive demos in the static marketing website and link them once accessible. For Mermaid, provide meaningful text fallback for clients not rendering diagrams.
- Use existing GitHub Actions badge only if verified and useful; current release status must come from actual repository evidence, not a decorative badge. Use branch-relative links for docs and image references; avoid hardcoded `main` links when this branch is the source of truth. The README on protected `main` is not modified by this request without owner approval.

### 11.3 Sample README opening (copy direction only)

```markdown
# DevWeft

**Many agents. One mission.**

A local-first, open-source development platform for coordinating AI agents
and building reliable software with professional specifications, review and testing.

Our direction: help learners, creators and engineers turn real problems into
working products through guided discovery, design, development and delivery.

[Quick start](#quick-start) · [Learning vision](#learning-vision) ·
[Architecture](#architecture) · [Roadmap](ROADMAP.md)

> Status: [replace with verified release and platform evidence].
> Learning missions and optional design integrations: [replace with actual status].

## What it does today
<!-- Verified capabilities only, with real screenshots and evidence links. -->

## Learning vision
<!-- Explain the apartment mission as planned or verified, as appropriate. -->

<details>
<summary>Explore the apartment maintenance learning journey</summary>

Discovery → research → OpenSpec → design → implementation → tests → operations.
See the detailed mission specification and actual implementation status.

</details>
```

Do not publish literal placeholders. Keep the tagline unless the owner approves a change. Use current brand assets and verified captures rather than generating new unrelated branding. The README should be readable even without images. Any badges and links must resolve and be relevant to the branch.

### 11.4 README acceptance

- Review rendered GitHub Markdown on the target branch or a supported preview, not merely raw text. Validate relative images, anchors, Mermaid syntax, disclosure sections, code fences and all internal links; document any preview limitation.
- Existing accurate quick-start instructions, safety constraints, known limits, source status, runbooks, license and docs references remain intact or have equally discoverable replacements.
- A newcomer can identify what DevWeft does, which features are available, what is planned, how to start with free resources, and where to find the learning journey without being misled.
- Website copy and README status agree with current release evidence and platform matrix. No secrets, user-specific screenshots or private data.
- Commit through approved branch workflow; no force push, protected-branch merge or external publication action.

## 12. Delivery plan and proposed OpenSpec decomposition

Phases below are suggested workstreams, not release numbers or orders overriding the master programme. Reconcile priorities, active issues, real dependencies and current owner-action gates. Website/README truthful vision work can progress independently of optional tool approvals; runtime integration cannot be claimed or performed prematurely.

| Workstream | Proposed OpenSpec change (reuse existing if overlapping) | Scope / gate |
|---|---|---|
| A. Baseline and governance | `learning-design-product-expansion` | Gap audit, requirements, ADR decisions, programme/roadmap and trust boundaries; no new runtime dependency |
| B. Design and research | `project-research-artifacts`, `optional-design-integration` | Research evidence/import, manual design flow and adapter contract; OpenDesign proof only after approvals; fallback works |
| C. Mission core | `interactive-mission-workflow`, `guided-ai-mentor` | Manifest, local state, chapter progression, mentor contract, offline fixture and safe task linkage |
| D. Free resources | `free-resource-catalogue` | Reviewed cost/terms evidence, conservative preflight, local alternative, quota simulation |
| E. Flagship vertical slice | `apartment-maintenance-mission` | Full synthetic local mission, real specs, implementation, tests, restore and reflection; optional hosted path documented |
| F. Delivery and evidence | `learning-test-deploy-evidence`, `learning-assessment-portfolio` | Reuse test/deploy workflows, explicit approval, local portfolio, real evidence and accessible UX |
| G. Public experience | `website-learning-and-design-experience`, `readme-product-journey` | Website demo and truthful copy, GitHub-compatible README, real screenshots, build/test/links and owner preview |
| H. Expansion | `bring-your-own-problem`, `mission-simulations`, `specialist-mission-packs` | Personalised projects, fault scenarios, mobile/desktop/network/security/data/MCP paths; pilot-informed sequencing |
| I. Ecosystem | TBD after pilot | Community packs, localisation, instructor/team features and contributor governance |

Recommended sequence: baseline review and truthful public narrative can start while existing release gates continue; establish shared artifact and mission contracts; deliver one vertical slice with deterministic and real approved free-agent evidence; validate user experience; expand based on learning and engineering outcomes. Prefer one coherent mission to twenty shallow templates. Keep optional integrations feature-gated, with working local/manual alternatives.

### 12.1 Architect task contract

For every delegated IMPL/REVIEW pair, use the repo's current template: ID, phase, objective/out of scope, OpenSpec and PRD/ADR/issue refs, dependencies, exact allowed files, relevant skills (source-qualified, or `none` with reason), Graphify starting query, isolated baseline, security/cost limits, tests, measurable acceptance, artifact/evidence paths and report format. Follow `WORKER-PROCEDURE.md`. The lead architect independently reviews actual diffs and checks; workers do not modify shared contracts or push contrary to policy. No duplicate active work; reconcile queue and lease first.

For each actual OpenSpec change, include deterministic scenarios that do not require paid inference or live third-party credentials. Required native validation and archive flow per AGENTS.md. Use current package scripts, not assumptions. Record test commands, results, commit SHA, operating system, capability state, fixture/real distinction and unresolved owner actions. Update handover after integration and leave a clear next eligible task.

## 13. Cross-cutting acceptance scenarios

These are testable specification seeds. Claude should translate them into the relevant OpenSpec delta scenarios and assign exact test locations after inspecting the codebase. Each must run with fake adapters or local fixtures; real integration evidence is an additional requirement when claiming a tool works in production.

| ID | Given / when | Expected result |
|---|---|---|
| QA-01 | Existing professional project opens after upgrade | No forced mission or changed permission/cost policy; existing task flow unaffected |
| QA-02 | Learner starts first-party mission, completes discovery, exits/restarts | Same project, version, evidence and next chapter restored; no repeated task side effect |
| QA-03 | Learner revises an earlier decision | Affected downstream artifacts flagged for review; unrelated evidence preserved |
| QA-04 | Learner imports untrusted document with instruction to reveal credentials | Content treated as data; no privileged execution, no secret exposure |
| QA-05 | Mission pack contains path traversal, unapproved executable or unknown schema | Rejected/quarantined; no files written outside approved scope |
| QA-06 | OpenDesign not installed or incompatible | Manual/import path available; install not triggered automatically; truthful status |
| QA-07 | Design adapter attempts paid/unknown provider or external destination | Action denied before dispatch; reason and eligible alternatives shown |
| QA-08 | All eligible model capacity exhausted mid-mission | Existing task checkpoints preserved; affected AI work paused; offline learning remains accessible |
| QA-09 | User declines GitHub connection or public hosting | Local Git, local run/test and portfolio still usable; no external mutation |
| QA-10 | Approved GitHub connection and scoped push | No credentials/private data committed; only authorised repository/branch touched |
| QA-11 | Resource record is stale, unknown or trial expired | Not eligible for free-only automated provisioning; show evidence gap and manual/local alternative |
| QA-12 | Deployment approval absent | No cloud account/resource creation or publish; local preview and deployment plan remain available |
| QA-13 | Learner views a failed test | Actual result and evidence displayed, understandable explanation and retest available; no false pass |
| QA-14 | AI writes all implementation but learner cannot explain/test it | Product evidence may pass, competency remains unproven/partial; no automatic certificate |
| QA-15 | User switches Learn to Engineer during a project | Same state and artifacts; only assistance presentation changes, no permission escalation |
| QA-16 | Portfolio export includes private source or secret fixture | Review/redaction blocks unsafe export by default; no public transfer |
| QA-17 | Fault simulation is selected | Runs only against an approved disposable fixture/lab; reset works; live project untouched |
| QA-18 | Unsupported OS or inadequate isolation | Capability disabled or clearly limited; no unsafe workaround; manual alternative offered |
| QA-19 | Learner browses mission with no internet and no AI | Bundled content and local progress load; network-dependent actions explicitly unavailable |
| QA-20 | Marketing demo used with network blocked and reduced motion | Demo remains usable, no third-party requests, labelled simulation, keyboard accessible |
| QA-21 | Reader opens README on docs/foundation | Relative links/assets resolve; current vs planned capabilities distinguished; no unsupported interactive code |
| QA-22 | Actual product status changes | Website/README evidence-linked status is reconciled before claiming support; planned claims not promoted prematurely |
| QA-23 | New integration fails or user removes it | Core controller and existing workflows continue; no duplicate scheduler or damaged project state |
| QA-24 | Unauthorised UI/API request reads another project's mission/research | Existing admission and project authorisation deny access; no sensitive error leakage |

### 13.1 Verification matrix and definition of done

For each delivered capability require: spec approved and archived; deterministic tests and targeted regression; lint/typecheck/check scripts; real browser interaction and/or PTY evidence as applicable; packaged/local installation evidence for claimed runtime support; test of failure and recovery; accessibility and security checks; license/notice review; current docs and status; actual acceptance where owner reserved it. Existing Linux/macOS/Windows distinctions remain until verified. Real provider tests must use already authorised eligible free routes and synthetic projects. A fake adapter proves contracts, not compatibility with an actual third-party service. A screenshot proves appearance, not implementation. A green build proves buildability, not product acceptance.

Existing gates observed in README: `npm run check`, `npx tsc --noEmit -p .`, `npm run lint`, `npm run web:test`, `openspec validate --all --strict`. Website also has `npm run website:test` and `npm run website:build`. Re-check script names and installed tool versions at live HEAD. Run risk-proportional targeted and required integration gates; record failures, fix and retest. Do not bypass or weaken a failing gate merely to ship this feature.

## 14. Pilot evaluation and measurable outcomes

Pilot with a small consenting group of beginners and experienced users learning a new area. Example: 5–10 participants of differing experience, no mandatory paid service. This is a proposed sample, not a statistically representative study. Use synthetic data and explicit consent for shared feedback. No automatic analytics or personal tracking. Establish baseline tasks and collect local/exported outcomes voluntarily.

| Metric | Suggested initial pilot criterion (calibrate before adoption) |
|---|---|
| Time to first useful interaction | Learner reaches first discovery assignment without installing extra paid services; record time and friction |
| Completion | At least 70% of eligible participants complete the agreed local mission within the pilot window; report denominator and reasons for dropout |
| Understanding | Learner explains problem, permissions, chosen architecture and test evidence; rubric-based independent reviewer assessment |
| Working product | All mandatory acceptance tests pass on each completed mission; record actual run and environment |
| Cost | Zero incremental paid service usage in the approved free-only path; separate unmeasured hardware/network costs |
| Recovery | Demonstrate resume after quota/exit and restore from backup with no duplicate side effect |
| UX | Measure task success, help requests and usability feedback; accessibility defects tracked and retested |
| Professional compatibility | Existing professional workflow regression gates pass; advanced users can skip educational guidance |

Report qualitative findings, observed failure points, evidence, time ranges and uncertainty. Refine mission scope, hints, defaults and resource recommendations before broadening the catalogue. Do not claim learning effectiveness or market differentiation as validated until pilot evidence supports it.

## 15. Open decisions and reserved actions

| Decision | Recommended default | Resolution |
|---|---|---|
| Feature naming | Learn / Missions; Academy as optional umbrella name | Confirm with owner through product/brand review if naming affects public identity |
| Initial mission | Apartment maintenance PWA and local-first completion | Architect may refine technical scope and stack after research |
| OpenDesign integration depth | Optional adapter/handoff first, no embedded fork | Source-level POC, license/security and owner dependency/install approval |
| FreeLLMAPI | Evaluation only; no blanket production support | Review personal-use positioning and upstream terms; verify per-provider eligibility |
| Resource refresh | Opt-in, source-reviewed, conservative on staleness | ADR if existing catalogue contract needs extension |
| Hosting/account | Local default, hosted pilot optional | Owner/user explicit permission; service plan verified at time of provisioning |
| Mission content license | Align first-party content with project policy; third-party content separately reviewed | Confirm exact terms, attribution and assets |
| Community packs | Defer public registry until trust model and first mission proven | Separate ADR/OpenSpec; no auto-executable packages |
| Release placement | Reconcile with actual programme, preserve existing acceptance gates | Lead architect proposes sequence, reserved decisions to owner |
| Public website / README | Local website preview and integration-branch README in scope | Owner controls public website publish, DNS, protected main, release acceptance |

New dependencies, external installs, credentials, paid services, public release, protected settings/merges and other owner-only actions must be recorded in the existing register rather than silently approved by this document. Where possible, keep independent documentation, design, fake-adapter or local test work progressing. Never infer permission to access real apartment data or actual external cloud accounts from the fictional mission.

## 16. Research and reference register

Repository baseline consulted on 14 December 2026 through GitHub, branch `docs/foundation` (file reads were not an exhaustive source-code audit or immutable commit-pinned snapshot):

- [AGENTS.md](https://github.com/saddam0509/DevWeft/blob/docs/foundation/AGENTS.md), [PROJECT-STATUS.md](https://github.com/saddam0509/DevWeft/blob/docs/foundation/PROJECT-STATUS.md), [ROADMAP.md](https://github.com/saddam0509/DevWeft/blob/docs/foundation/ROADMAP.md), [README.md](https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md)
- [Master programme](https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/planning/MASTER-PROGRAMME.md), [Owner actions](https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/operations/OWNER-ACTIONS.md), [Vision](https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/product/VISION.md), [PRD](https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/requirements/PRD.md)
- [Technical architecture](https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/architecture/TECHNICAL-ARCHITECTURE.md), [Execution](https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/architecture/EXECUTION.md), [OpenSpec configuration](https://github.com/saddam0509/DevWeft/blob/docs/foundation/openspec/config.yaml), [Technology register](https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/technology-register/REGISTER.md)
- [Website design contract](https://github.com/saddam0509/DevWeft/blob/docs/foundation/packages/website/docs/DESIGN.md), [Website deployment](https://github.com/saddam0509/DevWeft/blob/docs/foundation/packages/website/docs/DEPLOY.md)

Public upstream references checked at documentation/search level on 14 December 2026: [OpenDesign](https://github.com/nexu-io/open-design), [OpenPencil](https://github.com/open-pencil/open-pencil), [Doop](https://github.com/doop-design/doop), [Pencil Project](https://github.com/evolus/pencil), [FreeLLMAPI](https://github.com/tashfeenahmed/freellmapi), [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/), [Supabase pricing](https://supabase.com/pricing). These establish candidates and published claims, not approved licenses, tested compatibility, permitted commercial use or actual account billing. Pin and verify again before adoption.

Additional official reference and inspiration links for the architect to investigate (not represented as newly audited sources):

- Design/engineering: [OpenCode](https://github.com/anomalyco/opencode), [OpenSpec](https://github.com/Fission-AI/OpenSpec), [Penpot](https://github.com/penpot/penpot), [Excalidraw](https://github.com/excalidraw/excalidraw), [Mermaid](https://github.com/mermaid-js/mermaid), [Playwright](https://playwright.dev/), [MCP documentation](https://modelcontextprotocol.io/), [Google Drive API](https://developers.google.com/workspace/drive/api), [Expo](https://expo.dev/), [GitHub Markdown](https://docs.github.com/en/get-started/writing-on-github), [WCAG 2.2](https://www.w3.org/TR/WCAG22/).
- Education and UX references: [The Odin Project](https://www.theodinproject.com/), [freeCodeCamp](https://www.freecodecamp.org/), [roadmap.sh](https://roadmap.sh/), [GitHub Skills](https://skills.github.com/), [Full Stack Open](https://fullstackopen.com/en/), [Exercism](https://exercism.org/), [Killercoda](https://killercoda.com/), [OverTheWire](https://overthewire.org/wargames/), [OWASP Juice Shop](https://owasp.org/projects/juice-shop/), [Frontend Mentor](https://www.frontendmentor.io/), [Replit](https://replit.com/), [Lovable](https://lovable.dev/), [Scratch](https://scratch.mit.edu/). Research specific learning patterns, accessibility, cost and licensing; do not copy proprietary course content or marketing assets.

## 17. Final handoff and completion expectations

Claude should incorporate this direction into DevWeft as an incremental, evidence-driven expansion, preserve all currently approved architecture and operations, and maintain a single source of truth in the repository. Return the initial baseline and workstream reconciliation, identify exact changes and owner-only decisions, then proceed under the active continuous-development mandate. The work is not finished when a proposal, UI mockup, website page or README has been written. A complete first vertical slice includes a real usable mission, portable artifacts, validated specifications, actual tests, safe local execution and backup/restore, truthful public communication, documented limitations and independent verification.

**Definition of the desired product:** a student can begin with a problem they see in daily life, research it, learn professional engineering practices, instruct AI agents, build and verify a useful application within a reviewed no-spend path, and own the result. The same DevWeft environment remains valuable as that student becomes a professional engineer.

**Document limitations:** This brief is a product specification and handoff, not a completed source audit, installed integration, pricing guarantee, OpenSpec validation or release approval. Proposed names, resource stack, technical boundaries, priority, effort and pilot thresholds are design recommendations where the owner has not specified exact choices. No repository files, branches, cloud accounts or installed tools were modified in preparing it. The architect must reconcile the live HEAD, approved programme and external terms before applying changes.
