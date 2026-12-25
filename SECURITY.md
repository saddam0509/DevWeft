# Security policy

## Supported versions

| Version | Supported |
|---|---|
| 0.1.x (latest release) | Yes |
| Source builds of `dev` | Best effort |
| Anything older | No |

## Reporting a vulnerability

Please report privately. **Do not** put exploit details, secrets or private
code in a public issue.

1. Use GitHub's private reporting form:
   [Report a vulnerability](https://github.com/saddam0509/DevWeft/security/advisories/new).
2. If that form is unavailable, open a short public issue that only asks for
   a private contact, with no details.

Include the DevWeft version (`devweft --version`), your OS, what you did,
what happened and, if you can, a minimal reproduction. We aim to acknowledge
reports within 7 days and to agree a disclosure date with you once a fix is
ready. There is no bug bounty.

## Security model in brief

- **Local only by default.** The controller and its API listen on loopback.
  The web UI is admitted with a one-time link and runs under a strict CSP.
  Remote mode is off unless you turn it on.
- **Workers are sandboxed.** On Linux, L1/L2 use bubblewrap to confine each
  worker to its task checkout. macOS uses Seatbelt (CI-tested only so far).
  Windows runs at L0 with reduced isolation; use WSL2 for the sandbox.
- **You merge, not the agents.** Work lands on task branches and
  `ai/integration`. Merging into your main branch needs a person at the
  machine.
- **Secrets stay in the vault.** Provider keys are stored encrypted, are
  never written to logs, and are redacted from error messages.
- **Free-only means free.** An unknown price counts as paid, and there is no
  paid fallback.
- **No telemetry.** Nothing about your usage leaves your machine.

## Release integrity

Release binaries are **not yet code-signed**. Check every download against
`SHA256SUMS` from the same release (`sha256sum -c SHA256SUMS --ignore-missing`).
Each release also ships a CycloneDX SBOM (`sbom.cdx.json`).

## In this repository

CI runs a secret scan, a licence and notices check, pinned GitHub Actions
audited with zizmor, and the full test suite on every push. Design notes:
[skills and security](docs/security/SKILLS-AND-SECURITY.md).
