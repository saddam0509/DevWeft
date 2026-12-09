# local-models Specification

## Purpose
Defines the local-model memory-fit estimate against free VRAM and RAM, what is shown with each candidate model, and how a recommendation interacts with eligibility and download consent (DW-018, ADR-021).

## Requirements

### Requirement: Fit estimate uses weights plus KV cache plus stated overhead

The system SHALL estimate required memory as weights at the chosen quantisation, plus KV cache for the requested context, plus a stated runtime overhead, and SHALL show that estimate. (DW-018, DW-021)

#### Scenario: Worked fits-gpu example

- **WHEN** estimating a 7B-parameter model at 4 bits with 8192 context tokens and 0.5 MB per token against a profile with 16384 MB free VRAM
- **THEN** requiredMb is 8192 (3500 weights + 4096 KV cache + 596 overhead) and the fit is fits-gpu

#### Scenario: Worked fits-cpu-slow example

- **WHEN** estimating the same model against a profile with 2896 MB free VRAM and 8192 MB free RAM
- **THEN** requiredMb is 8192 and the fit is fits-cpu-slow, because it exceeds free VRAM but fits free RAM

#### Scenario: Worked does-not-fit example

- **WHEN** estimating a 70B-parameter model at 8 bits with 32768 context tokens and 1.0 MB per token against 16384 MB free VRAM and 32768 MB free RAM
- **THEN** requiredMb is 104192 and the fit is does-not-fit

### Requirement: Fit class compares required memory with free VRAM then free RAM

The fit SHALL be fits-gpu when requiredMb is at most free VRAM, fits-cpu-slow when it exceeds free VRAM but is at most free RAM, and does-not-fit otherwise. (DW-018, ADR-023)

#### Scenario: Exact VRAM boundary fits the GPU

- **WHEN** requiredMb equals free VRAM exactly
- **THEN** the fit is fits-gpu

#### Scenario: GPU unreadable cannot claim fits-gpu

- **WHEN** the profile has no readable VRAM and requiredMb fits free RAM
- **THEN** the fit is fits-cpu-slow, never fits-gpu from an unknown VRAM value

### Requirement: Unknown layers or KV size use a conservative default, listed as an assumption

When layers or kvBytesPerToken are unknown, the estimate SHALL use the stated conservative default and SHALL list that substitution in assumptions. (DW-018)

#### Scenario: kvBytesPerToken unknown uses the default

- **WHEN** an estimate omits kvBytesPerToken for a model with unknown layers
- **THEN** requiredMb is computed with the default of 0.5 MB per token and assumptions states that the default was used because the value is unknown

### Requirement: Runtime compatibility and tool-call support come from catalogue data

Each candidate SHALL show its runtime compatibility and tool-call support from provider-catalogue data, and a missing value SHALL be shown as unknown, never as supported. (DW-018, ADR-021)

#### Scenario: Tool support absent from catalogue data

- **WHEN** the catalogue entry for a candidate has no tool-call support value
- **THEN** the candidate is displayed with tool support unknown, not as supporting tool calls

### Requirement: A recommendation never bypasses eligibility

A recommended local model SHALL be offered for a role only when eligible() from provider-eligibility admits it for that role, and an ineligible model SHALL stay ineligible whatever its fit. (DW-018, ADR-021)

#### Scenario: Fit without tool calls is still ineligible for the worker role

- **WHEN** a candidate fits the GPU but catalogue data shows no tool-call support and the role is worker
- **THEN** the model is not eligible for the worker role and the eligibility reason is shown alongside the fit

#### Scenario: Fit with a too-small context is still ineligible

- **WHEN** a candidate fits the GPU but its context is below the role minimum
- **THEN** the model is ineligible for that role with the context reason shown, despite the fits-gpu estimate

### Requirement: Downloading a model or runtime needs approval showing size and licence

Downloading a local model or runtime SHALL require user approval, and the offer SHALL show size and licence, with an unknown value stated as unknown. (DW-018, DW-016)

#### Scenario: Declining a model download changes nothing

- **WHEN** a model download is offered with its size and licence and the user declines
- **THEN** nothing is downloaded and the model remains not installed

#### Scenario: Agreeing to a download shows the agreed size and licence

- **WHEN** the user agrees to a model download offered with size and licence
- **THEN** only that model is downloaded, and its recorded size and licence match the offer

### Requirement: A does-not-fit model is shown as such and never recommended to run locally

A model whose fit is does-not-fit SHALL be displayed with that fit and its requiredMb, and SHALL NOT be recommended for local execution on this device. (DW-018, DW-021)

#### Scenario: Oversized model is displayed, not recommended

- **WHEN** the estimate for a candidate is does-not-fit against the fixture profile
- **THEN** the candidate is shown with requiredMb and does-not-fit, and no local-run recommendation is made for it
