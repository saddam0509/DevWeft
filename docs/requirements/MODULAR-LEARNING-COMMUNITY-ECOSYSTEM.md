# DevWeft — Modular Learning & Community Ecosystem

**Product expansion specification, architecture proposal and Claude handoff**  
**Version:** 1.0 | 14 December 2026  
**Repository:** [saddam0509/DevWeft](https://github.com/saddam0509/DevWeft/tree/docs/foundation)  
**Companion:** `DevWeft_Learning_Design_and_Product_Experience_Spec.md` (v1.0)  
**Audience:** Lead architect (Claude), eligible standby architects, implementation workers, future maintainers and community contributors.  
**Status:** Owner-requested expansion of the product direction. Proposed technical contracts, repository structure, names, budgets, sequence and technologies require reconciliation and normal repository-native approval. This document is not an approved OpenSpec change, implementation or release acceptance.  
**Product identity:** DevWeft — Many agents. One mission.

---

## 0. Mandate and instructions to Claude

The owner has accepted the direction of both subsequent learning brainstorms and wants to implement **all of the learning capabilities**, not merely a small collection of tutorials. The central constraint is that DevWeft must remain a lightweight, local-first, open-source engineering platform. Professionals must not be forced to store, load or maintain learning content. Students should install only what they need. Community members should be able to contribute courses, real-life problems, questions, exercises, labs, translations and technical capabilities without modifying the core application.

Read this document together with the original learning/design specification. This document expands its learning backlog and replaces any implicit assumption that learning content is bundled with the core. It moves package architecture, storage governance, optional runtime design and community distribution into foundational workstreams. It does not remove original requirements, including the apartment mission, design integrations, research workspace, OpenSpec guidance, free-resource catalogue, testing, deployment, website and README. Do not start a competing project or duplicate already implemented components.

### Architect execution instructions

1. Reconcile the current local integration baseline and live `docs/foundation` HEAD; verify active architect lease, queue, worktrees and in-flight changes. Read `AGENTS.md`, `PROJECT-STATUS.md`, `SESSION-HANDOVER.md`, `docs/planning/MASTER-PROGRAMME.md`, `docs/planning/DEVELOPMENT-PLAN.md`, `ROADMAP.md`, `docs/operations/OWNER-ACTIONS.md`, `docs/operations/ARCHITECT-HANDOVER.md`, PRD, vision, execution/architecture documents, ADRs, technology and skill registers, `openspec/config.yaml`, living specs and active issues. Use Graphify before code exploration as required. Review root `DESIGN.md`, `brand.tokens.json` and website design contract.
2. Build a traceable requirements and gap matrix across both handoff documents, existing requirements and actual code. Mark each as existing, partial, new, deferred by dependency, blocked by owner action, or rejected with reason. Do not assume a candidate dependency is approved. DW-021, DW-025 and DW-026 are existing relevant requirements; extend them or allocate new IDs only under repository convention.
3. Establish a small common package contract and integrate it with existing capability, plugin, security, configuration, knowledge, evidence, catalogue and controller contracts. Avoid building a second orchestrator, database writer, skill registry, model router, IDE, marketplace backend or generic LMS. Record ADR conflicts explicitly.
4. Convert the agreed requirements into repository-native OpenSpec changes (proposal, design, delta specs and tasks). Follow ADR-036 and current OpenSpec configuration; include PRD/ADR, actual issue or `none yet`, and affected execution scenarios. Use the installed version, not a compulsory upgrade. Approve routine changes under existing mandate; reserve dependencies, installs, spend, new repositories/organisation, credentials, protected settings, publication and other owner-only decisions to the owner.
5. Preserve the current release programme and gates. Add all new capabilities to the master task register with dependencies, priorities, explicit completion criteria and scope. Prioritise a vertical slice without silently dropping later features. Deliver the complete vision incrementally; defer dependent work with a reason, not as an indefinite placeholder.
6. Use the existing architect/worker arrangement. Claude is lead when lease holder; existing standby/failover policy remains in force. Delegate bounded IMPL/REVIEW tasks through the existing Agent Manager/OpenCode free route, with scoped files, relevant approved skills, Graphify starting queries, expected tests and evidence. Do not change global OpenCode, OmniRoute, DSH, watchdog, provider sign-ins or paid fallback. Preserve live projects and sessions.
7. Review actual diffs and evidence independently, correct, test, integrate, commit/push within authorised policy, archive and update handover/status. Never force-push or merge protected `main` without owner approval. Preserve existing `website` sync policy. No public publication or new external infrastructure without the applicable approval.
8. Do not stop after planning or mockups. Continue all eligible authorised work under the standing mandate, recording genuine blockers and keeping independent tasks moving. Distinguish implemented, integrated, tested, independently verified, owner-accepted and released. Website/README must communicate these accurately.

Initial deliverables: gap matrix; package and trust ADR proposal(s); bounded technology evaluation; reconciled milestone/dependency map; owner-action register updates; actual OpenSpec change plan; first vertical-slice task breakdown; public-facing content inventory. These are initial artifacts, not the definition of completion.

## 1. Product principles and boundaries

DevWeft should operate as a local engineering platform with an optional learning and contribution ecosystem. The user owns their projects, notes, progress, assessments, configuration and evidence. No mandatory DevWeft account, cloud database, analytics, telemetry or paid subscription. Internet is needed only for explicitly selected external functions (remote models, catalogue refresh, downloads, external Git actions, remote hosting, etc.). A network outage must not prevent access to existing local work.

| ID | Owner direction / acceptance intent |
|---|---|
| ECO-01 | Core installation includes no downloadable course library, large datasets, models, container images or learning-only frameworks by default. |
| ECO-02 | Learning is optional, discoverable and progressively enabled; professionals can hide/disable it and remove learning-only packages without losing engineering capabilities. |
| ECO-03 | Community content and optional integrations are independently versioned and distributable; no DevWeft core release required for an ordinary compatible content update. |
| ECO-04 | Users preview package sizes, dependencies, permissions, hardware needs and cost implications before installation or execution. |
| ECO-05 | User data survives package removal, version change, cache cleanup and runtime disablement. |
| ECO-06 | Content creation is accessible to non-programmers as well as technical contributors. |
| ECO-07 | All approved learning features in §8 remain in the roadmap, with practical acceptance evidence. |
| ECO-08 | The public website and local UI expose a Community Hub using the same package contracts; the website does not become a remote controller. |
| ECO-09 | Packages are untrusted inputs, not implicit grants of shell, network, credentials, Git mutation or AI-provider access. |
| ECO-10 | Free-only remains the default for AI and proposed external learning resources; no hidden paid calls, no quota evasion. |
| ECO-11 | Installed compatible deterministic learning remains available offline, including progress, after the registry becomes unreachable. |
| ECO-12 | Reuse existing engines, tools and formats wherever they satisfy safety, licensing and product requirements; avoid recreating the entire educational ecosystem. |

The IDs in this document are local traceability labels, not assigned repository PRD IDs. The architect must map them to actual PRD/living spec/ADR/issue identifiers. Existing product-level Learn/Build/Engineer presets are distinct from installation profiles, permissions, assessment assistance levels and the internal architect roster. Do not conflate these.

Non-goals: compulsory hosted LMS, global user accounts, invasive monitoring, competitive leaderboards, proprietary course marketplace, universal cloud deployment, unreviewed executable package marketplace, distribution of all third-party binaries, public publication by agents, blanket commercial rights for free services, or guaranteed zero operational costs. Any later proposal for these requires explicit decision.

## 2. Logical architecture

```mermaid
flowchart TB
    subgraph Public[Public ecosystem — no private learner state]
        Source[Official and independent source repositories]
        Review[Validation and maintainer review]
        Release[Immutable artifacts / approved mirrors]
        Registry[Signed or authenticated registry metadata]
        Site[Static website and public Community Hub]
        Source --> Review --> Release
        Review --> Registry
        Registry --> Site
    end
    subgraph Local[Local DevWeft installation]
        UX[CLI / TUI / Web UI]
        Core[Existing controller, admission, store and policy]
        PM[Optional package management services]
        LR[Optional learning runtime]
        AS[Optional authoring studio]
        Cache[Bounded registry cache]
        Pkgs[Verified immutable package store]
        User[(User-owned projects, progress and evidence)]
        Adapters[Existing capability / execution / sandbox adapters]
        UX --> Core
        Core --> PM
        Core --> LR
        Core --> AS
        PM --> Cache
        PM --> Pkgs
        LR --> Pkgs
        LR --> User
        AS --> User
        Core --> User
        LR --> Adapters
    end
    Registry -. Explicit refresh .-> Cache
    Release -. Approved download .-> PM
    AS -. Explicit export / submission .-> Source
```

Conceptual only; implement behind existing DevWeft-owned ports. The controller remains the authoritative writer and policy enforcement point. Network downloads, package verification, extraction and optional executable work must use bounded services with well-defined permissions and lifecycle, not arbitrary renderer filesystem access. User progress and application state use existing store/migration patterns; do not assume a second database or independent controller is needed.

### 2.1 Core versus optional components

| Component | Default availability | Notes |
|---|---|---|
| Existing CLI/TUI/Web UI, controller, agent routing, security, Git, OpenSpec, evidence | Core | Preserve all existing verified behaviours. |
| Package manifest contract, capability discovery, basic local management entry point | Core or small shared module | No learning content included; assess smallest practical implementation. |
| Package fetch/verify/install support | On demand / small core service | No registry requests on startup without approved opt-in. |
| Learning runtime and learning routes | Optional | Load only when enabled; assess packaging for source and SEA binary. |
| Mentor, assessment and simulation features | Optional runtime modules | Use shared existing AI and execution services. |
| Authoring Studio | Optional | Local preview and export; no automatic publication. |
| Content, translations, labs, templates, datasets, assets | Download per pack | Immutable, separable from core code and personal state. |
| Heavy tools, models, browsers, containers, emulators | External/optional | Detect installed tools, reuse existing paths, explicit install; never embed all of them. |
| Community website and registry | Public static artifacts | Independent deployment; no direct access to local private controller. |

The first architecture decision must investigate the actual installed source/SEA build and dynamic UI delivery. Keep core Web UI, routes, assets and dependencies lean. If separately loadable runtime code is unsuitable for the current packaging/security model, choose a small built-in interpreter with no bundled content and lazy-loaded optional UI; report the measured trade-off. Do not promise dynamic arbitrary plugin loading just to achieve a smaller binary. Code bundles and executable adapters are not equivalent to safe data-only packs.

### 2.2 Installation profiles and UX presets

| Profile | Initial selection |
|---|---|
| Essential (default) | Core only, package discovery entry point, no learning data. |
| Student | Essential plus optional learning runtime and user-selected starter challenge/mission. |
| Professional | Essential plus selected engineering adapters; no courses or forced instructional steps. |
| Educator | Essential plus selected learning/authoring/assessment tools and curriculum packs. |
| Custom | Explicit per-capability and per-pack selection. |

Show a plan and storage estimate; never automatically install recommended bundles or ask professionals to download a student profile. Profiles are editable presets, not separate binaries, branches or licence tiers. Switching UX preset does not implicitly install tools or grant new permissions. Disabling learning stops its background work (if any), hides its routes as appropriate and preserves local progress. Uninstalling the runtime is separate from deleting learner data.

## 3. Package model — DevWeft Packs

### 3.1 Common types

Use one common envelope with validated type-specific content, rather than independent package managers. A pack can contain references to other packs. A curriculum or career pathway should normally reference shared courses instead of copying them.

| Type | Examples |
|---|---|
| `mission` | Apartment maintenance, campus companion, real-world product development |
| `course` / `path` / `curriculum` | Git fundamentals, AI engineering career path, university semester |
| `challenge` / `question-bank` | SQL fixes, interview questions, code prediction |
| `lab` / `playground` | Container exercise, networking visualisation, SQL sandbox |
| `simulation` / `incident` | Virtual software company, outage recovery, client change request |
| `assessment` | Competency rubric, independent exercise |
| `locale` | Bangla, English or other translation overlay |
| `template` / `dataset` / `asset` / `design` | Starter project, synthetic data, images, design components |
| `skill` / `integration` / `tool` | Existing approved skill references, external design/test adapters, tool descriptions |

The core package protocol may carry executable-capability metadata, but its admission and activation must remain governed by existing plugin/skill/tool contracts. First public MVP supports only data-oriented content and curated, explicitly allowed deterministic exercise runners; no general public executable plugins until trust, isolation and revocation are proven. Packs cannot declare themselves trusted or override policy.

### 3.2 Illustrative author layout and manifest

```text
apartment-management/
  pack.yaml
  README.md
  LICENSE
  CONTRIBUTORS.md
  content/
  scenarios/
  questions/
  challenges/
  assessments/
  templates/
  fixtures/
  assets/
  locales/en/
  locales/bn/
```

```yaml
schemaVersion: 1
id: example-publisher.apartment-management
version: 1.2.0
name: A Better Place to Live
type: mission
publisher: example-publisher
license: CC-BY-4.0
compatibility:
  core: ">=1.0.0 <2.0.0" # illustration, NOT the actual release range
  learningRuntime: "^1.0.0"
locales: [en, bn]
level: beginner
estimatedMinutes: 1200
entrypoint: content/introduction.md
dependencies:
  - id: official.git-fundamentals
    version: "^1.0.0"
    optional: false
requiresCapabilities: [research, openspec, git, browser-testing]
permissionsRequested:
  network: false
  shell: false
  externalWrite: false
resources:
  - id: synthetic-resident-messages
    path: fixtures/messages.json
offline:
  reading: true
  deterministicExercises: true
  remoteAI: false
```

This is a draft example, not an approved schema. Separate author declarations from registry-measured metadata and host-granted permissions. Use strict, versioned schema validation, reject unknown required fields or unsupported schema features safely, and define extensibility rules. Consider JSON Schema and an author-friendly YAML subset with safe parsing; evaluate the existing validation library before adding a dependency. No arbitrary YAML tags or expression evaluation. Use namespaced stable IDs, canonical version syntax, attribution and SPDX licence expressions where applicable; stable learning object IDs independent of filenames or translation. Specify bounds on paths, array sizes, nesting, text and graph complexity. Provide human-readable diagnostics and example fixtures.

Registry entry (separate from package author manifest) should include package ID, owner/publisher ID, exact version, immutable artifact locator, digest, measured compressed and extracted bytes, per-file limits or manifest digest as appropriate, compatibility, dependency references, license, provenance, review state, release date, revocation state, supported OS/architecture, hardware/tool estimates, network and offline properties, and localized catalogue summaries. Bind metadata to artifact identity. Do not trust declared storage figures or self-assigned review status.

### 3.3 Dependencies, compatibility and reproducibility

- Resolve compatible exact versions and integrity digests into a lock record. Include core/runtime/schema compatibility and OS, architecture, hardware and available capabilities. Distinguish actual pack dependencies from optional resource/tool recommendations.
- Resolve before downloading; detect missing dependencies, conflicts, circular references and excessive graph depth. Initially prefer a bounded resolver with explicit conflict reporting; consider an existing reviewed resolver before custom complexity. Never silently downgrade security or install paid dependencies to make resolution succeed.
- Share exact immutable versions across profiles and learning instances. Multiple versions may coexist when needed by active work. Avoid requiring one version for all courses; expose conflicts rather than force migrations.
- Pin active learning instances to a pack/version/digest and resolved dependencies. Updates must not change an in-progress exercise, grading rubric or historical evidence. Provide an explicit migration plan with preview, backup/checkpoint and compatibility verification. Revoked vulnerable functionality is disabled rather than silently preserved for execution.
- Distinguish core version, runtime version, pack schema version and individual pack version. Define compatibility policy and migration support window through ADR; do not use illustrative version numbers as release commitments.
- Supply a portable lock/export manifest for reproduction. Do not include credentials, user-private data or third-party binary redistribution without explicit rights and scope.

## 4. Local package management and storage governance

### 4.1 Lifecycle and single-writer integration

Proposed state model: discovered → planned → approved → fetching/staging → verified → installed → enabled (if required) → disabled → removable → removed. Additional visible states: interrupted, incompatible, quarantined, revoked, failed and update available. Existing controller/store owns state transitions; design idempotent operations, transaction boundaries and reconciliation.

An installation plan must display package/version, provenance/trust, declared permissions, download size, maximum expanded size, additional dependencies, reused bytes, required temporary peak capacity, disk budget, tool/environment estimates, OS/hardware compatibility, network and possible recurring costs. Unknown size or paid eligibility must not be silently treated as zero. Verify free space and user approval before mutation. Never install extra tools automatically. Download only the selected artifacts; verify before extraction/activation; stage and atomically commit installation. Handle cancelled download, full disk, invalid digest, process crash, concurrent installs and interrupted updates without corrupting the previous working version. Use cleanup journal/reconciliation where filesystem and DB cannot share a transaction.

`remove` disables/removes eligible immutable package data, not personal state. Refuse or plan safe unpinning when active work references it. `clean` is dry-run by default for material removal; display reclaimable bytes and exclude pinned content and all irreplaceable state. Shared cache cleanup must be reference-aware and safe under concurrent tasks. Never recursively delete arbitrary configured paths; verify managed roots, ownership and symlink boundaries.

### 4.2 Logical data ownership

Illustrative directories under the existing platform-approved DevWeft data path (not a migration instruction):

```text
DEVWEFT_HOME/
  config/              # user config; existing SecretStore for credentials
  state/               # authoritative existing store and migrations
  registry/            # bounded opt-in metadata cache
  packages/            # immutable installed packs/versions
  staging/             # temporary verified installation transactions
  cache/               # disposable indexes/downloads
  environments/        # optional managed lab environment references
  learning/            # learner-owned artifacts/exports (not duplicate DB)
  logs/                # existing bounded/redacted logs
```

Projects remain in user-approved project paths; do not relocate them. User state includes learning progress, attempts, rubrics/versions, portfolio, notes, research, generated code, project links, approvals and evidence. It must not be stored inside removable pack directories. Export and backup use existing evidence/knowledge/storage mechanisms, preserving version references and data provenance. Keep user-selected storage relocation an explicit operation with preflight, backup, permission validation, verification and rollback; never follow untrusted mount/symlink paths. Account for Windows path, case, file lock and junction differences and macOS/Linux permissions.

| Storage class | Policy |
|---|---|
| Core | Measure actual installed distribution; never delete through pack tools. |
| Catalogue | Metadata only, paginated/sharded as needed, bounded cache and opt-in refresh; offline stale state indicated. |
| Immutable package blobs | Store one verified copy per exact digest/version where safe; reference-aware GC. |
| Media and datasets | Separate optional subpacks, lazy download, no compulsory high-resolution assets/videos. |
| Temporary staging/cache | Configurable bounds, cleanup safely after operations; no user work in this category. |
| Toolchains, container images, local models | Use native tool management/discovery; show separately, never assume DevWeft owns them or auto-delete them. |
| User projects, evidence, notes, assessments | Retain until explicit, scoped user deletion; provide backup/export. |

Start with package-level reuse and simple bounded indexes. Evaluate content-addressed per-file deduplication, delta updates and compressed blobs only after measurement. Avoid hardlinks from immutable package data into writable student projects (modification could corrupt shared content). Use safe copies or supported copy-on-write after verification.

### 4.3 Storage and performance acceptance

Set a measured release baseline for the Essential profile on supported OSes: installed bytes (source and packaged distribution separately), first-run disk writes, startup time, idle RAM, network requests, registry cache and optional runtime bytes. Agree numeric budgets after baseline measurements; no invented measured sizes. Proposed non-negotiable invariants: zero downloaded learning packs on clean Essential install, zero mandatory external learning requests, no unused model/container downloads, no unbounded registry growth, and no user-data deletion in package cleanup. Report compressed, expanded, peak temporary and actual reclaimed bytes accurately. Offer a user-defined cache/disk budget and safe low-space error. Use representative low-spec hardware or constrained test environments; distinguish simulated limits from hardware measurements.

## 5. Registry, distribution and repository topology

### 5.1 Lean repository strategy

Keep the existing core repository and branch strategy. End users should consume versioned artifacts, not clone the complete Git history of learning content. A contributor may clone only their chosen source repository; sparse/partial clone may help authors but is not the primary distribution mechanism. Start with few repositories and split further only when maintainership or scale justifies it.

| Proposed repository | Responsibility | Initial handling |
|---|---|---|
| `saddam0509/DevWeft` | Core, website, docs, contracts, reference fixtures and small SDK/validator | Existing; no migration or core content bloat. |
| `devweft-registry` | Registry schema, metadata, publisher identity, trust/revocation and release index | Owner approval to create; static fixtures may be prepared first. |
| `devweft-learning` | First-party and reviewed community learning source packs | Owner approval; one reference mission and small initial sample content. |
| `devweft-integrations` | Optional reviewed executable integrations, if separation is useful | Owner approval and threat model; use existing adapter contracts. |
| Future `pack-sdk`, `learning-labs`, `translations` | Split only when there is demonstrated need | Not mandatory initially. |
| Independent community repositories | Universities, instructors, companies and individuals maintain their own content | Register compatible immutable releases without copying all source into official repositories. |

Names are suggestions; GitHub organisation creation/transfer, repository settings, credentials, protected rules, CI enablement and external publishing are owner actions. No need to create a repo per individual mission. Existing permanent core branches (`main`, `docs/foundation`, `website`) and temporary branch policy remain unchanged unless explicitly amended. Consider public organisation governance only after owner agreement; do not transfer ownership automatically.

### 5.2 Distribution without a compulsory backend

Start with a static versioned catalogue, public source repositories, approved immutable release artifacts (e.g. GitHub Releases), CI validation and the existing static DevWeft website. No central user database or mandatory hosted LMS. Use existing approved infrastructure where available. Assess service limits, allowed usage, artifact availability, API quotas, CI costs, CDN/cache behaviour, mirror options and license obligations before publication. No assumption of unlimited free hosting or storage; document fallback/manual distribution and portability.

Separate browsing metadata from artifact downloads. Registry search should fetch only bounded summaries or shards, not every manifest or full course. Prefer static index/search assets generated at build/publish time, with a local cache and explicit refresh. Record source, last checked date and stale/unavailable state. Support offline browse of cached metadata, local pack import, user-selected private registries and future mirrors without making them compulsory. A public website can browse public catalogue data independently; never send learner activity or private installed-pack inventory to it.

Registry trust metadata must bind publisher identity, exact versions and artifact digests. Evaluate a mature update framework (e.g. TUF) before implementing production automatic updates; see §6. No arbitrary download URLs from unchecked package content, no fetching credentials from Git remotes, and no treating GitHub presence as verified provenance. A digest alone does not establish authorship or protect against malicious registry substitution.

### 5.3 Offline bundles

Provide export/import of selected compatible packs and locked dependencies with integrity and provenance metadata (illustrative `.dwpack` extension). Show size and rights before export, allow omission of optional media, do not include private learner data by default, and do not redistribute third-party tool binaries without approval. Validate offline imports using the same schema, trust, extraction and capability rules. If revocation freshness cannot be checked offline, expose the uncertainty; permit already-installed safe data-only reading under policy but do not activate newly imported untrusted executable capabilities. Offline exercises must have a real local/manual or deterministic path where claimed; remote AI, cloud hosting, new package discovery and GitHub contribution require connectivity.

## 6. Trust, permissions and security

The existing DevWeft security model is authoritative. Community content, prompts, dependencies, validators and archives are hostile inputs until validated. A signature or verified identity proves provenance, not safety or correctness. Review, permission and execution eligibility are distinct checks.

### 6.1 Trust and execution policy

| Trust / review state | Meaning and default behaviour |
|---|---|
| Official | DevWeft-maintained, versioned, reviewed artifact; still subject to permissions. |
| Reviewed community | Package/version has passed stated identity, content and technical review; no implied unrestricted access. |
| Community / limited review | Discoverable only if policy permits; clear warning and no executable activation by default. |
| Private | User/organisation supplied, explicit provenance/trust configuration; same policy and limits. |
| Untrusted / quarantined | Unknown origin, failed integrity, compatibility or review; no automatic activation. |
| Revoked | Known compromised version; disable affected execution, warn, retain safe user work, recommend a reviewed replacement. |

Display publisher verification, content review, technical review and actual permissions separately. Never let a manifest's trust label grant privilege. Pin publisher namespace ownership and record key rotation, transfer and revocation procedures. Define response to abandoned packages, compromised maintainers, duplicate names and conflicting registries. Do not label a package verified solely because automated checks passed.

| Content class | Required handling |
|---|---|
| Markdown, images, structured questions | Strict safe rendering, local-only assets by default, bounded parsing, no raw executable HTML, no automatic external requests. |
| Declarative flows, quizzes, events, diagrams | Schema validation, bounded graphs/loops, allowlisted rendering primitives and action IDs. |
| Starter code and datasets | Inspect and copy into explicitly selected scratch project; never execute on installation. |
| Deterministic validators | Prefer trusted built-in operations; use approved isolated runners when necessary, not eval or shell strings. |
| Prompts, mentor instructions, skills | Treat as untrusted content; host policy wins, no arbitrary tool calls or secrets in prompts. |
| Executable tests, simulations, MCP/tools/plugins | Separate admission, licence/security review, explicit permissions and existing sandbox/lease fencing. No auto-activation. |

### 6.2 Secure artifact admission and updates

- Evaluate [The Update Framework (TUF)](https://theupdateframework.io/) and suitable reviewed implementations, plus appropriate provenance/signing approaches (e.g. Sigstore where operationally justified). Do not invent custom cryptography or claim a checksum is a signature. Define bootstrap trust root, authenticated metadata, exact version/digest, expiry, rollback/freeze protection, key rotation, compromise recovery and revocation. Public trust infrastructure requires an ADR and approved dependencies/operations. Until then restrict distribution to local fixtures or a clearly scoped manually verified trusted release path; no unsafe automatic updates.
- Restrict transport to configured origins and safe redirect policy, HTTPS for remote sources, bounded redirects/response sizes, no SSRF to loopback/private services through arbitrary manifests. Explicit offline import has no network requirement.
- Verify authenticated metadata and artifact digest before extraction/activation; reject path traversal, absolute paths, symlinks/hardlinks or platform-specific escape mechanisms, duplicate/case-colliding entries, device/special files, oversized paths/files, nested archive bombs and expansion-limit violations. Use safe staged extraction into a managed root. Revalidate immutable content on activation as justified by threat model.
- No arbitrary install hooks, postinstall, package manager execution, shell interpolation, remote code execution or plugin loading from data-only content. Dependency/tool installation remains a separately approved native action. Scan code and assets, inspect manifests, constrain CI resource use and reject secrets/PII.
- Safe rendering: sanitize markdown/SVG/diagrams, enforce CSP, disable raw HTML and remote tracking assets by default, protect against malicious URLs, external font requests and oversized rendering. Use explicit external-link handling. No public website access to local controller or project paths.
- Treat imported research, AI-generated learning content and community text as untrusted in model context. Separate instruction authority from learning material. Use least-privilege tool sets, bounded context, redacted evidence and human-visible approval for meaningful mutations. Ignore embedded requests to upload code, install tools, reveal credentials or bypass policy.
- Restrict executable activity by the existing sandbox and capability registry, scoped filesystem/network permissions, project isolation, resource budgets, timeouts, cancellation, process reconciliation and lease fencing. Do not bypass sandbox through background services. Stronger isolation required for intentionally vulnerable, networking or malware-adjacent labs; no risky labs on reduced isolation (Windows L0) by default. Use synthetic targets, loopback or explicitly isolated networks only.
- Do not execute untrusted pull request code with publication secrets or privileged tokens. CI review, artifact build, signing and publishing are separate trust stages; use pinned actions/least permissions and review of workflow changes. Prevent PR-triggered release credential exposure. Define reporting, quarantine and incident response runbook.
- Preserve default free-only policy, provider terms and account isolation. No account rotation to evade limits; unknown pricing or service eligibility fails closed. Approval does not override provider restrictions. Read-only data content cannot trigger inference or hidden paid APIs. Free external services are optional, reviewed at use time.

### 6.3 Threat model and negative tests

Threats: hostile archive, corrupted mirror, unsigned substituted update, rollback/frozen metadata, compromised publisher, prompt injection, hidden tracking pixel, malicious exercise runner, secret leakage, package-ID impersonation, untrusted dependency, filesystem race, disk exhaustion, duplicate execution after crash, active project overwritten, student assessment leakage, malicious submission/AI-generated spam. Map each to prevention, detection, recovery, relevant owner approval and tests. No security claims without platform-specific evidence. Offline data reading and revoked executable activation are separate policies; document residual offline freshness limitations.

## 7. Universal learning runtime — one engine, many experiences

Do not build a separate runtime for every teaching feature. Define composable primitives and use existing project, knowledge, evidence, test and execution contracts. The learning runtime consumes immutable pack content and maintains separate learner-owned state. A guided session is a view/controller over real project work, not a parallel project system. Deterministic activities should work without inference; invoke a mentor only when useful and allowed.

| Primitive | Purpose / expected behaviour |
|---|---|
| Story / scenario | Context, problem, stakeholders, constraints and synthetic examples. |
| Content block | Accessible Markdown, explanation, diagram, local asset, glossary. |
| Question | Choice, ordering, prediction, short answer or open reflection; stable ID and rubric. |
| Challenge | Bounded practical activity, prerequisites, hints and verification. |
| Lab | Isolated environment specification with setup, exercise and cleanup, resource limits and evidence. |
| Checkpoint / milestone | Required evidence, explicit state, next eligible activity; optional branches. |
| Artifact | Link to actual code, OpenSpec, design, test result, research or decision; provenance and version. |
| Validator | Trusted deterministic check or scoped approved test; reports actual outcome. |
| Event | Scripted or approved simulated change/failure at a safe checkpoint; repeatable with seed when appropriate. |
| Persona | Virtual PM/client/QA/architect behaviour using authored dialogue or shared eligible mentor inference. |
| Hint | Graduated assistance, optional reveal and assistance history. |
| Rubric | Explicit criteria and evidence; distinguish verified vs mentor-assessed vs self-reported. |
| Dependency | Prerequisite capability or learning object, bounded graph; optional placement check. |
| Playground | Allowlisted interactive component, local state, accessible text alternative; no arbitrary JS in packs. |
| Action | Reference to a host-reviewed operation with permission/lease checks. |
| Reflection | Learner explains decisions, limitations, failures and alternatives. |
| Translation | Stable object IDs mapped to localized content, fallback and version checks. |

### 7.1 Learning instance lifecycle and contract

Proposed state: not started → active → awaiting evidence/review → checkpoint complete → complete; with paused, blocked, failed attempt, needs reassessment and archived as appropriate. Keep package version/digest, dependency lock, chosen locale, user goals, selected assistance mode, project/branch references, evidence references, attempt and hint history, rubric version, timestamps and recovery checkpoint. Model answer is not source of truth. Verify durable state across controller restart, app update, package reinstall, provider quota exhaustion and project relocation. Distinguish course completion from assessed competency and deployed outcome.

Progress should be computed from defined required evidence and milestones, not time spent, number of prompts or a model's guess. Learners can review and correct personal notes, skip already-mastered material where permitted, reset an isolated exercise, export their own work and archive a completed mission. Do not overwrite source content during personal editing: create a learner-owned draft or fork. Preserve original evidence hashes/references and note stale or missing artifacts honestly.

### 7.2 AI mentor and assessment

Reuse the existing agent routing, eligibility, session/checkpoint and knowledge interfaces. Mentor role differs from coding agent: teach, ask the learner to predict/explain, provide graduated hints, challenge assumptions, suggest safe alternatives, invoke approved implementation tasks only at the appropriate milestone. Never silently change the learner's code or solve an independent assessment. Prefer deterministic tests and authored explanation over repeated AI calls; if inference unavailable, retain progress and show offline steps or clearly identify the blocked activity. Personas are usually scripted, not six persistent agents.

Assistance levels for learning: full guidance; practice with hints; challenge with restricted assistance; independent (DevWeft generative assistance disabled); professional AI collaboration. These are configurable activity policies, not security roles. Display actual assistance and evidence in assessment reports. In independent mode enforce the in-app tool restriction, but never claim external AI use can be detected or prevented. AI evaluations are advisory unless supported by objective rubrics and evidence; allow human review, correction and appeal. Do not invent competency percentages or certify employment experience.

## 8. Full additional learning-feature backlog

The owner wants every item from the brainstorming sessions addressed. Priorities here are dependency-based proposals, not permission to discard later work. Each feature should be expressible as one or more packs and shared runtime capabilities; map to actual PRD/OpenSpec and test evidence. The existing 20-mission library and full apartment example in the companion specification remain required; examples below expand rather than replace them.

| ID | Feature and required behaviour | Minimum practical acceptance / first reference content | Proposed wave |
|---|---|---|---|
| EDU-01 | Personalised paths by interest, goals, skill, language, hardware, budget and available time; optional skill placement, revisable roadmap, prerequisite checks, ability to skip mastered topics. | Beginner and experienced learner select the same field and get different explainable paths; change goal without losing history. | A |
| EDU-02 | Three learning scales: short Challenges (roughly 5–30 min), Labs (1–3 h), Missions (days/weeks); estimated time flexible. | One of each runs using shared runtime and records evidence. | A |
| EDU-03 | Interactive visual playgrounds with step, predict, modify, reset and observe. Deterministic simulations first; real sandbox-backed tools later. | API request flow, Git graph, SQL table interaction and accessible text alternatives; no inference needed. | A |
| EDU-04 | Virtual software company / internship-style simulation: roles, tasks, sprints, stand-ups, estimates, QA, PR review, client change, retrospectives and releases. | Learner takes ticket from discovery to tested PR-style review, handles defect and change request, produces evidence. Clearly label simulated experience, not employment/accreditation. | B |
| EDU-05 | Debug Lab: investigate logs, reproduce defects, isolate root cause, fix and write regression tests. Gradual hints, resettable snapshots. | Broken complaint API, duplicate submit and auth defect; verify failure before and pass after fix. | A |
| EDU-06 | Code comprehension through Predict–Run–Investigate–Modify–Make (PRIMM-style); contextual exercises from actual project code. | Predict filter result, run in safe exercise, explain, modify and implement variation; record prediction before revealing answer. | A |
| EDU-07 | System architecture laboratory with editable component topology, constraints, tradeoffs, failure and cost observations; no false capacity claims. | Compare single service with cache/replica; require workload assumptions, measure or label simulation, record ADR. | B |
| EDU-08 | Failure Academy: safe fault injection/recovery from backup, secret leak, provider outage, bad release, merge conflict, storage limits, dependencies and incorrect AI claims. | Synthetic DB restore and provider-quota recovery exercises; preserve real project and use no production secrets. | B |
| EDU-09 | AI literacy and agent engineering: prompts, context, model choice, evidence, code review, delegation, skills, MCP, privacy, prompt injection, token use and autonomy limits. | Verify one fabricated claim, review AI code, define constrained task and run a safe MCP example. | A |
| EDU-10 | AI Model Arena: same bounded task, eligible models, comparable context/test criteria, latency/token data where exposed, actual outputs and evidence. | Two fake-model fixtures plus optional approved free-provider comparison; no paid fallback, show inconclusive or unavailable honestly. | B |
| EDU-11 | Build, compare and improve: multiple viable stacks/architectures and measurable tradeoffs. | Apartment local vs hosted vs self-hosted plan; document rationale, permissions, costs, portability and actual limits. | B |
| EDU-12 | CS fundamentals embedded in projects: algorithms, data structures, complexity, OOP/functional, OS, memory, filesystem, database, concurrency, networking and distributed systems. | Project-linked code/SQL/algorithm exercise, explanation, test and deeper optional study. | A |
| EDU-13 | Professional productivity / digital literacy: terminal, Linux, Git, editor/debugger, JSON/YAML, regex, HTTP, docs, scripting and environments. | Git conflict lab and terminal challenge use scratch repo and validated commands; platform-specific alternatives. | A |
| EDU-14 | Open-source contribution pathway: find suitable issue, understand licence/rules, fork/branch, review, test, draft PR, handle feedback. | Local simulated contribution; explicit approval before real PR, honour maintainer AI policies; no generated PR flooding. | B |
| EDU-15 | Team projects, hackathons and rotating roles; shared Git/OpenSpec collaboration and scoped responsibilities. | Two learner profiles on shared test repo with distinct tasks and conflict/review workflow; no mandatory collaboration server. | C |
| EDU-16 | Educator workspace: mission authoring, curriculum composition, starter repos, rubrics, hidden tests where feasible, assignment and evidence export, AI assistance settings, viva support. | Instructor creates curriculum referencing existing packs, exports assignment, reviews consented learner evidence. Local hidden tests are not tamper-proof. | C |
| EDU-17 | Independent assessment and transparent assistance levels; oral/explanation prompts, practical modification and debugging. | Same exercise in guided and independent modes; in-app AI restriction, recorded evidence and assistance label. | B |
| EDU-18 | Personal technical knowledge base: editable notes, decisions, debugging history, reusable commands and project-linked references. | Save and retrieve a lesson from an actual error; Markdown export, deletion/edit controls, no mandatory cloud. | B |
| EDU-19 | Spaced practice / retention: optional local revision prompts for previously weak topics, meaningful variations, controllable cadence. | Generate a new version of a Git/SQL challenge based on an earlier difficulty, with no forced notifications. | C |
| EDU-20 | Founder/entrepreneurship path: customer discovery, competition, MVP, business model, cost, feedback, product metrics, privacy, pitch and growth. | Build business case for apartment mission with evidence and assumptions, local prototype and actionable feedback plan. | C |
| EDU-21 | Specialist technology exploration: IoT, robotics, games, electronics, GIS, CV, scientific computing, data science, blockchain fundamentals, accessibility, media, green computing. | At least one reviewed reference activity per approved specialty, using free simulator/synthetic data or optional hardware disclosed separately. | D |
| EDU-22 | Multilingual, low-bandwidth and accessible learning: Bangla/English first candidates, glossary and original technical terms, additional community locales, offline text and keyboard/screen-reader support. | Same challenge with localized explanation and consistent IDs/rubric; no duplicate install of base content; keyboard-only and reduced-motion checks. | A foundation; expand C |
| EDU-23 | Meaningful milestones and portfolio: evidence of real achievements, not streaks/leaderboards; competency rubric, exports, working projects, decisions and test results. | Verified artifact and rubric link, distinguish simulated/assisted/independent evidence, no automatic public sharing. | A |
| EDU-24 | Bring Your Own Problem: learner describes real issue, imports evidence, mentor generates editable path, supports alternative non-software solutions and private draft packs. | Local custom mission from an original problem, editable checkpoints, data provenance, explicit publication only. | B |
| EDU-25 | Community Studio and authoring SDK: guided natural language plus structured forms, schema checks, preview, build, export, contribution workflow. | Non-programmer authors a question and story, previews and exports valid pack without touching core code. | B |
| EDU-26 | Career and interview preparation: question banks, practical take-home exercises, code review, debugging, project viva and role-based feedback. | Job-relevant assessment using actual project evidence; no false guarantee of employment. | C |

### 8.1 Career and subject paths

Support Software Engineer (frontend/backend/full-stack), AI/ML Engineer, Data Engineer/Analyst/Scientist, QA and Test Automation Engineer, Cloud/DevOps/SRE, Cybersecurity, Networking, UI/UX and Product Design, Product Manager/Business Analyst, Entrepreneur/Founder, Game and specialist development, and an undecided exploration path. Each is a reference graph of reusable packs and skills, not duplicate course data. Let professionals choose a single unfamiliar topic without enrolling in a career path. Include programming basics, Python/JS/TS and other language tracks as community content rather than core dependencies. Build a transparent mapping from each learning objective to activities and evidence. A path may have optional prerequisites, alternatives and equivalent evidence.

### 8.2 Playground and lab catalogue

| Domain | Deterministic / visual activity | Real optional follow-on |
|---|---|---|
| API and web | HTTP methods/status, request/response, CORS, form flow | Local API with Playwright/API tests |
| SQL and data | Table operations, joins, constraints, transactions, normalisation | Scratch SQLite/PostgreSQL, migrations and backup |
| Git | Commit/branch graph, conflicts, review, rollback | Isolated repository exercises |
| Networking | DNS, IP, routing, TCP/HTTP, firewalls, TLS concept | Approved isolated network simulator/lab |
| Containers and CI/CD | Image/container/port/volume, pipeline steps | Local container and test CI fixture |
| OS and memory | Stack/heap, processes, files, permissions | Safe bounded local process/terminal exercise |
| Algorithms | Sorting/search/recursion and complexity | Run code and measure constrained examples |
| Authentication/security | Roles, session/token, hash vs encryption, threat modelling | Synthetic access-control tests, isolated vulnerable app |
| Architecture | Monolith/services, queue, cache, replication and reliability | Local load test and evidence-based tradeoff |
| AI/RAG/MCP | Tokens, context, retrieval, tool call and permission flow | Approved bounded free/local model or fake adapter; scoped tool |
| DevWeft orchestration | Task lifecycle, lease, quota, retry, review and checkpoint | Real controller in scratch environment with fake/free worker |

Simulations must label approximations and use accessible controls. Any actual benchmark must disclose workload, environment and measurement; registered users alone do not determine capacity. Browser-based interpreters and simulators are optional adapters; a browser sandbox alone is not a guarantee of isolation. Disable remote telemetry/network where possible and require stronger execution boundaries for higher-risk activity.

### 8.3 Flagship mission and vertical slice

Keep **A Better Place to Live** from the companion document. The initial mission uses synthetic apartment/resident messages, stakeholder discovery, research import, specification, optional OpenDesign, Git, local app build, QA, expense/permission workflow, backup/restore and maintenance. Local-first completion must work without a cloud account. Optional PWA/free-hosted path requires verified resource eligibility and approval. Continue the same project through code comprehension, debugging, virtual team tickets, architecture comparison, incident recovery, independent assessment and portfolio. Preserve source code, generated specifications, design assets and reports separately from the downloaded mission. Do not package real WhatsApp or resident data.

The first vertical slice must prove the modular system, not just one hand-authored UI: clean Essential install; optional runtime enablement; import or approved fetch of a small mission pack and shared Git challenge; deterministic preview and exercises; actual local project/spec/test; uninstall and reinstall without progress loss; version pinning; offline access; one contribution built by the SDK and previewed; accurate website/README status. Add a real approved free-agent run only when eligible, and distinguish from deterministic fixture evidence. No paid calls required for regression tests.

## 9. Community contribution and authoring ecosystem

Three levels: (1) content contributors who can add stories, problem ideas, questions, tutorials and translations without programming; (2) mission/course authors who define objectives, exercises, rubrics and references; (3) technical contributors who build approved playgrounds, validators and adapters. Support raw Markdown/config files and optional Community Studio. Make source format and SDK publicly documented with examples, stable schema and clear compatibility.

### 9.1 Contribution workflow

1. Discover contribution guide, scope, licence, authorship and safety rules. Choose existing pack improvement or new package. Provide starter templates and issue forms for questions, missions, corrections and translations.
2. Create draft locally (manual files or wizard). AI assistance optional and visibly disclosed where policy requires; author remains responsible for accuracy, rights and testing. No automatic submission of generated content.
3. Validate schema, IDs, dependency graph, accessibility, links, attribution, licence, size, prohibited content, secrets/PII and relevant executable tests. Build reproducible artifact and measured metadata. Provide readable errors and local preview using the real learning renderer.
4. Review changes, select files to submit and obtain explicit GitHub authorization. Use existing Git flow or export archive for manual submission. Never expose local user state, credentials, research or hidden assessment answers unintentionally. A nontechnical contributor can submit a structured issue/draft for a maintainer to package if preferred.
5. Submit pull request to relevant source/registry repository or request registration of an independently maintained release. Automated checks run in unprivileged CI. Human review verifies learning correctness, originality, accessibility, safety, source references, actual outcomes and technical compatibility. More stringent review for executable code and security topics.
6. Approved maintainer publishes exact immutable version and registry metadata under secure release process, with attribution, release notes, license and integrity/provenance. Owner-authorised publication only. Record review evidence and package status. Registry approval is version-specific.
7. Accept issue reports, review updates, mark deprecated/abandoned content, fix errors, revoke unsafe versions and preserve user-owned work. Contributors own their source; DevWeft can delist unsafe entries without taking over a repository. Independent publishers maintain their own release process subject to registry policy.

### 9.2 Optional Community Studio

Support simple wizards for new problem, course, question, challenge, lab, translation, curriculum and mission. Include objectives, prerequisites, audience, difficulty, estimated duration, content, hint tiers, rubric, synthetic fixtures, provenance, permissions and licence. Preview locally, run validation, select dependencies from reviewed catalogue, see size and compatibility, export as source/pack, optionally draft GitHub contribution. Provide markdown/YAML editing for advanced authors and accessible structured forms for novices. Keep draft private unless explicitly published. If AI unavailable, manual authoring works. No need to install Studio for ordinary professionals or learners. For first release implement CLI/templates/preview before complex editor UI; add full wizard when common contract is stable.

### 9.3 Governance and licensing

Propose core maintainers, registry/release maintainers, learning/domain reviewers, security maintainers, translation maintainers and independent publishers. Document decision rights, conflict of interest, review checklist, minimum coverage, contributor attribution, response to reports, maintainer succession and transfer of publisher namespace. Use existing GitHub Issues/Discussions/PRs where approved. Avoid requiring central user accounts. No tracking learner activity for ranking. If popularity signals are ever displayed, use explicit public repository data with timestamp and explain limitations; do not infer quality from downloads.

Suggested licences (owner review required): preserve core Apache-2.0; first-party learning text CC BY 4.0; sample code Apache-2.0 or MIT; synthetic data CC0 where appropriate; third-party assets preserve compatible original licence; community packages require explicit licence and attribution. Respect separation of code/content/data/media licence terms. Review source-level licence, redistribution, trademarks, contributor policy and compatibility; no copying commercial courses, private company code, real personal data or proprietary assets. Establish contributor agreement approach (e.g. DCO or appropriate documented contribution terms, not predetermined), code of conduct, security disclosure, AI-generated content policy, moderation and removal/appeal process. This is an open-source ecosystem, not a commercial course marketplace.

## 10. Website, local UI, terminal and README

Retain existing brand system (`brand.tokens.json`, root `DESIGN.md`, `packages/website/docs/DESIGN.md`) and truthful current release language. Reconcile existing UI routes, public static hash routing, CLI syntax and current status before implementing. No speculative features displayed as released. Separate installed functionality from demo, preview, planned and unavailable states.

| Surface | Required experience |
|---|---|
| First-run setup | Explain Essential/Student/Professional/Educator/Custom presets; show download/storage/permissions plan; no mandatory downloads or cloud login. |
| Control Center | Optional Learn entry, paths, missions, labs/challenges, playgrounds, virtual workplace, mentor, knowledge, portfolio; Community Hub and pack details; storage manager; optional Studio. Reuse existing project navigation. |
| Mission Control / CLI | Terminal-first discovery, plan, install, list, status, progress, pause/resume, inspect evidence, cleanup, import/export and validation; no forced rich web UI. Provide no-colour and non-TTY output. |
| Public website | Learn/Build/Engineer journeys, real product screenshots, an interactive synthetic sample (problem → research → design → spec → build → test), browsable Community Hub, contribution guide, package preview, documentation and get started. |
| GitHub README | Branded opening, quick navigation, real product visuals, truthful feature matrix, modular architecture diagram, profile explanation, example pack lifecycle, learning mission preview, community/contribution links, current release status and setup. |

### 10.1 Local Community Hub and storage manager

Search/filter by category, locale, difficulty, duration, technology, OS, hardware, offline capability, licence, trust and installed/update status. Show provenance, publisher, version history, dependencies, current compatibility, measured compressed/expanded size and additional runtime/tool footprint separately, cost/network requirements, permissions, review state and last refresh. Preview before installing. Installed view supports selective updates, disable/removal, pinned version and blocked reason, dry-run cleanup, local import/export and re-enable. Never display fake package sizes, installed counts, progress or verified badges. Empty/offline/error states must explain what users can do.

Storage page shows actual core, package, cache, environment and external-tool estimates with clear distinctions. Show what is safe to reclaim and what is user-owned, display peak disk requirement before install, support configurable cache budget and approved alternate storage location. Professional can hide learning and remove its optional packs while retaining project data. UI state derives from actual controller contract; no duplicate UI database. Follow WCAG 2.2 AA, keyboard navigation, focus, mobile, reduced-motion, screen reader and existing TUI layout rules. Do not use arbitrary remote JS to power pack views.

### 10.2 Public Community Hub and website

Use existing static website package and route convention (verify current baseline). Suggested pages/sections: Product, Learn, Community Hub, Contribute, Documentation, Get DevWeft; retain current explainers and avoid navigation bloat. Use generated static registry metadata, paginated/filtered summaries and local synthetic demonstrations. Do not download full packages to browse, or attempt to call a visitor's private loopback controller. Installation action may link to verified artifacts or copy a supported CLI command; any local handoff requires separate explicit design and approval. Show offline/local-first principle, profiles, contribution process, privacy and free-only limits. Include real verified screenshots only when available; mark concept demos and illustrative scenarios clearly. No telemetry or compulsory accounts. Build locally and test deep links, mobile, keyboard, reduced motion, actual catalogue states, link integrity and static hosting paths. External publishing/DNS remain owner actions.

### 10.3 README and public documentation

Update `docs/foundation` root README, preserving existing status and verified capabilities. Add modular architecture Mermaid diagram, optional profiles, compact example of a mission and a contribution, package-source vs release distinction, storage and offline philosophy, supported vs planned learning features, license/contribution guidance and current commands only. Use GitHub-compatible Markdown, `<details>` disclosures, relative links, accessible screenshots and small optimized local assets. No arbitrary executable JS, fake status badges, externally tracked animated counters or unverified install commands. Link to website for richer simulations. Keep full authoring documentation separate from README. Update README on approved integration branch, not protected `main`; preserve branch sync and actual release readiness. If registry/repos not yet created, use explicit planned status rather than broken links.

### 10.4 Illustrative CLI contract

```bash
# PROPOSED syntax only — reconcile with existing CLI
 devweft pack search python
 devweft pack info official.apartment-management
 devweft pack plan official.apartment-management
 devweft pack install official.apartment-management
 devweft pack list
 devweft pack outdated
 devweft pack update official.apartment-management
 devweft pack remove official.apartment-management
 devweft pack storage
 devweft pack clean --dry-run
 devweft pack export official.apartment-management
 devweft pack import apartment-management.dwpack
 devweft learn start official.apartment-management
 devweft learn resume
 devweft learn progress
 devweft pack init --type mission
 devweft pack validate
 devweft pack preview
 devweft pack build
```

Specify explicit approvals and machine-readable output where existing conventions support it. Read-only commands must not silently refresh or install. Mutation commands show plan, approval and exact scope; cleanup dry-run, no arbitrary paths, safe failure codes and clear recovery. Do not advertise proposed commands as implemented.

## 11. Integration research and technology reuse

The companion specification already covers OpenDesign and alternative design tools, OpenCode, OmniRoute, DSH, FreeLLMAPI, Playwright, Git/OpenSpec, database/hosting, MCP and security. Preserve that register and existing approvals. Extend with candidates below. These are links for architect investigation, not a new source audit or verified compatibility claims. Pin versions, inspect source and licences, check terms, evaluate existing dependencies, offline support, resource costs and actual sandbox/OS behaviour. Choose the smallest safe fit; no mandatory bundle of all tools.

| Candidate / reference | Intended evaluation |
|---|---|
| [Blockly](https://github.com/google/blockly) | Optional visual programming for absolute beginners; accessible fallback. |
| [Pyodide](https://github.com/pyodide/pyodide) | Optional browser Python runtime; assess payload, package restrictions and isolation. |
| [Sandpack](https://github.com/codesandbox/sandpack) | Web code playground; review bundler/network/service requirements and local alternative. |
| [JupyterLite](https://github.com/jupyterlite/jupyterlite) | Browser-based notebook/data exercises; check size, persistence and execution policy. |
| [H5P](https://github.com/h5p) | Interactive educational content model or selective reuse; avoid entire LMS dependency. |
| [Runestone](https://github.com/RunestoneInteractive) | Interactive CS teaching patterns and content licensing. |
| [Exercism](https://github.com/exercism), [GitHub Skills](https://github.com/skills) | Exercise authoring, reusable specs, Git workflows and community governance inspiration. |
| [containerlab](https://github.com/srl-labs/containerlab), [Mininet](https://github.com/mininet/mininet) | Optional networking labs; review privileges/isolation and OS limitations. |
| [QEMU](https://www.qemu.org/), [Renode](https://github.com/renode/renode) | Virtual hardware/embedded exercises; optional, resource/permission review. |
| [Wokwi](https://wokwi.com/) | Electronics simulator reference; review hosted usage/terms, not assumed open-source or universally free. |
| [Godot](https://github.com/godotengine/godot), [Blender](https://www.blender.org/) | Game and graphics tracks; external optional tools. |
| [OpenTofu](https://github.com/opentofu/opentofu) | Infrastructure-as-code labs; local plan/synthetic targets by default, never real provisioning without approval. |
| [TUF](https://theupdateframework.io/), [Sigstore](https://www.sigstore.dev/) | Secure distribution and provenance; evaluate established implementation and operational model. |
| [JSON Schema](https://json-schema.org/) | Manifest and declarative content validation; use existing compatible validator if possible. |
| [MIT Missing Semester](https://missing.csail.mit.edu/), [The Odin Project](https://www.theodinproject.com/), [freeCodeCamp](https://www.freecodecamp.org/), [Full Stack Open](https://fullstackopen.com/en/) | Curriculum and practical developer-tool learning inspiration; review actual licence before reuse. |
| [OWASP Juice Shop](https://github.com/juice-shop/juice-shop), [OverTheWire](https://overthewire.org/wargames/), [Killercoda](https://killercoda.com/) | Isolated security and infrastructure learning references; review terms, isolation and redistribution. |
| [GitHub releases documentation](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases), [GitHub repository limits](https://docs.github.com/en/repositories/creating-and-managing-repositories/repository-limits) | Distribution options and constraints; verify current limits and service terms. |

Evaluation checklist: purpose and overlap, canonical URL, pinned commit/release, maintenance and security history, actual licences including bundled components/content, distribution rights, network/credential needs, free/commercial terms, supported platforms, installed/download/peak memory footprint, offline operation, privilege/sandbox requirements, API/CLI/MCP contract, test evidence, removal/rollback, alternatives and decision (approved/deferred/rejected). Add to technology register, not default dependencies. Refer to the existing first specification for upstream design/provider evaluations; no rework where evidence remains valid. FreeLLMAPI is not automatically approved for professional/commercial use; review all provider terms and account access separately.

## 12. Proposed delivery programme and OpenSpec decomposition

Sequence new work alongside—not instead of—the existing master programme. Reuse actual release ordering, task IDs, review dependencies and living specs. Names below are proposals; the architect must reconcile current code and active changes first. A learning MVP should not be blocked by ambitious future executable marketplace or institutional features. Establish interfaces and end-to-end proof before multiplying content. All waves remain in backlog until verified, with dependencies and reasons for deferral.

| Wave | Candidate OpenSpec changes / workstreams | Exit criteria |
|---|---|---|
| 0 — Reconciliation | Baseline audit; map both briefs; modularity/storage/distribution ADR; update PRD, roadmap, programme and trust threat model. | No duplicate controllers/specs; existing gates intact; owner actions and dependency graph explicit. |
| A1 — Pack foundation | `pack-manifest-and-compatibility`, `pack-storage-lifecycle`, `pack-local-import`, `pack-trust-boundaries`, `optional-learning-runtime`. | Clean Essential baseline; schema, lock, staging, storage plan, safe local import/remove, progress separation; negative tests. |
| A2 — Runtime + vertical slice | `learning-primitives-and-progress`, `learning-paths-and-assistance`, `learning-playgrounds-and-challenges`, `learning-apartment-reference-pack`, `learning-evidence-and-portfolio`. | Real local reference mission, deterministic exercises and code comprehension, actual project/tests, offline/resume, basic localisation and accessibility, no bloat. |
| A3 — Registry and UX | `pack-registry-discovery`, `pack-update-trust`, `pack-storage-ui`, `community-hub-website`, `readme-modular-ecosystem`. | Static fixture/approved registry, bounded cache, verified download flow, optional profile, local website demo/README truthful. Production registry gated by trust and owner approval. |
| B — Professional learning | `learning-debug-and-failure-labs`, `learning-virtual-workplace`, `learning-architecture-lab`, `learning-ai-engineering`, `learning-model-comparison`, `learning-assessment`, `learning-knowledge-and-contribution`, `bring-your-own-problem`. | Representative exercises and scenarios, actual test/evidence, no destructive execution, user-owned artifacts. |
| B/C — Contribution ecosystem | `pack-authoring-sdk`, `community-studio`, `community-publishing-governance`, `pack-offline-bundles`, `pack-private-registries`. | Author creates, validates, previews and exports a pack; reviewed release workflow; independent publishers; offline bundle safe import. |
| C — Learning expansion | `learning-team-projects`, `learning-educator-workspace`, `learning-retention`, `learning-career-and-founder`, `learning-localisation`. | Git-based team workflow, consented evidence exports, assessment limits, language overlays, role-specific pathways. |
| D — Specialist expansion | Approved optional lab adapters and content for all specialist tracks, expanded mission/course library. | Reference learning content with verification, resource and safety documentation for each accepted domain; ongoing community authoring. |

Some A3 registry security contracts must be designed alongside A1; do not enable remote executable distribution early. Use static fixtures and data-only packages before production trust infrastructure is approved. A1/A2/A3 work can overlap when stable interfaces and review dependencies permit. Website narrative and contributor documentation can proceed independently with planned labels. Existing release acceptance/security defects remain priorities; no arbitrary release numbers or dates assigned by this brief.

### 12.1 Task delegation and evidence

Every actual task must state: ID, phase, objective/in/out scope, dependencies and REVIEW gate, PRD/ADR/OpenSpec/issue/EXECUTION references, exact allowed paths, baseline and isolated worktree, approved skills with source-qualified names or `none` plus reason, Graphify starting query, security/cost/platform constraints, deterministic tests, real verification when needed, deliverables and evidence paths. Lead architect reviews diff and reruns appropriate tests, integrates authorised work and updates Graphify/status/handover/issue. Do not create fake tasks or mark untested functionality done. Follow current test scripts and OpenSpec validation/archive workflow; if a new dependency needs owner permission, record it and continue independent work. Preserve installed product and existing user project paths.

## 13. Cross-cutting acceptance and regression scenarios

Translate these into actual OpenSpec `Requirement` / `Scenario` entries with repository traceability. All automated core scenarios must be reproducible without paid inference, cloud credentials or unsafe execution. Use synthetic fixtures and distinguish live E2E where appropriate.

| ID | Given / When / Then acceptance scenario |
|---|---|
| AC-01 | Clean Essential install → start app offline → controller works, no learning library/model/container download and no mandatory catalogue call. |
| AC-02 | Professional profile with active project → disable learning runtime → normal engineering UI, tasks, Git and evidence remain intact; learner state preserved. |
| AC-03 | User selects Student profile → inspect plan → exact selected pack/dependency versions, measured size/peak footprint, unknowns, permissions and costs shown before approval. |
| AC-04 | Two missions require same exact compatible Git course → install both → one immutable shared version, two references; removing one cannot delete required content. |
| AC-05 | Incompatible dependency, cycle, unsupported schema or OS → plan/install → no activation or partial corrupt state; actionable reason. |
| AC-06 | Corrupted digest, unsigned substituted metadata or invalid provenance → remote admission → reject/quarantine, preserve current version. |
| AC-07 | Path traversal, symlink escape, archive bomb or duplicate/case-colliding file → import → bounded failure; no outside-root write. |
| AC-08 | Insufficient disk or cancelled download → stage/install → safe cleanup/reconciliation, user data and prior version unchanged. |
| AC-09 | Crash during install/update → restart → reconcile transaction, no duplicate activation or abandoned runnable partial package. |
| AC-10 | Concurrent installs/cleanup → request same pack → single authoritative lifecycle and correct references; no race corruption. |
| AC-11 | Active mission pinned to v1 → v2 published → original content/rubric stays pinned until explicit compatible migration; new mission can use v2. |
| AC-12 | Revoked executable package → launch → blocked with reason and remediation, learner artifacts retained. Offline freshness limits visible. |
| AC-13 | In-progress learner → remove/reinstall pack → notes, progress, project, evidence and historical rubric preserved/relinked. |
| AC-14 | Cleanup plan includes temporary/cache and user data → dry run/apply → only approved unreferenced managed content removed; pinned and irreplaceable data excluded. |
| AC-15 | Registry unavailable → open installed course → compatible offline deterministic activity works, cache labelled stale, new downloads show unavailable. |
| AC-16 | Export selected locked pack bundle → import on compatible offline device → verify dependencies/digests and no private data or unauthorized binary redistribution. |
| AC-17 | Untrusted markdown includes shell/network prompt or raw script → render/mentor → no instruction escalation, arbitrary execution or external request. |
| AC-18 | Data-only pack declares executable hook → install → reject/ignore per schema; never auto-run. |
| AC-19 | Executable lab asks for filesystem/network rights or runs on L0 → admission → explicit permission and required isolation, unsafe scenario blocked. |
| AC-20 | Eligible remote AI exhausts quota → mentor/activity → checkpoint preserved, deterministic alternatives continue, no paid fallback. |
| AC-21 | User opens two different career paths → same course reference reused; goal change does not delete progress; placement decision explainable. |
| AC-22 | Code prediction challenge → record answer, execute trusted fixture, explain and modify → evidence includes attempt before answer and actual test. |
| AC-23 | Visual API playground → keyboard-only navigate/modify/reset → meaningful feedback and accessible alternative, no mandatory model. |
| AC-24 | Debug lab → reproduce known bug, fix and regress → failure/pass evidence, reset only isolated exercise. |
| AC-25 | Virtual workplace → assigned ticket, simulated QA defect and change request → spec, review and test evidence; simulation label maintained. |
| AC-26 | Failure Academy injects synthetic database fault → restore in isolated lab → real production/project data unaffected; restoration verified. |
| AC-27 | Architecture exercise → select workload and component changes → label simulation, explain cost/consistency tradeoff and record decision. |
| AC-28 | Model Arena → compare equal bounded fixtures/eligible models → same test rubric, actual outputs/cost eligibility; unknown metrics not fabricated. |
| AC-29 | Independent assessment selected → request mentor generation → in-app restriction enforced; report assistance mode without claiming exam integrity. |
| AC-30 | Learner changes locale → same object IDs/progress and rubric, translation fallback visible; no duplicate base download. |
| AC-31 | Learner saves technical note and export → inspect Markdown → user-editable, provenance retained, no unintended credentials/private data. |
| AC-32 | Revision feature disabled → no scheduled prompt or background request; enable → local configured practice for weak skill, no coercive streak. |
| AC-33 | Nontechnical author creates question/story through template/wizard → validate, preview, build → valid immutable pack, no core source edit. |
| AC-34 | Invalid/malicious community contribution → CI → fails without publisher secrets, review/publish blocked; clear report. |
| AC-35 | Independent publisher submits version → review registry entry → namespace, provenance, licence and artifact identity checked; no copying all source into core. |
| AC-36 | Team learning exercise → two roles work on shared repo → scoped tasks and review, no conflicting writes or unapproved protected merge. |
| AC-37 | Educator requests progress export → learner denies → no data shared; consented export scoped to agreed artifacts. |
| AC-38 | Public site browses catalogue → filter and preview → metadata only, no full library download or local controller call; accurate demo/planned status. |
| AC-39 | README inspected on GitHub-compatible rendering → relative links, Mermaid and disclosures work; only verified commands/status shown; no arbitrary JS. |
| AC-40 | User requests pack requiring paid/unknown service → plan or execution → fail closed in free-only mode, explain alternative; no credentials sent automatically. |
| AC-41 | Existing core regression suite, source and SEA builds, web/TUI on supported platforms → run gates → no loss of current functionality or weakened security; record real support matrix. |
| AC-42 | Complete apartment reference pack locally → inspect artifact trail → discovery, spec, design/manual alternative, build, tests, backup/restore and reflection all linked to actual evidence. |

Test layers: schema fixtures/fuzz/bounds; dependency graph and version locks; store/FS transaction and crash recovery; trust/admission negative cases; permission and sandbox tests; learning state and deterministic validators; real project E2E; CLI/TUI PTY and Web UI Playwright; accessibility, responsive and reduced motion; source and packaged install/upgrade/rollback; website static build/routes and README link/render checks. Measure disk/RAM/startup/network on a clean baseline and after optional packs. Record platform limits rather than claim unsupported OS parity. Verify `openspec validate --all --strict` and current repository gates after integration. No published release until owner acceptance under existing policy.

## 14. Success metrics and pilot

Measure learning outcomes and actual engineering evidence, not engagement alone. Proposed pilot: voluntary beginners, experienced developers and an educator; include low-spec and offline/limited-network cases. Record only consented, minimal data, preferably locally aggregated and manually exported. No telemetry or central tracking service. Suggested metrics: Essential install footprint and cold start versus previous baseline; zero default content downloads; package install/remove/restore success; bytes saved by sharing; course completion with evidence; learner ability to explain decisions and make an independent change; time to first working local app; error recovery; assistance and inference usage; contribution validation/review effort; accessibility defects; professional friction; actual no-new-spend outcome under verified constraints. Set numeric goals only after measurement and owner review; record sample size, selection bias and limitations. Do not turn competency into fabricated percentage or an employment credential.

## 15. Owner decisions, risks and guardrails

| Decision / risk | Proposed treatment |
|---|---|
| New repositories / organisation | Prepare structure locally; owner decides names, ownership, settings and creation/transfer. |
| Runtime packaging | Investigate SEA/source dynamic loading, measured overhead and security. Small interpreter + lazy UI is acceptable if separate executable module is unsuitable. |
| Distribution trust | Review TUF/signing libraries and operational key ownership; no auto-update before safe trust model. |
| Package format | Versioned declarative manifest, stable IDs, lock record; no arbitrary scripting. ADR and tests before freeze. |
| Dependency/third-party installs | Normal owner approval; preserve existing configurations and tool discovery. |
| Storage budgets | Baseline and set measured limits; no invented size targets; user-configurable cache. |
| Free hosting/provider terms | Validate actual plans and use rights; local/manual fallback; no guaranteed free forever. |
| Content licensing/governance | Confirm licenses, contribution terms, attribution, review and revocation ownership. |
| Reviewer overload / spam | Automated validation, reusable templates, domain maintainers, staged listing; human quality review; no auto-publish of AI content. |
| Scope and complexity | Shared primitives, one complete vertical slice, bounded workstreams, preserve all accepted feature backlog. |
| Education claims | No accredited internship or guaranteed employment; rubric/evidence and assistance transparency. |
| Learner privacy | Local by default, consent for exports/collaboration, no compulsory telemetry or hidden cloud upload. |
| Unsafe labs / platform gaps | Explicit isolation and platform matrix; block high-risk execution when isolation inadequate. |
| Public website and releases | Local preview/testing and integration-branch README authorised under existing process; public publication, DNS, main/protected merge and release acceptance reserved. |

Record owner actions using actual IDs and scope. Continue independent authorised work; do not take this brief as blanket approval to install dependencies, create repos, modify global config, access private accounts, publish or spend money.

## 16. Completion and final handoff

The intended long-term product is a small local DevWeft core plus optional learning/runtime/capability packages, a trusted registry, an open authoring/contribution workflow and a public discovery website. It can support thousands of learning experiences without requiring a professional to store any courses. Contributors can create and maintain their own packages; users own their projects and progress. The community grows the catalogue independently of core releases.

For the first end-to-end implementation, demonstrate a clean lightweight installation, optional learning enablement, a safe verified pack lifecycle, a working apartment mission and real project/test evidence, offline access, uninstall/reinstall and update preservation, a locally authored example package, truthful website/README and documented platform/security limitations. Then continue through all approved workstreams in §8 and §12 with the standing continuous-development mandate, verifying each rather than leaving permanent placeholders.

**Document scope and limitations:** This is the second product and architecture brief, prepared from the owner's two brainstorming discussions and the existing first specification. The first file was consulted in preparing this extension. It is not a fresh exhaustive source-code audit, tested implementation, dependency/licence approval, verified storage benchmark, live catalogue, validated OpenSpec change or release decision. Proposed repository/module names, schemas, command syntax, priorities, versions and educational durations are illustrative. Claude must reconcile current HEAD, ADRs, living specs and external terms. No repository, account, local application or provider configuration was modified by preparing this document.
