# ADR-046 — Phone control: installable web app, operate scope, passkey re-confirm, Web Push

Date: 2026-12-29 | Status: **Accepted** (owner, 2026-12-29: "go with those defaults") | Amends: [ADR-027](ADR-027-REMOTE-ACCESS.md) (remote scopes) | Decision owner: DevWeft product owner.

## Context

The owner wants to run DevWeft fully from a phone: watch, approve, create tasks, chat about specs and steer workers (2026-12-29). The owner accepted a one-time Tailscale (or other private VPN) setup and installing from the browser, with no app store. ADR-027 lets remote sessions only read and approve. Terminal input, settings, accounts, secrets, skill approval and pairing stay local.

## Alternatives

A. **Installable web app (PWA) over the ADR-027 transport, with a wider remote scope. Chosen.** Reuses the phone-ready web UI and admission. No store, no cost.
B. Native app (React Native/Expo). Rejected for now: a second UI to maintain and store fees, and it still needs the same private transport.
C. Hosted relay. Rejected: it reverses ADR-027 alternative D, adds a public login surface and needs hosting.

## Decision

- **Transport unchanged** (ADR-027): loopback listener, private VPN with an HTTPS proxy (Tailscale Serve documented first), remote mode with an exact host allowlist, local pairing codes, `__Host-` cookie, 12 h sessions, local revoke.
- **New scope `operate`**, granted to remote sessions paired after this change together with `read` and `approve`. Every route now declared `local` becomes `operate` unless it is on the local-only list. Local principals keep satisfying every route.
- **Local-only list (stays `local`):**
  - key vault, secrets and provider-account credentials (add, view, export)
  - pairing codes, remote sessions, remote-mode settings and scope grants
  - settings that weaken isolation or add executable code: sandbox level and paths, outbound destinations, allowed runners, reviewed overlays and recipes, skill and plugin approval (architect addition, owner may veto)
- **Passkey re-confirm** (WebAuthn, platform authenticator, user verification required) before merge into a target branch (one-click merge, approve-merge) and project removal from a remote session. A passkey is registered on the phone right after pairing; without one those actions are refused remotely (fail closed). Challenges are single-use and expire after 2 minutes. Implemented on `node:crypto`; no new dependency.
- **Web Push** (RFC 8030/8291/8292, VAPID), opt-in per paired device. Payloads carry only the event kind and task/project ids; detail loads in the app. Subscriptions belong to the remote session and end with it. Push endpoints must be `https://` hosts on a reviewed push-service allowlist. Push metadata passes through the browser vendor's push service (Google, Apple, Mozilla, Microsoft): the owner accepted this. Implemented on `node:crypto`; no new dependency.
- **Offline shell only:** the service worker caches the built app shell, never API responses or project data.

## Consequences

- A lost phone holds a session for up to 12 h; local revoke ends it at once, and merges and project removal still need the phone owner's passkey.
- iPhone push works only for the home-screen-installed app (iOS 16.4+). Service workers, passkeys and `__Host-` cookies need HTTPS, which Tailscale Serve provides.
- `operate` includes typing into live agent sessions, and those agent CLIs run on the host. A stolen phone cookie is therefore close to command execution on the computer until it is revoked or expires; the passkey gate covers only merges and project removal. Accepted for a single-owner private network; revoke a lost phone at once.
- Registering a project and browsing host folders stay local, so a phone can reach only files of projects the computer added.
- A passkey can be enrolled only within 10 minutes of pairing, so a cookie stolen later cannot enrol its own.
- The VAPID private key is stored in the controller store; anyone who can read the store can only send pushes to this controller's own subscriptions.
- Not verified until the change ships: a real phone over Tailscale.

## Reversal

Remove `operate` from new pairings and re-tag routes to `local`; disable push and the service worker. Transport and pairing are untouched.

## Amendment 2027-01-02: automatic integration from a phone (owner decision)

The passkey re-confirm list also covers raising a project's integration mode (to after review or fully automatic) and undoing an integration. Lowering the mode and opting a single task out need only `operate`. Removing a task's opt-out needs the same passkey re-confirm as raising the mode. Registering a project stays local, so the mode is chosen at creation on the computer and can be changed later from the phone.

OpenSpec changes: `auto-integrate`, `pinned-review-and-undo`, `full-auto-integrate`.
