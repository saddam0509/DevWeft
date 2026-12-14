## 0. Owner decisions before implementation

- [ ] 0.1 ADR-041 amendment for a Learn area, or place Learn under Knowledge (design D7)
- [ ] 0.2 Owner reads and approves the flagship story text and stakeholder briefs

## 1. Engine

- [ ] 1.1 Case schema and loader; refuse unknown checks and schema failures (tests)
- [ ] 1.2 Registered checks: openspec-valid, git-remote-has-commit, tests-pass, url-responds, file-exists, learner-confirms (tests with stubbed git, fs and HTTP)
- [ ] 1.3 Local progress store per learner and project; reset (tests)

## 2. Research and coaching

- [ ] 2.1 Stakeholder interviews on eligible models only; scripted fallback labelled (tests with no eligible model)
- [ ] 2.2 Local uploads with no network egress (test asserts no request)
- [ ] 2.3 One suggested rewrite with reason; learner's text sent unless they pick the rewrite (tests)

## 3. Flagship case content

- [ ] 3.1 Story scenes (WhatsApp group, manager, no-show worker, forgotten payment, committee)
- [ ] 3.2 Stakeholder briefs: manager, resident, committee member
- [ ] 3.3 Ten stages with hints and glossary; PWA + Google Sheets/Drive + free static hosting guidance

## 4. Surfaces

- [ ] 4.1 Web UI Learn view (guided and professional), screenshots 1440 dark/light and 390
- [ ] 4.2 TUI learning-path view
- [ ] 4.3 `openspec validate learning-paths --strict`; `npm run check`

## 5. Later tracks (separate changes, owner order)

- [ ] 5.1 MCP and an AI feature
- [ ] 5.2 Hosting and networking
- [ ] 5.3 Testing and CI
- [ ] 5.4 Security
