## 1. Controller and CLI
- [x] 1.1 `remote/remote.ts`: explicit `--repo`, non-interactive pull requests, checkout commits with secret scan, verified connect, auth pairing; proof in `remote/remote.test.ts`
- [x] 1.2 `cli/serve.ts`, `api/api.ts`, `onboarding/onboarding.ts`: wiring, branch list, import errors; proof in `cli/serve-remote.test.ts`
- [x] 1.3 `cli/remote.ts`, `cli/index.ts`, `cli/client.ts`: exit codes, details, help, timeouts; proof in `cli/remote.test.ts`

## 2. Web
- [x] 2.1 `web/src/project-detail*.ts`, `projects-agents-pages.tsx`, `styles.css`: branch choice, all issues, comments; proof in `web/test/project-detail-*.test.ts` and a browser with a local bare remote and stubbed `gh`

## 3. Docs
- [x] 3.1 Draft guide in `guide-draft.md`; UI strings checked against the source
- [x] 3.2 Publish website `git-and-github.md` and `faq.md` edits, and wiki `Git-and-GitHub`, `Command-Reference` and linked pages, before archiving

## 3a. Review fixes
- [x] 3.3 Fix the review findings on da18d8cd with regression tests in `leak-guard.test.ts`, `remote.test.ts`, `serve-remote.test.ts` and `project-detail-*.test.ts`

## 4. Close
- [x] 4.1 `npm run typecheck`, `npm run lint`, targeted tests
- [x] 4.2 `openspec validate git-remote-fixes --strict`
- [x] 4.3 Update PROJECT-STATUS.md and SESSION-HANDOVER.md at integration

Published: https://devweft.pages.dev/docs/git-and-github/ (website 55cf250e) and https://github.com/saddam0509/DevWeft/wiki/Git-and-GitHub (wiki 042ab3d).
