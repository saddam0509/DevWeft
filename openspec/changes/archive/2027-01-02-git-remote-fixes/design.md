# Design: git-remote-fixes

Relies on the remote port (`createRemoteService`, `GitRunner`, `GhRunner`), the checkout port and the vault leak guard (ADR-021, ADR-022, ADR-028).

## D1 Targeting
`githubRepoOf(url)` derives `HOST/OWNER/REPO` from `https://`, `ssh://` and `user@host:` URLs and every `gh` call passes `--repo`. Local paths and URLs without exactly two path segments are refused before any `gh` call. GitHub Enterprise hosts work only when named in `GH_HOST` or `DEVWEFT_GITHUB_HOSTS` (comma-separated, `host` or `host:port`). `ssh.github.com` maps to `github.com`.

## D2 Pull requests
`gh pr create` gets `--title` and `--body`. The title defaults to the task title or the branch name. Only `task/<id>-<slug>` heads are accepted. `gh` runs with `GH_PROMPT_DISABLED=1`.

## D3 Real task commits
The controller always pushes from the registered repository. A `--repo` naming another folder is refused, because pushing from an agent-writable checkout would honour its config and hooks. The task tip is fetched from the validated checkout into the registered repository without moving any ref, then pushed by commit id. If the repository's own ref is strictly ahead, that ref wins. When a task's checkout is gone and its ref still equals the recorded base, the push fails with an explanation. Added lines in every commit being published from the checkout pass `scanDiffText`; findings refuse the push.

## D4 Verified connect
`connectVerified` (used by the controller) checks the project, the URL, the auth/URL pairing and runs one `git ls-remote` with a 20 s limit. The synchronous `connect` stays for internal fixtures such as the learning sandbox. Network calls run asynchronously so the controller keeps serving.

## D5 Credentials in URLs
Any user information in an `https://` URL, a password in an `ssh://` URL, query strings, fragments and token-shaped text are refused. The error never echoes the URL. Records saved before this change must be reconnected before use.

## D6 Auth
`gh` requires HTTPS and uses `gh auth git-credential` for that command only. `credential-helper` requires HTTPS and uses Git's configured helper. `ssh-agent` requires an SSH URL. Local paths accept any of the three. `keychain-token` is refused for new connections and for operations on old records, since the vault rule keeps secrets out of child environments and no safe delivery exists yet. Older `gh`, `credential-helper` and `ssh-agent` records keep working.

## D7 Reporting
`remote push` exits 1 on refusal or failure. Text output includes the detail. `--json` for failed `issues` includes `ok`, `reason` and `detail`. The CLI waits up to 150 s for remote calls.

## D8 Web
`GET /v1/remotes/:id` also returns `branches` for the project's started tasks. Branches start unselected. The pull request branch is chosen explicitly.

## D9 Review hardening
`scanDiffText` reads headers only outside hunks. The push scan uses `--diff-merges=first-parent --text`. A recorded commit must be an ancestor of the tip; a named or missing base resolves to the fork point. Every task branch push is scanned. Scope and URL are rechecked after `ls-remote`. Limits are 20 s to probe and 100 s to push, and a timeout or controller stop kills the process tree. The push scan stops above 64 MB of diff; the completion scan keeps git's binary detection. Older stored URLs are shown without credentials.

## Platforms
Same behaviour on Linux, macOS and Windows. Git for Windows runs the `!gh auth git-credential` helper through its bundled shell. Path comparison ignores case on Windows.

## Open questions
No ADR conflict. ADR-028's fine-grained agent token concerns DevWeft's own repository and is parked for the owner.
