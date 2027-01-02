<!-- Draft for website `site/src/content/docs/docs/git-and-github.md` and wiki `Git-and-GitHub.md`. Published as website 55cf250e and wiki 042ab3d; the live pages are authoritative. -->

# Connect a Git repository

A remote is optional. Connect one when you want DevWeft to push branches or work with GitHub issues and pull requests. DevWeft only does this when you ask.

## Before you start

1. Clone the repository to your computer and add that folder to DevWeft. DevWeft does not clone for you.
2. Sign in outside DevWeft. For GitHub, install the GitHub CLI and run `gh auth login`. You can also use your existing Git credential helper or SSH key for pushing. Pull requests and issues always need the GitHub CLI.

## Connect in the web app

1. Open **Projects**, choose your project, then open **Git & GitHub**.
2. Enter the **Remote URL**, for example `https://github.com/you/repo.git`.
3. Under **Approved scopes**, tick what DevWeft may do.
4. Check **Authentication**. DevWeft picks a method that fits the URL.
5. Choose **Connect remote**. DevWeft checks that it can reach the repository before saving.

| Authentication | Use with | How Git signs in |
| --- | --- | --- |
| GitHub CLI (gh) | `https://` URLs | Your `gh` sign-in |
| Git credential helper | `https://` URLs | The helper Git already uses |
| SSH agent | SSH URLs such as `git@github.com:you/repo.git` | Your SSH setup |

DevWeft saves the URL, the scopes and the name of the method. It never saves your password or token, and it refuses a URL that contains one.

## What you can allow

| Scope | Name in commands | What it allows |
| --- | --- | --- |
| Push task branches | `push-task` | Push branches named `task/<id>-<slug>` |
| Push integration branch | `push-ai` | Push `ai/integration` |
| Open pull requests | `open-pr` | Open a pull request from a task branch into `ai/integration` |
| Read GitHub issues | `read-issues` | List up to 100 open issues and import them as draft tasks |
| Comment on GitHub issues | `comment-issues` | Comment on an issue |

To change these later, tick or clear them and choose **Change scopes**.

## Push, open a pull request, work with issues

- **Push:** tick one or more branches, choose **Preview push**, then **Confirm push**. DevWeft pushes the commits the agent made and stops if they appear to contain a secret.
- **Pull request:** push the task branch and `ai/integration` first. Pick the branch under **Branch for pull request** and choose **Open pull request**.
- **Issues:** choose **Read issues**. To reply, choose **Comment** beside an issue, or enter an **Issue number**, write a **Comment** and choose **Post comment**.
- **Import issues:** on the **Onboarding** tab, set **Source** to **GitHub issues (needs read-issues scope)** and choose **Import**.
- **Disconnect:** choose **Disconnect remote**, then **Confirm disconnect**. Your local work stays.

DevWeft never pushes to `main`, never force-pushes and never changes repository settings. It does not pull or fetch from the remote.

## Commands

```text
devweft remote connect --project <id> --url <url> --auth <gh|credential-helper|ssh-agent> [--scopes a,b]
devweft remote scopes --project <id> --scopes a,b
devweft remote status --project <id>
devweft remote list
devweft remote disconnect --project <id>
devweft remote push --project <id> --ref <branch>
devweft remote open-pr --project <id> --branch <branch> [--title <text>] [--body <text>]
devweft remote issues --project <id>
devweft remote comment --project <id> --issue <number> --body <text>
devweft onboard --project <id> import --source issues
```

`remote scopes` replaces the whole list. In PowerShell, put the list in quotes. `--repo` on `push` is optional and must be the project's folder. A refused or failed push exits with code 1.

## Troubleshooting

- **need a GitHub URL:** for GitHub Enterprise, set `DEVWEFT_GITHUB_HOSTS` to the host (and `:port` if any) before starting DevWeft.
- **could not reach the remote:** check the URL and that `git ls-remote <url>` works in a terminal. For SSH, connect once by hand to accept the host key.
- **gh was not found on PATH:** install the GitHub CLI and restart DevWeft.
- **The checkout no longer exists:** DevWeft cleans up old task checkouts. If the task was integrated, push `ai/integration`.
- **keychain-token is not supported yet:** disconnect and connect again with another method.

---

## Edits for existing pages

- Website `faq.md`, "Does it send my code or usage data anywhere?": replace the first sentence with "DevWeft has no telemetry and no DevWeft account. If you connect a Git remote, DevWeft contacts that host only when you connect it or ask it to push or use GitHub."
- Website `faq.md`, "Can it push to my main branch?": "No. DevWeft can push only task branches and `ai/integration`, and only if you allow it. Merging into your main branch is up to you."
- Wiki `Command-Reference.md`: replace the `devweft remote` section with the commands above.
- Wiki `Web-UI-and-Terminal-UI.md`, `Security-and-Privacy.md`, `FAQ-and-Troubleshooting.md`: link to this guide.
