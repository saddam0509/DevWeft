## File

Path: `<config root>/reviewed-overlay.json`. The config root comes from `Platform.paths()`.

```json
{
  "schema": "urn:devweft:schema:reviewed-overlay:v1",
  "entries": [
    {
      "provider": "local",
      "model": "fake-runner",
      "access": "local",
      "cost": { "input": 0, "output": 0 },
      "limit": { "context": 32000 },
      "toolCall": true,
      "trainsOnPrompts": false,
      "reviewedBy": "owner",
      "reviewedAt": "2026-12-09",
      "evidence": "Local fake CLI used for release scenario 8; no network."
    }
  ]
}
```

## Rules

- **`access`** must be one of `local`, `api-key`, `free-tier` or `subscription-cli`. `web-session` is rejected.
- **`cost`** is optional. Leaving it out keeps the price `unknown`, which free-only mode refuses. The owner has to state zero explicitly.
- **`gateway: true`** rejects the whole file in M1, with reason `gateway-route-evidence-required`. This avoids a partial load that could surprise the owner.
- **Candidate mapping.** An entry becomes `Candidate{entry:{cost, limit:{context}, tool_call:toolCall}, listed:true, overlay:{access, trainsOnPrompts}}`. Here `listed:true` records the owner's review standing in for a listing until M2.
- **Matching `allowedRunners`.** Only entries whose `provider/model` appears in `allowedRunners` become candidates. Unmatched entries are reported by `doctor` and otherwise ignored. Configured runners with no entry keep the M1-11 behaviour: `{entry:{}, listed:false}`.
- **Permission checks (POSIX).** `stat` must show `uid === process.getuid()` and `(mode & 0o077) === 0`. On Windows the check is skipped and `doctor` warns that owner-only ACLs are deferred to M6.
- **Validation.** Hand-written with no dependency. Error messages give the key path. Unknown keys are rejected.
- **Load timing.** The file is read once at `serve` start. A change needs a restart, which `doctor` states.
