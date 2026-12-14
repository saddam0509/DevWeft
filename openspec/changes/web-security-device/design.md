# Design

## Context

Verified against source (R-N05 orientation):

- **Remote access**: `POST /v1/remote/pairing` (local scope, loopback Host) mints a 12-byte code, 5 min TTL (`PAIRING_TTL_MS`), returns `{code, expiresAt}`, redactor-registers the secret; `GET /v1/remote/access` (local) returns `{enabled, allowedHosts, sessions:[{idHash, createdAt, expiresAt}]}` — hashes only; `POST /v1/remote/revoke` (local) takes `{idHash}` or `{all:true}`. Remote mode is on only when serve was started with hosts; the listener always stays loopback.
- **Device**: `GET /v1/device` (read scope) returns the profile as sourced `Reading{value, source, confidence}` records (`value:null` ⇒ unknown), `gpusList` (vendor/model/`vramMb?`), `maxWorkers`, `recommendation{workers, reasons}`, `sandbox{level, label, reasons}`, `running`. The live probe reports `gpus: []` today (GPU/VRAM fields belong to a later task) — the view must render unknown honestly, never invent.
- **Local models**: `recommendLocalModels(candidates, {probe, role})` is pure and returns fit (fits-gpu / fits-cpu-slow / does-not-fit + `requiredMb`), eligibility reasons, `recommendedForRole`, and a `downloadOffer` with `needsApproval: true`. No HTTP route exists. `buildLocalCandidate` needs a `FitInput{paramsB, quantBits, contextTokens}` the catalogue snapshot rows (models.dev-shaped entries) do not carry — today only tests supply them.
- **Config policy**: `spendPolicy` (enum `budget|free-only`, default `free-only`), `approvalMode` (enum `auto|manual`, default `manual`) live in `config/schema.ts` and are read serve-side via `config.get(...)`. No web route exposes them; the doctor report and device snapshot carry sandbox level only.
- **Shell**: Settings is one live SectionId (`settings`) under the settings area; views render as tabs inside the area elsewhere (approvals under Tasks & reviews). The existing device summary line in Settings comes from discovery and stays.

## Goals / Non-Goals

**Goals:**

- Security, Device and Local models surfaces inside Settings › tabs, backed only by existing routes plus one new read-only route.
- The pairing code has a hard lifecycle: shown once, countdown to expiry, removed from the DOM at expiry/close/unmount, never logged, never in storage, never in the URL.
- Unknown values render `--` (device) or explicit unknown states (local models); a does-not-fit or ineligible model is never shown as recommended.
- Every control labelled, keyboard-operable, visible focus; failure states explicit (loading, empty, not-admitted, unreachable, envelope) with retry where meaningful.

**Non-Goals:**

- Enabling remote mode from the UI; redeeming codes in the browser; installing/downloading models; editing config; streaming device samples; new SectionIds or navigation areas.

## Decisions

### D1. Tabs inside the Settings section, no new SectionId

**Decision:** `SettingsView` gains a tab list (General / Security / Device / Local models) rendered inline in `settings-view.tsx`. Reasons: the task brief says "wiring in the Settings area"; areas already group sections as tabs; a new SectionId would ripple through `sections.ts`, palette labels and `SECTION_IDS ⊆ LIVE_SECTION_IDS` tests for no user gain. The delta spec is ADDED requirements on the existing `web-ui` capability.

**Superseded (R-N05 review, REVIEW 8f79d299):** the architect requires ONE tab strip. Security, Device and Local models are real Settings-area sections in `sections.ts` (`setup, settings, security, device, local, about` — 21 sections), shown by the shell's area tab strip with eyebrows `SETTINGS / SECURITY` etc.; the in-section strip is removed and `main.tsx` mounts the three views directly. The pairing panel keeps its hairline border with space-token inner padding, Device Refresh is content-width left-aligned, and the local-models seam lists only `access: 'local'` candidates, excluding gateway-route candidates by their builder markers.

### D2. Pairing-code lifecycle lives in a pure model + a countdown tick

**Decision:** A pure `security-model.ts` owns parsing (`parseRemoteAccess`, `parsePairingIssued`), the 403/not-admitted mapping (`securityFailure`), countdown formatting (`pairingCountdownLabel`), and a `pairingCodeVisible(code, nowMs)` predicate. The view holds the code in React state only, starts a 1 s interval on issue, and clears state (DOM removal) when `now >= expiresAt`, on explicit Close, and on unmount. Expiry also refetches access state so the sessions list is fresh. The server remains the authority: an expired code is refused at redemption regardless of the UI.

**Alternatives considered:** (a) Letting the code persist until navigation — rejected: the brief requires removal at expiry/close, and a lingering secret in the DOM is exactly what ADR-027's redactor discipline avoids. (b) Server poll for expiry — rejected: `expiresAt` is returned at issuance; the countdown is local arithmetic, no extra route needed.

### D3. Revoke is confirm-gated, one request, hash-addressed

**Decision:** Each session row shows a short hash prefix (`idHash.slice(0,12)`, matching the server's own event payloads) and an expiry time. Revoke opens an inline confirmation naming that prefix; confirming sends exactly one `POST /v1/remote/revoke {idHash}` and refetches access state; failure shows the server message verbatim and keeps the row. While a revoke is in flight its control is disabled (mirrors the plugin-approval single-flight pattern). The full hash is never rendered as a copyable secret — it is already a hash, but the prefix is enough to identify the row.

### D4. Policy summary is read-only and assembled from existing seams

**Decision:** The summary shows: remote mode (from `/v1/remote/access` — off by default, never public), spend policy (`free-only`/`budget` from config), sandbox level (device snapshot `sandbox.label` + reasons), approval default (`approvalMode`). The first three have routes today (`remote/access`, `device`); spend/approval need one read-only value from serve. The new local-models seam (D5) answers alongside a `policy{spendPolicy, approvalMode}` block, since both are per-request config reads over the same loopback admission — one route, one seam, no new config endpoint. Values the server cannot supply render `--`, never a guessed default. Nothing on this surface writes config (ADR-028 read-only Settings).

**Alternatives considered:** (a) A new `GET /v1/config/policy` route — rejected: a second narrow seam for two scalars; the local-models route needs serve-side config anyway (spend policy feeds eligibility), so the block rides there. (b) Hard-coding the schema defaults client-side — rejected: defaults lie when the user changed them.

### D5. `GET /v1/local-models` is a read-scope seam over `recommendLocalModels`

**Decision:** One new route, read scope, kind `local-models`, served from an injected seam exactly like `DeviceSeam`: absent ⇒ 501, throwing ⇒ 503. Serve builds candidates from the catalogue snapshot rows plus the fixed/overlay candidates, deriving `FitInput` only from stated numbers (see D6), probes the device through `profileFromProbe` over the live device probe, and calls `recommendLocalModels(candidates, {probe, role: 'worker'})`. The response carries, per candidate: model, fit class + `requiredMb`, quantisation (`quantBits` from the fit input), context (`contextTokens`), tool support, `recommendedForRole`, eligibility reasons, and the download offer (`needsApproval: true`, size + licence). The web parser drops any row missing stated numbers rather than estimating.

### D6. No stated size ⇒ no fit row, never a name-derived estimate

**Decision:** `estimateFit` throws on non-positive inputs and the fit module's own test pins "never inferred from a model name". The seam therefore builds a candidate only when a stated `paramsB` and `quantBits` exist (catalogue entry fields, or the overlay candidate's entry); otherwise the model is listed with fit `unknown` and never recommended. In practice the shipped catalogue may state neither, so the table can legitimately render the install guidance with zero recommended rows — the honest state, with the table header and empty copy intact.

### D7. Device ages are per-fetch timestamps

**Decision:** The device snapshot carries no sample timestamp, so the view records `Date.now()` when a fetch lands and shows "sampled N s ago" from that stamp, refreshed by the existing 30 s shell tick pattern (a local interval). A Refresh control refetches. Values with `value: null` render `--` with source/confidence as muted detail. GPU rows come from `gpusList`; an empty list renders "No GPU detected" (the live probe's honest answer today), VRAM `--` when unreadable.

### D8. Platform behaviour (ADR-023)

No OS-specific code paths: readings, probes and GPU lists are already platform-port outputs; the UI renders whatever the server sourced. Windows/macOS yield the same shapes with possibly more unknowns — handled by the `--` rule.

## Risks / Trade-offs

- [Pairing code visible in a screenshot during live verification] → Verification issues a code on the copied test home only, screenshots at issue are inspected by the worker, and the code expires in 5 min; the report never contains the code.
- [Catalogue states no paramsB/quantBits ⇒ empty recommendations table in production] → Intended honesty (D6); the view still shows install guidance and per-model unknown rows. Live verification records this as a guide difference.
- [Countdown drift vs server clock] → Both clocks are the same machine (loopback); the server refuses expired codes regardless.
- [Tab state lost on remount] → Deliberate: SettingsView remounts reset tabs; the pairing code is never restored from storage (D2).

## Migration Plan

1. Add the `local-models` route + seam + serve wiring with a route test (read scope, 501 unwired, 503 throwing, no writes).
2. Add web parsers/models and failing tests first (`security-model`, device/local-models parsers, countdown/expiry, 403 mapping).
3. Build the three views + Settings tabs + `.sec-` CSS; wire `api.ts` calls.
4. `npm run check` + `openspec validate web-security-device --strict`.
5. Live verification on the copied test home with the built binary; screenshots 1440 dark, 1440 light, 390.
6. Rollback: pure additions plus one route; reverting restores the prior Settings page.

## Open Questions

- None blocking. Whether the catalogue will ever state `paramsB`/`quantBits` is a catalogue-data question the seam answers honestly either way (D6).
