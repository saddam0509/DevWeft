# Phone control: real-phone run (2026-12-29)

OpenSpec `phone-control`, task 6.2; ADR-046.

## Setup

- Phone: Android 17, Chrome 159.0.8154.112, connected over USB (`adb`).
- Computer: Ubuntu, DevWeft `dev` after 0.1.2, scratch `DEVWEFT_HOME`, `serve --port 7491 --remote-host phone.test`.
- Tailscale was not installed, so a small test TLS front stood in for Tailscale Serve: `https://phone.test` on the phone was mapped through `adb reverse` to the computer with Chrome's `--host-resolver-rules` and `--ignore-certificate-errors-spki-list` (test-only flags, removed afterwards). The phone saw a real HTTPS origin, a secure context, the `__Host-` cookie and a real passkey RP id, as with Tailscale Serve.

## Results

| Step | Result |
|---|---|
| Unpaired phone opens the address | Pairing page, secure context, script-free CSP |
| Code typed on the phone | 303 into the app; scopes `read`, `approve`, `operate`; live stream Connected |
| Wrong code | Pairing page with "That code did not work" (was raw JSON; fixed) |
| Install | Chrome "Install app"; Android WebAPK created; no installability errors |
| Launch installed app | Stayed signed in after Home and after a Chrome restart (failed with `SameSite=Strict`; fixed with `Lax` and 12 h `Max-Age`) |
| Passkey registration | Android passkey sheet and fingerprint; verified by DevWeft (`fmt: none`); first try failed because the 2-minute challenge expired while the person reached the prompt (challenges now 5 minutes; assertions stay 2) |
| Merge re-confirm | Without passkey: 403 `reconfirm-required`. With the phone's passkey assertion: 200, merged. Replay of the same assertion: 403 |
| Notifications | Android permission prompt, subscription accepted (FCM endpoint). A `worker-needs-input` event written to the controller's store reached the phone as "Task t1 has a question"; tapping it opened the task |
| Computer-only from phone | `allowedRunners`, adding a project, folder browse and pairing: 403. Ordinary setting: 200 |
| Revoke | Next request 401, live stream dropped, reload shows the pairing page |
| Layout | Top bar showed page text through it on scroll (blur not applied); made solid on phones. Install row now says "Installed" inside the app |

## Not tested

- Tailscale itself (MagicDNS name, Tailscale Serve certificate).
- iPhone (Safari, iOS home-screen app, Apple push).
- A push from a real worker failure (the event was written directly to the store; poller, encryption, push service, service worker and click path are the real ones).
- Typing into a live agent session from the phone.
