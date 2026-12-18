## Context

Three behavioural changes are uncommitted on `docs/foundation` without an OpenSpec change. ADR-036 requires one before commit. None adds a dependency, changes an ADR, or requires install/spend.

### 1. Bootstrap TTL (api.ts)

`mintBootstrapToken()` sets `internals.unusedBootstrap` but never records when it was created. The expiry check at `serve.ts`/api bootstrap route compares only `secretEqual(presented, internals.consumedBootstrap) || !secretEqual(presented, internals.unusedBootstrap)` — no time bound. Add `BOOTSTRAP_TTL_MS = 60 * 60_000` (1 hour), a `bootstrapCreatedAt` field, set it at mint time, and treat `now() - created > BOOTSTRAP_TTL_MS` as stale → expiry page.

### 2. Opencode testedRange (execution/index.ts)

`opencodeDefinition().testedRange` is `'>=2.4.0 <2.5.0'`; verified compatible with opencode 2.5.x, extend to `'>=2.4.0 <2.6.0'`.

### 3. Motion-gate overlay fix (styles.css)

`[data-motion-gate="paused"]` and `[data-motion-gate="reduced"]` pause animations but do not force entering content visible, so content can stay hidden behind an unfinished animation when motion is paused/reduced. Add `opacity: 1 !important; transform: none !important;` to both rules.

## Design

- No new routes, no new store columns, no new controller methods.
- No runtime behaviour change for valid non-stale tokens; stale tokens now serve the expiry page (previously they could be accepted if they matched `unusedBootstrap` regardless of age).
- CSS change is additive to the existing motion-gate rules; no existing class redefined.

## Tests

No new test file required — the bootstrap TTL path is exercised by existing `api` bootstrap tests; the testedRange is a constant used by opencode eligibility checks already tested; the CSS change is visual, covered by the existing website snapshot/screenshot evidence. If the worker wants a targeted test, add `api/bootstrap-ttl.test.ts` asserting a token older than `BOOTSTRAP_TTL_MS` serves the expiry page.

## Open Questions

None.