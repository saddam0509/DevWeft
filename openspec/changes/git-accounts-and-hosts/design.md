# Design: git-accounts-and-hosts

Builds on `git-remote-fixes`. Uses the remote port, `checkPush`, the store port (ADR-017), the loopback API (ADR-018) and the key vault (ADR-021, ADR-041).

## Phases
| Phase | Delivers | Why this order |
| --- | --- | --- |
| 1 | Git accounts page, vault tokens, GitHub adapter, account per project, plain HTTPS/SSH | Core value; replaces the withdrawn `keychain-token` |
| 2 | GitLab cloud and self-managed, custom CA, SSH host key confirmation | Second most requested host; builds the self-hosting basics |
| 3 | Gitea/Forgejo, repository picker and clone | Reuses phase 2; one adapter covers both |
| 4 | Bitbucket Cloud | Different API and no built-in issues for new workspaces |
| 5 (not approved) | OAuth device sign-in (deferred by the owner), TUI screens, Bitbucket Data Center | Needs owner-registered apps or more demand |

Phases 1-4 are approved and start after auto-merge. Each phase ships on its own. Split later phases into their own changes when they start.

## D1 Accounts
New `git_accounts` table: id, label, host kind, base URL, user name, auth kind (`token`, `ssh`, `system`), vault key id, CA path, commit name and email, timestamps. `remotes` gains a nullable `account_id`. Existing remotes keep working as `system`. One account per project, chosen explicitly, with no fallback to another account (DW-006). Removing an account in use is refused and lists the projects.

## D2 Host interface
`GitHost` in `src/remote/hosts/`: `whoAmI`, `listRepos`, `openChange`, `listIssues`, `comment`, plus a capability list. The UI hides or explains unsupported actions. Adapters call REST APIs with Node's `https`, so users need no `gh`, `glab` or `tea`.
- GitHub: REST v3; GitHub Enterprise Server through the same adapter with a custom base URL.
- GitLab: REST v4, nested groups, merge requests.
- Gitea/Forgejo: REST v1.
- Bitbucket Cloud: REST 2.0 with API tokens; issues reported unsupported where the workspace lacks them.
- Plain Git: push only.
Check each API and token type against current vendor docs at the start of its phase.

## D3 Giving Git a token
Approved in the ADR-041 amendment of 2027-01-02. The controller runs a one-command credential helper. Git starts `devweft git-credential` with a single-use nonce; the helper asks the controller over a private local socket (named pipe on Windows) and answers only for the account's exact host. The token is never in argv, environment, Git config or a file. Other helpers are disabled for that command. API calls send the token in a header and refuse redirects to another host. GitLab, Gitea and Bitbucket token shapes join the redactor and leak guard.

## D4 SSH
An account names an existing key file or SSH config alias. DevWeft does not copy private keys. `GIT_SSH_COMMAND` is built from validated values with `IdentitiesOnly=yes` and `BatchMode=yes`.

## D5 Self-hosted trust
- Custom CA: the user supplies a PEM file. It is added for that account only (`http.<url>.sslCAInfo` for Git, `ca` for API calls).
- SSH host keys: DevWeft reads the key with `ssh-keyscan`, shows the SHA256 fingerprint and saves it to its own `known_hosts` only after the user confirms. A changed key blocks the connection.
- Private network addresses are allowed because self-hosting needs them, but only a local human can add an account. Link-local metadata addresses are refused.

## D6 Interface
Connections → Git accounts: list, add wizard (host, address, token or SSH key, test), expiry reminders from the vault. The project tab becomes **Git** and offers an account choice and a repository picker. CLI: `devweft git-account add|list|test|remove` and `remote connect --account`.

## D7 Clone
Optional in phase 3. Clones into a new empty folder the user picks, with hooks off and no submodules, then registers it.

## D8 Pull request target
Approved in the ADR-028 amendment of 2027-01-02 and built in phase 1. The user picks a target branch in the UI or with `remote open-pr --base <branch>`; the default stays `ai/integration`. The target must exist on the remote and differ from the source. Design choice: `ai/integration` is also allowed as a source when the target is another branch, because reviewed work lives there. Requests never enable host auto-merge, and `checkPush` is unchanged.

## Platforms
Windows uses Git for Windows' bundled SSH or Windows OpenSSH and a named pipe; Linux and macOS use OpenSSH and a Unix socket. Vault backends differ by OS as today. `ssh-keyscan` ships with OpenSSH on all three.

## Open questions
- Test accounts and local test servers are undecided. Until then only stub servers are used.
- Whether commits should carry the account's name and email.
