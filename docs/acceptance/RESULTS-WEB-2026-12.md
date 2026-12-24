# Web, sync and journey results, 2026-12-24

Cases from [TEST-CASES-2026-12.md](TEST-CASES-2026-12.md). This is a **local** run on the fresh install: isolated `DEVWEFT_HOME`, controller on loopback :42510, real Chrome at 1536x783, free routes only. Builds: d605664 → e180c49 → 2e7368d7 (fixes landed during the run; the build is named per row). Nothing here ran in CI. A row passes only when every expected result held.

| Case | Result | Build | Evidence |
|---|---|---|---|
| WEB-01 | pass | e180c49 | New: `acc-web` with "Start a new project here" → repo with a "Start project" commit holding the starter .gitignore, clean tree. Existing: `wordcount-cli` (3 commits, tests OK) registered with no create box; history intact. |
| WEB-02 | pass | e180c49 | New task (change `greet`, title, objective, acceptance) → Save as draft → row with chip `Draft`; the link was committed as `specsync` on ai/integration and the working tree stayed clean. |
| WEB-03 | partial | e180c49 | Mark ready → Ready step and Activity count updated without reload. Follow to review: pending (worker queue). |
| WEB-05 | pass | e180c49 | Steer note "Keep greet.py stdlib only." → shown as Owner, "pending delivery"; event `operator-note` actor ui. |
| WEB-07 | partial | d605664 | Pass review with inline diff confirmation (wordcount 1-1, 1-2); Fail review earlier (habit-streaks 1-1). Request changes: not run yet. |
| WEB-08 | partial | d605664 | Integrate from Reviews (wordcount 1-1 → b557435, 1-2 → 5f2d3a7; tests pass on ai/integration). Approve merge done on habit-streaks 1-2 (main fast-forwarded). SHA check against `git rev-parse`: not re-run on this build. |
| WEB-09 | partial | e180c49 | Hold (ready → blocked, owner-hold, chip On hold) and Release hold (→ ready). Cancel, retry, delete: not run yet. |
| WEB-11 | partial | ed64679 | New chat on the opencode free route, send, BRS, Draft OpenSpec (model-drafted, 5–8 tasks with objective and acceptance), create tasks: pass on habit-streaks and wordcount-cli. Stop, rename, delete: not run yet. |
| WEB-10 | pass | e180c49 | Settings Ponytail full → lite for acc-web; \`GET /v1/projects/acc-web/quality\` → level lite; tip-split stays full (level is per project). |
| WEB-12 | pass after fix | cdd3fc5 | Ollama at http://127.0.0.1:11434/v1 registered as Custom → Test said "could not reach" (misleading; custom is https-only). Fixed: the refusal names the Local server kind. Re-registered as Local: Test → "Connected to ollama-acc; 1 model listed"; disable, enable, delete each confirmed. |
| SYNC-06 | pass after fix | e1bbf5c | web→TUI: web chat listed in the open TUI F3. TUI→web failed (the web loaded the chat list once); fixed with a 5 s refresh while visible and idle; a TUI-made chat then appeared in the open page within ~6 s. |
| SYNC-07 | pass (web→TUI) | cdd3fc5 | Disabling ollama-acc in the web showed \`disabled\` in the open TUI F4 without restart. |
| PROV-04 | pass | e1bbf5c | Ollama qwen3:4b chat, web then TUI: partial text visible before the end, contains PINEAPPLE, stored once per chat, model name shown = model used. \`ss -tnp\` during a reply: controller's only provider connection 127.0.0.1 → 127.0.0.1:11434. |
| SYNC-02 | pass (web→TUI) | e180c49 | `acc-web` created in the web appeared in the open TUI's F1 list without restart. |
| SYNC-04 | pass (TUI→web, approve/integrate) | ed64679 | TUI `a`/`i` on habit-streaks 1-3 and tip-split 1-1/1-4; web Reviews showed the new status without reload; the TUI conflict refusal matched the web's conflict line. |
| JOURNEY (web new) | pass | d605664 | habit-streaks: idea → chat → BRS → model-drafted spec → free worker → review → integrate → merge into main (1-2). |
| JOURNEY (web existing) | in progress | e180c49 | wordcount-cli: chat read the real code; 2 of 5 tasks integrated; merge after the rest. |
| JOURNEY (TUI new/existing) | in progress | e180c49 | tip-split (P) and temp-convert (o): chat → /brs → /spec → /tasks in the TUI; temp-convert tasks chained with drafted objectives. |

## Findings during the run (fixed unless noted)

- Separate Validate & Sync lost the drafted objective, acceptance and order (fixed ed64679f).
- TUI Chat & spec listed every project's chats (fixed 8b3ae3dc); TUI `/spec` timed out at 10 s (fixed 8f53f529).
- No recovery for an integration conflict or for stale parallel work (added: integration-conflict-redo, redo-with-note).
- Reviews row menu invisible when long ids made the table scroll (fixed ad700953); menu labels overflowed (fixed e20f9ddb).
- TUI approve dialog showed no diff (fixed 2e7368d7).
- Custom provider with an http/loopback URL tested as "could not reach" (fixed cdd3fc5c); web chat list never refreshed (fixed e1bbf5cc).
- Open: a deleted provider's last test result still shows under a re-registered provider with the same id; the provider Delete confirm button uses the primary, not destructive, style.
- Open: web task commands are recorded with actor `cli` (the note says `ui`); new task line ids show as `M1`.
