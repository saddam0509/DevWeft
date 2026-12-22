# Design

## R-U02b overlay rescue

### R-U02b: one `candidates-disabled` event per build when any candidate's provider is registry-disabled.

### R-U02b: provider-attestation-stale event per build when a reviewed-overlay attestation is dropped for an origin mismatch.

### Design Decision 3: reviewed overlay file entries count as listing evidence

The reviewed-overlay-file entries (M8-05, #79; R-N13 F2, ADR-041 decision 3) are the
source of truth for listing evidence. Per field the file states (cost, limit.context,
tool_call, overlay access/trainsOnPrompts), the file value wins over stored catalogue/overlay
evidence, so an owner file edit takes effect without a manual store edit; stored evidence
fills only fields the file does not state. R-U02b registry joins: a disabled provider's
candidates are withheld (`providerDisabled`); a reviewed-overlay attestation joins only
while the provider's CURRENT origin still equals the origin it was attested at.

## buildCandidates fix — gateway-alias branch (L385-453)

### Before (original code)

The gateway-alias branch in `buildCandidates` only used `result.eligible` from the
gateway route for the `listed` status. When the gateway returned members and judged
them ineligible, or when the gateway threw (401 unauthenticated), the candidate
stayed `listed: false` even if a reviewed overlay entry with `toolCall=true` was
present in `allowedRunners`.

### After (fixed code)

The fix adds overlay rescue logic that:

1. **Overlay rescue condition**: `overlayRescue = !result.eligible && routeMembers === undefined`
   — overlay evidence ONLY rescues when the gateway could NOT evaluate any members
   (gateway threw/401 with no token). When the gateway has members, its verdict
   stands (security: keeps `listed=false` for paid/ineligible members).

2. **Overlay entry lookup**: `overlayEntry = reviewByKey.get(\`${provider}/${model}\`)`
   — look up the reviewed overlay entry by provider/model key.

3. **listed/listingSource derivation**: 
   ```
   const listed = result.eligible || overlayRescue && !!(overlayEntry && overlayEntry.toolCall);
   const listingSource = overlayRescue && !result.eligible ? 'overlay' : (result.eligible ? 'gateway' as const : undefined);
   ```
   When `overlayRescue && overlayEntry?.toolCall=true`, candidate gets `listed: true`
   with `listingSource: 'overlay'`, preserving the overlay's evidence for `eligible()`.

4. **Empty-member-list bug fix**: When `overlayRescue && overlayEntry`, use the
   entry's data directly for `entry` and `overlay` properties, avoiding the
   `[].every()` / `Math.max()` which gives `-Infinity` with zero members.

5. **Gateway verdict stands**: When the gateway has members and judges them
   ineligible, `listed` stays `false`. The overlay rescue only applies when
   `routeMembers === undefined`.

### Root cause (file:line)

`packages/devweft/src/cli/candidates.ts` L385-453 (gateway-alias branch in
`buildCandidates`): overlay entry was not consulted when gateway route verdict
was ineligible, causing candidate to stay `not-listed` + `no-tool-calls` even
though overlay entry was in `allowedRunners`.

## Model list with no catalogue (deferred: not implemented in this change)

### Design Decision

When `devweft model list` is called and the catalogue snapshot is missing, the
CLI should still list the candidates from `allowedRunners` that have overlay
evidence, with a note hinting how to get a catalogue.

### API change

The `/v1/models` endpoint already returns rows from the catalogue snapshot.
When the catalogue is missing, it returns an empty array. The fix modifies the
CLI's `model list` command to also query the reviewed overlay entries and
`allowedRunners` config to list candidates with a hint.

### How it works

1. `GET /v1/models` returns models from the catalogue snapshot (may be empty if missing)
2. CLI reads `allowedRunners` from config
3. CLI reads reviewed overlay entries
4. For each entry in `allowedRunners` that has a reviewed overlay entry with
   `toolCall=true`, the candidate is listed with `listingSource: 'overlay'`
   and a hint about the missing catalogue is shown.

### Output format

```
omniroute/coding-free-fallback  listed (overlay)
  (no models in catalogue — enable catalogue refresh to add snapshot)
```

or in JSON mode:

```json
{ "provider": "omniroute", "model": "coding-free-fallback", "overlay": "verified" }
```

with a stderr note: `To get a catalogue: enable the opt-in refresh and run \`devweft catalogue refresh\``.