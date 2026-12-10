## Tasks

- [x] 1. Store (migration 6): add `leadership_configs`/`leadership_leases` tables and the stores in
  `packages/devweft/src/store/store.ts`, `types.ts`, `index.ts`; tests in
  `store/leadership.test.ts` (schema v6, CAS acquisition, fencing, config validation).
- [x] 2. Leadership module `packages/devweft/src/leadership/` (`leadership.ts`, `index.ts`):
  `reconcileLeadership` (handover, vacancy-once, anti-flap, expiry), `renewLeadership`,
  `releaseLeadership`, `assertLeadershipFenced`, `storedQueueSnapshot`. Tests first in
  `leadership.test.ts`, one test per `architect-leadership` scenario.
- [x] 3. Controller wiring in `packages/devweft/src/controller/` only where the spec requires:
  `LeadershipOptions`, construction reconcile, `tick()` reconcile, `recordReview` vacancy refusal,
  `reconcileStartup` leadership pass. Tests in `controller/leadership.test.ts`.
- [x] 4. Run `npm run check` and `openspec validate m2-06-leadership --strict`; tick this list.
- [x] 5. Lead architect reviews the diff, reruns checks, archives the change, and updates status and
  handover (architect items; worker does not tick).
