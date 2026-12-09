## Implementation

- [ ] 1.1 Tests first, in `packages/devweft/src/models/overlay.test.ts`:
  - a valid file yields candidates only for entries in `allowedRunners`;
  - missing `reviewedBy`, `reviewedAt` or `evidence` refuses the file;
  - `web-session` access refuses it;
  - `gateway: true` refuses it with `gateway-route-evidence-required`;
  - an unknown key refuses it;
  - mode 0644 refuses it;
  - another owner refuses it (simulated through an injected stat);
  - a missing file gives no candidates and no error;
  - an entry with no cost stays `spend-unknown` under free-only through `eligible()`;
  - a zero-cost local entry passes `eligible()` under free-only.
- [ ] 1.2 `packages/devweft/src/models/overlay.ts`: `loadReviewedOverlay(path, {stat?, read?})` returns `{entries, refused?: {reason, detail}}`, and `overlayCandidates(entries, allowedRunners)`. Export both through `models/index.ts`.
- [ ] 1.3 `cli/serve.ts`: build candidates by merging the overlay candidates with the M1-11 evidence-less candidates, so an overlay entry replaces the matching bare one. Log a refusal at warn level. Add tests in `serve.test.ts`:
  - with a valid overlay, a fake runner task is leased;
  - without one, the task stays ready.
- [ ] 1.4 `cli/doctor.ts`: list loaded entries, unmatched entries and any refusal reason, with a test.
- [ ] 1.5 In `docs/operations/RELEASE-0.1-RUNBOOK.md`, replace the prerequisite paragraph with exact owner steps: the file contents for a fake local runner, `chmod 600`, and `devweft doctor` to confirm.

## Checks

- [ ] 2.1 `npm run check` and `openspec validate m1-14-reviewed-overlay --strict` pass.
- [ ] 2.2 Independent architect review on the integration baseline, then archive.
