---
title: Safety and privacy
description: What DevWeft does to protect your code, your money and your data, and where its limits are.
---

Letting AI agents loose on your code needs guard rails. These are DevWeft's, with their limits stated plainly.

## Your main branch is yours

Agents work in their own copy of the repository, on their own branch. DevWeft never merges into a protected branch: `devweft task approve-merge` always refuses, on purpose. You read the diff and merge with Git yourself.

Automatic integration is optional and off by default. When you turn it on for a project, a review you pass also merges into `ai/integration`. It never writes your main branch and never pushes. Turning it on from a phone needs your passkey. *(Releases after 0.1.7.)*

A Git remote is optional. DevWeft stores only the URL, the scopes you approved and the name of the sign-in method. It refuses URLs that contain credentials and scans task commits for secrets before pushing them. See [Connect a Git repository](../git-and-github/). *(Releases after 0.1.7.)*

With automatic integration on, a pass is tied to the commit you reviewed, and only that commit is merged. The one-click merge is tied to the `ai/integration` commit it showed you. **Undo integration** adds a revert commit and never rewrites history or touches your main branch. On a phone it needs your passkey. *(Releases after 0.1.7.)*

## Sandboxes

Each agent runs inside a sandbox level:

| Level | What it means | Where |
|---|---|---|
| **L2** | Sealed: no network, the workspace is read-only and there is no home folder. Used for untrusted skills and repositories. | Linux (bubblewrap), macOS (Seatbelt) |
| **L1** | The agent sees only its task's files and its own tool paths. It can't read your SSH keys or your other projects. It can still reach the internet. | Linux (bubblewrap), macOS (Seatbelt) |
| **L0** | Reduced isolation: the agent runs as a normal program | All systems, and the only level on Windows |

Linux has been tested on real hardware. macOS levels have only been tested on GitHub's build machines so far. `devweft serve` and `devweft doctor` print the level in use, so check it.

On Windows, WSL2 is the way to the stronger levels, but DevWeft has not been tested there yet.

## No surprise bills

DevWeft runs in **free-only** mode by default:

- A model may run only if you allowed it and recorded its price with evidence (`devweft overlay add`).
- A model with an unknown price counts as paid, so it won't run.
- There is no paid fallback and no automatic switching to another account or provider.

DevWeft trusts what you record, so check prices on the provider's own page. Free tiers, quotas and terms are set by the provider and can change.

## Nothing leaves your machine

- **No telemetry.** No usage statistics, crash reports or identifiers are sent anywhere.
- **No account.** You don't sign up for anything to use DevWeft.
- **No catalogue downloads** unless you switch on `catalogueRefresh` and run `devweft catalogue refresh`.
- The web UI listens only on your own machine, and each browser session needs a one-time link from `devweft ui`.

Your agents still talk to their own providers, under those providers' terms.

## Keys and secrets

API keys go in your operating system's key store (`devweft key add`), not in DevWeft's config files. Where no key store exists, DevWeft warns you before using a file instead.

## Skills and plugins

Skills and plugins you add are held back until you approve them (`devweft skill approve`, `devweft plugin approve`). A plugin that wants full network access needs a separate acknowledgement.

## Backups

DevWeft copies its database before every upgrade and can check, export and restore it (`devweft store check`, `devweft backup …`). Backups cover the database, not your keys or the evidence files.

## Found a security problem?

Please report it privately, as described in the repository's [security policy](https://github.com/saddam0509/DevWeft/security/policy), rather than in a public issue.
