## 1. Decisions
- [ ] 1.1 Record owner decisions and any ADR amendment in `docs/decisions/`; proof: recorded approval

## 2. Phase 1: accounts, GitHub, plain Git
- [ ] 2.1 `store/`: `git_accounts` migration; proof in store tests
- [ ] 2.2 `remote/`: one-command credential helper; proof in helper and leak tests
- [ ] 2.3 `remote/hosts/`: interface, GitHub and plain adapters; proof against a stub server
- [ ] 2.4 `api/`, `cli/`: account routes and commands; proof in route tests
- [ ] 2.5 `web/src/`: Git accounts page and project account choice; proof in render tests and a browser

## 3. Later phases
- [ ] 3.1 `remote/hosts/`: GitLab adapter, custom CA, SSH host keys; proof against local test servers
- [ ] 3.2 `remote/hosts/`, `web/src/`: Gitea/Forgejo, picker and clone; proof against a local Gitea
- [ ] 3.3 `remote/hosts/`: Bitbucket Cloud adapter; proof against a stub server

## 4. Docs
- [ ] 4.1 Website `git-and-github` page and wiki `Git-and-GitHub`, `Command-Reference`, `Security-and-Privacy`; UI strings checked against the source

## 5. Close
- [ ] 5.1 `openspec validate git-accounts-and-hosts --strict`
- [ ] 5.2 Update PROJECT-STATUS.md and SESSION-HANDOVER.md
