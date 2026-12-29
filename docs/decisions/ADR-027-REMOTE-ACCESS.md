# ADR-027 — Remote access: loopback listener behind a user-chosen private network, paired and scoped remote sessions

Date: 2026-12-08 | Status: **Accepted** (recorded as proposed while the owner was away; owner ratified 2026-12-08: "Ratify all"; resolves the remote-networking part of DW-ADR-011; extends ADR-018 admission) | Decision owner: DevWeft product owner. **Remote scopes amended by [ADR-046](ADR-046-PHONE-CONTROL.md) (2026-12-29).**

## Context

DW-019: optional remote access, private and authenticated, low-cost, no public dashboard by default. SKILLS-AND-SECURITY: remote access opt-in, authenticated, encrypted and revocable; no unauthenticated terminal exposure. ADR-018: one admission function (bearer token file, own Host, own Origin, one-time UI cookie bootstrap, CSRF Origin rule); nothing binds beyond loopback.

## Evidence

- Register candidates: Tailscale Serve (hosted coordination; terms and cost review pending), Headscale (self-hosted coordination), WireGuard, FRP (reverse proxy), Cloudflare Tunnel (hosted). OpenSSH client present on this host.
- ADR-018's admission compares the Host header including the port, so any proxy or forward that changes Host or port is refused today.
- [Remote gate](../research/evidence/remote_gate.mjs), 2026-12-08, Node v24.21.0, no installs, loopback only: 19/19 checks, 7/7 mutants killed (remote host accepted by default, bearer through remote host, terminal scope, revoke not closing streams, http origin, missing `Secure`, no expiry).
  - Default: a remote Host is refused even with the bearer token; an SSH forward on a different local port is refused; on the same port it works; the listener refused connections on the LAN address.
  - Remote host configured: still needs auth; bearer token refused through it; pairing codes issued only locally, single use, refused after 5 minutes.
  - Pairing sets a `__Host-` cookie with `Secure`, `HttpOnly`, `SameSite=Strict` (ADR-046 changes it to `SameSite=Lax` with a 12 h `Max-Age`; writes stay Origin-checked).
  - Remote session: may read status and approve with an `https://` Origin of the allowed host; refused without Origin or with `http://`; refused on the terminal endpoint; its cookie is useless on the loopback host.
  - Revoke closed an open event stream at once and later requests got 401; sessions expire after 12 h.
- Not tested: a real private network (Tailscale, Headscale, WireGuard) or SSH session; each needs an install or account.

## Alternatives

A. **DevWeft stays on loopback; the user brings a private transport (SSH forward or private mesh VPN with an HTTPS proxy); DevWeft adds an opt-in remote mode with host allowlist, pairing and scoped sessions. Chosen.**
B. DevWeft listens on the LAN or internet with its own TLS. Rejected: certificate handling, larger attack surface, contradicts ADR-018.
C. Bundle or require one VPN product. Rejected: adds an install, an account or a cost; users differ.
D. Public tunnels (Cloudflare quick tunnels, public FRP endpoints, Tailscale Funnel). Rejected as a supported path: exposes the login surface to the internet; DW-019 forbids public dashboards by default.

## Decision

- **Listener:** unchanged — 127.0.0.1 only.
- **Supported transports (documented, none bundled):**
  - SSH local forward to the **same port** (`ssh -L <port>:127.0.0.1:<port>`), no DevWeft configuration.
  - Private mesh VPN — WireGuard, Headscale or Tailscale — with an HTTPS proxy restricted to the private network (for example Tailscale Serve), plus remote mode.
- **Remote mode (off by default):**
  - `remote.allowedHosts`: exact host names; requests from them must carry an `https://` Origin of that host for any change.
  - Remote clients authenticate only by pairing: a code issued locally (CLI/TUI/UI), single use, valid 5 minutes, redeemed on the remote host for a `__Host-` `Secure` `HttpOnly` `SameSite=Strict` cookie; sessions stored hashed (ADR-018), expire after 12 h.
  - The bearer token file is never accepted through a remote host.
  - Default remote scopes: read status/logs and approve or reject gates. Terminal input, settings, accounts and secrets, skill approval and pairing stay local-only; wider per-device grants are a later decision.
  - Local revoke (one or all) closes live streams immediately; remote sessions and their actions are written to the event log.
- **Status display:** UI and `doctor` show whether remote mode is on, the allowed hosts and active remote sessions.

## Consequences

- Zero cost and zero install for SSH users; phone or tablet access needs a private VPN the user already trusts.
- Remote users cannot type into agent terminals until a later decision widens scopes.
- Not verified: real Tailscale/Headscale/WireGuard/SSH paths, proxy header behaviour of each product, mobile browsers, Windows OpenSSH; terms and cost of hosted coordinators (parked for the owner).

## Reversal

Remote mode is a configuration of the single admission function; adding a transport changes only documentation and the host allowlist.
