# Proposal

## Why

DW-016 requires DevWeft to detect the device (CPU, RAM, GPU and VRAM, disk, tools) and to recommend an environment and a level of concurrency. It must ask before installing anything. DW-018 requires local model recommendations with fit estimates, runtime compatibility, quantisation and context overhead, and tool capability, with installation only on approval. Students on low-end hardware are a target group (ADR-023). Nothing yet specifies these behaviours.

## What Changes

- **device-profile:**
  - Detects OS and architecture, CPU cores, total and free RAM, GPU vendor, model and VRAM where it can be read, free disk on the data root, and installed tools (git, gh, node, container runtimes, local model runtimes).
  - Detection is read-only. It runs no installer and makes no network call.
  - Every value has a source and a confidence. "Unknown" is a valid answer, never a guess shown as fact.
  - From the profile and the configured caps, DevWeft recommends the worker concurrency and the sandbox level. It is a recommendation the user can override within the hard caps.
  - Any install (database, container runtime, emulator, browser engine, model runtime or model) is offered with its size and source, and runs only after the user agrees.
- **local-models:**
  - For each candidate local model (from the catalogue, with the runtime noted), DevWeft estimates the memory needed: weights at the chosen quantisation plus the KV cache for the requested context.
  - The estimate is compared with free VRAM and RAM and gives one of three fits: `fits-gpu`, `fits-cpu-slow` or `does-not-fit`. The estimate is shown, not hidden.
  - Runtime compatibility and tool-call support are shown from catalogue data.
  - A recommended model still has to pass `eligible()` for its role. A local model never bypasses the eligibility reasons (for example no tool calls, context too small).
  - Downloading a model or runtime needs approval, and shows size and licence.

## Capabilities

### New Capabilities

- `device-profile`: detection, sources and confidence, concurrency and sandbox recommendation, the install-consent rule.
- `local-models`: the fit estimate, compatibility and tool capability display, eligibility interaction, download consent.

### Modified Capabilities

- (none)

## Shared contracts

Owned here:

- `DeviceProfile.read() -> { os, arch, cpu: { cores }, ram: { totalMb, freeMb }, gpus: [{ vendor, model, vramMb? }], disk: { dataRootFreeMb }, tools: [{ name, version?, path }], readings: [{ field, source, confidence: measured|reported|unknown }] }`.
- `recommendConcurrency(profile, caps) -> { workers, level: L0|L1|L2, reasons: string[] }`. The result never exceeds the caps.
- `estimateFit({ paramsB, quantBits, contextTokens, layers?, kvBytesPerToken? }, profile) -> { requiredMb, fit: fits-gpu|fits-cpu-slow|does-not-fit, assumptions: string[] }`.

Consumed:

- `eligible()` and catalogue data (capabilities `provider-eligibility` and `provider-catalogue`).
- `SandboxBackend.levels()` (capability `worker-sandbox`).
- `Config.get()`, `Platform.paths()` and `registerDoctorCheck()`.
- The install-consent offers of `browser-manager`.

## Impact

- Future `Device` and `LocalModels` modules. Detection uses OS facilities and the user's installed tools (for example `nvidia-smi` if present), with no new dependency. The detection method per OS is an open question for design.
- M0: documentation only.

## Traceability

- PRD: DW-016, DW-018, DW-002 (OS support), DW-021 (students on modest hardware).
- ADRs: ADR-023 (OS matrix, low-end hardware), ADR-021 (local models and eligibility), ADR-022 (levels), ADR-032 (data roots).
- GitHub issue: #13.
- EXECUTION.md scenarios: 4 (free-only single-model operation), 5 (resource caps).

## Out of scope

Running or serving models, which the user's runtime does. Benchmarking model quality. Choosing the model runtime vendor.

## Owner approval required

None.

## Acceptance criteria

1. Detection scenarios: each field measured, an unreadable GPU reported as `unknown` and not as zero, no network call, no install.
2. The recommendation never exceeds the configured caps; low RAM lowers the worker count; an unavailable L1 is reflected in the recommended level.
3. Fit scenarios: worked numeric examples for `fits-gpu`, `fits-cpu-slow` and `does-not-fit`, with assumptions listed; a model lacking tool calls is still ineligible for the worker role.
4. Every install or download asks first and shows size, source and licence; declining changes nothing.
5. The contracts appear verbatim in design.md, with the fit formula.
6. `openspec validate device-local-models --strict` passes.
