# Design: M6-02 local model fit

## Decisions

1. **Fit formula** (from the archived `device-local-models` design, settled with
   OWASP-style abuse cases in mind): `requiredMb = weightsMb + kvMb + overheadMb`,
   `weightsMb = paramsB × 1e9 × quantBits / 8 / 1e6`, `kvMb = contextTokens ×
   kvBytesPerToken / 1e6`. Inputs are validated as finite, non-negative numbers
   (the catalogue is untrusted third-party JSON); invalid input throws
   `LocalModelInputError` rather than producing a plausible-looking fit. A zero
   `paramsB` is refused: a model with no stated parameters has no honest estimate.
2. **Conservative defaults, listed as assumptions** (named constants exported for
   tests): `DEFAULT_KV_BYTES_PER_TOKEN = 500_000` (0.5 MB/token),
   `DEFAULT_OVERHEAD_MB = 596`. When `kvBytesPerToken` is absent the default is
   used and the substitution is named in `assumptions`; a stated
   `kvBytesPerToken` is honoured as given, as in the spec's worked examples.
   The overhead default is assumed unless the caller states one, and is then
   listed too. Weights are never derived from a name: a missing `paramsB`
   cannot be estimated.
   **Spec arithmetic discrepancy (flagged for the architect):** the living spec
   and the archived design both state the does-not-fit worked example as
   `104192 = 70000 + 32768 + 596`, but those components sum to 103364. The
   596 MB overhead is pinned by the fits-gpu example's own parenthetical
   (3500 + 4096 + 596 = 8192), so no consistent formula yields 104192; the
   module returns the arithmetic sum (103364) with the same `does-not-fit`
   class, and the tests pin the components. The living spec text needs an
   architect correction; workers do not edit `openspec/specs/`.
3. **Fit class (ADR-023)**: `fits-gpu` iff requiredMb ≤ free VRAM and VRAM is
   readable; else `fits-cpu-slow` iff requiredMb ≤ free RAM; else `does-not-fit`.
   Exact-boundary equality fits (the worked example 2 sits on the free-RAM
   boundary). Neither probe value is ever invented: `freeVramMb: null` means
   unreadable and can never yield `fits-gpu`.
4. **Injectable probe**: `DeviceProbe { freeRamMb(): number | undefined;
   freeVramMb(): number | undefined }` (both may be synchronous or return a
   promise). `UNKNOWN_DEVICE_PROBE` executes nothing — it reports free RAM from
   `node:os` freemem when available and VRAM unreadable. No GPU tool is executed
   by this module by default; a future device-profile task supplies its probe.
5. **Catalogue reads** come only through the public `index.ts` of `models/` and
   `catalogue/`. Entries are loose `Record<string, unknown>` data; the module
   reads only defined camelCase leaf fields (`tool_call`, `limit.context`,
   `runtime`, `licence`/`license`, `downloadSizeMb`, `paramsB`, `quantBits`,
   `layers`, `kvBytesPerToken`) and treats anything else — absent, wrong-typed,
   snake_case — as unknown, never as supported. Rows are joined by exact
   `provider/model` key; when a caller supplies both a `Candidate` and a snapshot
   row for the same key, the candidate's entry wins (it is the eligibility
   source of truth, e.g. after overlay overrides).
6. **Recommendations never bypass eligibility** (ADR-021): `recommendLocalModels`
   runs the existing `eligible()` for every candidate and returns
   `recommendedForRole` only when the fit is not `does-not-fit` AND `eligible()`
   admits the candidate for the requested role. Fit and eligibility reasons are
   shown side by side on every candidate; a `does-not-fit` candidate is never
   recommended for local execution on this device.
7. **Download offer** (`downloadOffer`): a pure object `{ kind, provider, model,
   sizeMb, licence, needsApproval: true }`. Size is `downloadSizeMb` when the
   catalogue states it, else the weights-only download size (weights + 4% per-file
   overhead — deliberately NOT the KV cache, which is not downloaded), else
   unknown. Licence is `unknown` when the catalogue states none. The function
   performs no I/O: declining changes nothing because nothing has happened, and
   agreeing cannot be expressed until a later task owns downloads; the offer's
   recorded fields are stated so a future downloader can record exactly what was
   agreed (third-party-transparency keeps its consent prompt text).

## Scenario coverage (living spec, 13 scenarios)

| Scenario | Test |
|---|---|
| Worked fits-gpu example | `fit.test.ts` — "worked fits-gpu example: 8192 MB required against 16384 MB free VRAM" |
| Worked fits-cpu-slow example | `fit.test.ts` — "worked fits-cpu-slow example: requiredMb exceeds free VRAM but fits free RAM" |
| Worked does-not-fit example | `fit.test.ts` — "worked does-not-fit example: components 70000 + 32768 + 596 exceed 16384 MB VRAM and 32768 MB RAM" (total 103364; spec text's 104192 is an arithmetic slip — see decision 2) |
| Exact VRAM boundary fits the GPU | `fit.test.ts` — "exact VRAM boundary fits the GPU" |
| GPU unreadable cannot claim fits-gpu | `fit.test.ts` — "unreadable VRAM cannot claim fits-gpu even when free RAM suffices"; probe test pins `UNKNOWN_DEVICE_PROBE` VRAM unreadable |
| kvBytesPerToken unknown uses the default | `fit.test.ts` — "kvBytesPerToken unknown uses the conservative default and lists it as an assumption" |
| Tool support absent from catalogue data | `catalogue.test.ts` — "tool-call support absent from the catalogue entry is shown as unknown, never as supported" |
| Fit without tool calls is still ineligible for the worker role | `recommend.test.ts` — "a fitting GPU model with no tool-call support stays ineligible for the worker role, with the reason beside the fit" |
| Fit with a too-small context is still ineligible | `recommend.test.ts` — "a fitting GPU model with a too-small context stays ineligible with the context reason, despite the fit" |
| Declining a model download changes nothing | `catalogue.test.ts` — "a download offer never downloads: declining and agreeing both change nothing" |
| Agreeing to a download shows the agreed size and licence | `catalogue.test.ts` — "a download offer shows the catalogue size and licence, with unknowns stated"; "agreeing to a download records exactly the offered size and licence (nothing is downloaded here)" |
| Oversized model is displayed, not recommended | `recommend.test.ts` — "a does-not-fit model is shown with requiredMb and never recommended locally" |

Deferred by design (named here, per acceptance): the agreeing-download scenario's
actual download and the device-profile detection fields (probe implementation
beyond `UNKNOWN_DEVICE_PROBE`) belong to later tasks that own the downloader and
the device profile; this task ships the offer object and the probe port only.

## Open questions settled

- Overhead default: 596 MB flat, from the archived design table (no per-vendor
  measurement in scope).
- KV default trigger: absent `kvBytesPerToken` only; a stated value is honoured
  (the worked does-not-fit example states 1.0 MB/token without a layer count).
- Worked does-not-fit total: the spec states 104192; the stated components sum
  to 103364. The module returns the sum and flags the text (decision 2); the
  architect should correct the living spec.
- Download size: catalogue-stated `downloadSizeMb` wins; weights-derived size is
  the proven fallback; KV cache is never part of a download size.

- Architect review: pure module; no GPU tool is run, no I/O, no download. The estimate is weights plus KV (0.5 MB per token by default, recorded as an assumption) plus overhead. Recommendations go through eligible(). Accepted as written.
