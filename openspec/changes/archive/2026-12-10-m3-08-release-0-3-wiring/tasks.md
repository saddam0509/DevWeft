## 1. Skill activation at dispatch

- [x] 1.1 Create one `SkillRegistry` in serve over the controller data root and pass it to the dispatcher.
- [x] 1.2 Activate `selectedSkills` into the checkout before `backend.start`; refuse the attempt with recorded reasons on any refusal; release the lease as for other refusals.
- [x] 1.3 Tests: approved skill present before start; unapproved and revoked skills block launch (backend never called); no selected skills unchanged.

## 2. Browser check tool

- [x] 2.1 Controller-owned browser manager (empty engine registry) and evidence store in serve; MCP tool `browser.check` scoped to the calling task and attempt.
- [x] 2.2 Tests: unsupported result and recorded evidence with no engine; another task or attempt refused with nothing recorded.

## 2b. Owner skill intake surface

- [x] 2b.1 Local-scope `POST /v1/skills` (human principal required) in api/api.ts and serve: land, inspect, run configured scanners (built-in only by default), decide; return intake id, risk and verdict. `devweft skill add <dir>` in cli/skill.ts via LoopbackClient only.
- [x] 2b.2 Tests: owner add returns intake id and verdict, nothing activated; agent and remote principals refused with no intake row.

## 3. Runbook

- [x] 3.1 Write `docs/operations/RELEASE-0.3-RUNBOOK.md` for scenarios 6 and 7, marking the OA-14-dependent steps.

## 4. Review

- [x] 4.1 Lead architect reviews, archives and updates status.
