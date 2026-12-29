# Remote access (owner)

M7-03 (DW-019), implementing
[ADR-027](../decisions/ADR-027-REMOTE-ACCESS.md): the DevWeft listener
stays on `127.0.0.1` only; remote mode is an opt-in extension of the
single admission gate (ADR-018) behind a private transport **you** choose
and configure. DevWeft bundles no VPN, tunnel or proxy, and never
configures SSH or a VPN for you. Remote mode is **off by default**;
nothing changes without the steps below.

Two supported transports:

1. **SSH same-port forward** — no DevWeft configuration; or
2. **Private mesh VPN + restricted HTTPS proxy** — turn on remote mode.

Public tunnels and public dashboards are not a supported path (ADR-027).

## 1. SSH same-port forward (no DevWeft configuration)

Start the controller, note its port (printed at startup and in
`<data>/livedata.json`), then from another machine:

```bash
ssh -L <port>:127.0.0.1:<port> <you>@<controller-host>
```

Open `http://127.0.0.1:<port>/` on the forwarding machine. The Host
header stays the loopback authority, so normal admission applies
unchanged (bearer token / UI session all work as locally). Forward to
the **same** port: a different local port is refused, because admission
compares the Host including its port.

## 2. Private mesh VPN + restricted HTTPS proxy (remote mode)

Remote mode expects requests to arrive through the loopback listener
with a remote Host header — i.e. a proxy on your private network
terminates TLS and forwards to `127.0.0.1:<port>`, preserving (or
setting) the public host name as `Host`.

1. Put the controller host on a private mesh VPN you already trust
   (WireGuard, Headscale or Tailscale).
2. Run a restricted HTTPS proxy **bound to the private network only**
   (for example Tailscale Serve, or your own reverse proxy) that
   forwards the exact host name to `127.0.0.1:<port>`. Do not expose it
   publicly.
3. Start serve with the exact host name(s) your proxy uses:

   ```bash
   devweft serve --remote-host <host>            # repeatable
   devweft serve --remote-host=<host1>,<host2>   # comma-separated works too
   DEVWEFT_REMOTE_HOSTS=<host1,host2> devweft serve
   ```

   The allowlist is serve-time only (flag/env) — it is **never** read
   from a config file; `remote`/`pairing` keys in a config file are
   rejected as forbidden (ADR-031). Entries are exact Host values
   (include a port only if your proxy sends one). Serve prints
   `remote mode on (allowed hosts: …)` when it is enabled.

4. Pair a device (next section).

Not verified by this change: a real Tailscale/Headscale/WireGuard/SSH
session, each proxy's header behaviour, or mobile browsers (ADR-027
"Not verified"). The mechanism is tested in-process without network
calls.

## Pairing a remote device

On the controller host (locally):

```bash
devweft remote-access pair
# pairing code: <code>
# enter it on the remote device by <time> (5 minutes; single-use)
```

On the remote device, open `https://<host>/`: an unpaired device gets a
pairing page that redeems the code. The raw call is:

```http
POST https://<host>/v1/remote/pair
Origin: https://<host>
{"code": "<code>"}
```

Redemption sets a `__Host-dw_remote` cookie (`Secure`, `HttpOnly`,
`SameSite=Lax`, 12 hours; Lax so an installed app launched from the home
screen stays signed in, while every change still needs the exact Origin) and is refused after 5 minutes or on second use.
Codes and sessions are stored hashed (SHA-256) in the controller store;
plaintext codes/session ids are never stored or written to events.
Sessions expire 12 hours after creation and survive a controller
restart until then.

## What a remote session can and cannot do

Phones paired after [ADR-046](../decisions/ADR-046-PHONE-CONTROL.md) get the
`read`, `approve` and `operate` scopes. The step-by-step phone setup is in
[PHONE.md](PHONE.md).

- **Can:** read status and logs, approve or reject gates, and everything
  `operate` covers: plan and edit tasks, chat, review, retry, live agent
  sessions (including typing), learning, and ordinary settings. Every change
  needs an `https://<exact host>` Origin.
- **Needs a passkey re-confirm** (fresh, single use, 2 minutes): one-click
  merge, approve-merge, live session merge, project removal.
- **Cannot (local only):** adding projects and browsing host folders; keys,
  secrets and accounts; pairing, revocation,
  remote settings and scope grants; settings that weaken isolation, spend
  money, skip review or run host commands (`allowedRunners`, `egressAllowlist`,
  `sandboxToolchainPaths`, `gatewayBaseUrl`, `executionBackend`,
  `agyTrustSessionWorktrees`, `budgetCeiling`, `spendPolicy`, `approvalMode`,
  `testCommand`, `editor.command`); approving skills, plugins and packs;
  installing tools.
- Sessions paired before ADR-046 keep `read` and `approve` only.
- The bearer token file is **never** accepted through a remote Host,
  even when correct. The remote cookie is useless on the loopback Host.
- Unlisted hosts are refused while remote mode is on (403), and any
  remote Host is refused while it is off (421).

## Status and revocation

```bash
devweft remote-access status          # mode, allowed hosts, active sessions (hashes only)
devweft remote-access revoke <idHash> # revoke one session (hash from status)
devweft remote-access revoke --all    # revoke every remote session
devweft doctor                        # also shows remote mode, hosts and sessions
```

Revocation deletes the session immediately and closes its live event
streams at once; later requests with that cookie get 401. Pairing
issuance, redemption and revocation are written to the event log
(hashes/prefixes only). `doctor` shows the controller's authoritative
state when reachable; with no controller running it honestly reports
its own `--remote-host` / `DEVWEFT_REMOTE_HOSTS` view (sessions unknown)
or `remote-access: off`.

See also: [ADR-027 — Remote access](../decisions/ADR-027-REMOTE-ACCESS.md),
[ADR-031 — Configuration](../decisions/ADR-031-CONFIGURATION.md).
