# Use DevWeft from your phone

DevWeft runs on your computer. Your phone reaches it through a private network
(Tailscale), installs it from the browser like an app, and can do almost
everything the computer can ([ADR-046](../decisions/ADR-046-PHONE-CONTROL.md)).
Nothing is exposed to the internet and nothing costs money. Tested on a real
Android phone (Chrome); not yet on an iPhone.

## 1. One-time setup

1. Install [Tailscale](https://tailscale.com/download) on the computer and on
   the phone, and sign in to the same account on both (the free plan is enough).
2. In the Tailscale admin console, under DNS, turn on **MagicDNS** and
   **HTTPS certificates**. Phones need HTTPS for installing apps, passkeys and
   notifications.
3. On the computer, start DevWeft on a fixed port, then put Tailscale Serve in
   front of it. Replace `my-pc` and `my-tailnet` with your machine and tailnet
   names (`tailscale status` shows them):

   ```bash
   devweft serve --port 7431 --remote-host my-pc.my-tailnet.ts.net
   tailscale serve --bg 7431
   ```

   `tailscale serve status` shows the address it serves. It must match
   `--remote-host` exactly. Do not use `tailscale funnel`: that publishes to the
   internet.

## 2. Pair the phone

1. On the computer, run `devweft remote-access pair` (or open Settings,
   Security, and create a pairing code). The code works once, for 5 minutes.
2. On the phone, open `https://my-pc.my-tailnet.ts.net` and enter the code.
   You land in DevWeft. The pairing lasts 12 hours; pair again after that.

## 3. Install, passkey and notifications

Open **Settings, Phone** on the phone.

- **Install:** on Android, choose *Install app* in the browser menu. On an
  iPhone, tap *Share*, then *Add to Home Screen*.
- **Passkey:** tap *Register* within 10 minutes of pairing. Your phone asks
  for your fingerprint, face or PIN. You need it to merge into your main branch or remove a project from the
  phone.
- **Notifications:** tap *Turn on*. You get an alert when a task needs review,
  fails or gets stuck, asks a question, or a project is ready to merge. On an
  iPhone, install the app to the home screen first (iOS 16.4 or later).
  Alerts carry only ids; Google, Apple or Mozilla deliver them but cannot read
  them.

## What the phone can and cannot do

- **Can:** everything you do day to day: plan and edit tasks, chat about specs,
  review, retry and pause work, watch and type into live agent sessions (the key
  bar has Esc, Tab, Ctrl-C, arrows and Enter), and ordinary settings.
- **Needs your passkey:** merging into the target branch (one-click merge,
  approve-merge, live session merge) and removing a project.
- **Only at the computer:** adding projects and browsing folders; keys,
  secrets and accounts; pairing and remote
  settings; settings that weaken the sandbox, spend money, skip review or run
  host commands; approving skills, plugins and packs; installing tools.

## If the phone is lost

Revoke at once: a paired phone can type into live agent sessions, which run
on your computer. On the computer run `devweft remote-access revoke --all` (or Settings,
Security, Revoke). The phone is cut off at once, and its passkey and
notifications are removed with the session.

## Troubleshooting

- **The pairing page appears again:** the 12-hour pairing ended. Pair again.
- **`passkey-window-closed`:** more than 10 minutes passed since pairing.
  Revoke the phone on the computer and pair again.
- **403 `remote-host` or 421 `bad-host`:** the address on the phone does not
  match `--remote-host` exactly.
- **No *Install app* or notification option:** the page is not on HTTPS, or
  on iPhone the app is not on the home screen yet.

See also: [Remote access](REMOTE-ACCESS.md).
