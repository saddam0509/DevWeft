# Design: draft-from-conversation

- Reuses the ideation seam's `requestReply` for the session (adapter, model, baseUrl, key by reference, free-only refusal before any call — ADR-021). The draft prompt is a fixed system prompt plus the transcript (bounded to the last N characters); it asks for JSON only.
- Parser: first `{…}` block, `JSON.parse`, schema check by hand (no new dependency): `why` string ≤ 2000; `requirements` 1–8 × {name ≤ 120, text ≤ 600, scenarios 1–4 × {when ≤ 300, then ≤ 300}}; `tasks` 2–12 × {title ≤ 140, objective ≤ 600, acceptance ≤ 600}. Newlines in names/titles are collapsed; leading `#`, `-`, `<` are escaped so model text cannot add headings, task lines or HTML.
- Renderer writes the same four files as the template (fixed names, inside the change dir only). Requirement text gets ` (DW-022)` if it cites no id, so strict validation's "cite an id" rule holds; SHALL is inserted when missing.
- Strict validation is the gate; a model draft that fails validation falls back to the template (reason `validation`).
- Task sync passes objective/acceptance from the parsed draft (kept in memory for the same call; committed changes re-read from `tasks.md` keep today's behaviour).
- Platform: no differences.
