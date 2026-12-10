## 1. Skill activation at dispatch

- [ ] 1.1 Create one `SkillRegistry` in serve over the controller data root and pass it to the dispatcher.
- [ ] 1.2 Activate `selectedSkills` into the checkout before `backend.start`; refuse the attempt with recorded reasons on any refusal; release the lease as for other refusals.
- [ ] 1.3 Tests: approved skill present before start; unapproved and revoked skills block launch (backend never called); no selected skills unchanged.

## 2. Browser check tool

- [ ] 2.1 Controller-owned browser manager (empty engine registry) and evidence store in serve; MCP tool `browser.check` scoped to the calling task and attempt.
- [ ] 2.2 Tests: unsupported result and recorded evidence with no engine; another task or attempt refused with nothing recorded.

## 3. Runbook

- [ ] 3.1 Write `docs/operations/RELEASE-0.3-RUNBOOK.md` for scenarios 6 and 7, marking the OA-14-dependent steps.

## 4. Review

- [ ] 4.1 Lead architect reviews, archives and updates status.
