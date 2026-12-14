## 1. Register and licences

- [ ] 1.1 Add technology-register entries for OpenDesign (canonical `nexu-io/open-design`), Excalidraw, Penpot, Open CoDesign and Pencil.dev with licence, version and terms checked from primary sources
- [ ] 1.2 Record Pencil.dev as proprietary, cost unknown (treated as paid)
- [ ] 1.3 Candidate entries for OpenPencil, Pencil Project and Doop (pin, licence, data flow); list only when `approved`
- [x] 1.4 OpenDesign bounded proof of concept at v0.27.4 (OA-28): runs locally without telemetry; OpenCode adapter fails on v2.4.4; free route needs BYOK (evidence opendesign-poc-2026-12-14)
- [ ] 1.5 Detection reports version + smoke-test result; launch guidance warns that Local AI preselects a paid CLI; re-test on the next OpenDesign release

## 2. Catalogue and probes

- [ ] 2.1 Catalogue data with licence, cost class, role and order (tests: ordering, unknown-is-paid label)
- [ ] 2.2 Read-only probes per platform (loopback URL, install path, PATH) returning found / not found / unknown with evidence (tests with stubbed probes, including timeout → unknown)
- [ ] 2.3 Owner-run install guidance text; assert no download or installer is ever spawned

## 3. Launch, MCP and evidence

- [ ] 3.1 Launch on explicit action only
- [ ] 3.2 MCP connection through the specialist approval gate, per task
- [ ] 3.3 Design files in the task checkout linked as evidence
- [ ] 3.4 Fail closed when a companion's model route is unknown or paid (test: QA-07)
- [ ] 3.5 Manual route: import exported files; Mermaid always offered (test: QA-06)

## 4. Surfaces

- [ ] 4.1 Web UI: Design companions panel under Knowledge (screenshots 1440 dark/light, 390)
- [ ] 4.2 TUI: companions in the palette with status and licence
- [ ] 4.3 `openspec validate design-companions --strict`; `npm run check`
