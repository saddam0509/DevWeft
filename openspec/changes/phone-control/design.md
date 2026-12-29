# Design — phone-control

Relies on ADR-046, ADR-027 (transport, pairing, sessions), ADR-018 (one admission function), ADR-019 (React SPA, strict CSP), ADR-044 (live sessions), the key-vault port and the store port.

## 1. Scope model

- `Scope` gains `operate` (`api/types.ts`). Admission keeps one rule: a principal holding `local` satisfies every route, otherwise the route's scope must be held. `remoteScopes()` still strips `local`.
- Pairing redemption grants `read`, `approve`, `operate` to new sessions. Existing sessions keep their stored scopes.
- Each route declared `scope: 'local'` (116 today) is re-tagged `operate` unless on the local-only list. The list lives in one table in `api/` with a test that fails when a new `local` or `operate` route is not classified, so new routes cannot drift.
- Local-only list: key vault, secrets, provider-account credentials; pairing, remote sessions, remote-mode settings, scope grants; sandbox level and paths, outbound destinations, allowed runners, reviewed overlays and recipes; skill and plugin approval.

## 2. Passkey re-confirm

- Gated routes: merge-integration, approve-merge, project remove and live session merge (`reconfirmRouteFor` in `api/api.ts`). For a remote principal they need header `X-DevWeft-Reconfirm: <assertion id>`, naming an assertion verified in the last 2 minutes for this session and this route. Local principals are unaffected.
- Registration: `POST /v1/remote/passkey/options` and `.../register`, only for the session's own device. Attestation `none`; store the credential id and COSE public key (ES256, with RS256 as fallback) per remote session.
- Assertion: `.../challenge` (single-use, 2 min), `.../assert` verifies rpId hash = allowed host, the UV flag, signature and counter.
- Code: a small CBOR decoder for `attestationObject` and COSE keys plus `crypto.verify`. Test vectors are generated in tests with `crypto.generateKeyPairSync`.
- Failure: no passkey, stale or used assertion, or wrong route all return 403 `reconfirm-required`; nothing changes.

## 3. Web Push

- VAPID key pair generated on first use and kept in the store (`web_push_keys`, migration 35). Not the key vault: the vault can be locked, and the key only lets its holder push to this controller's own subscriptions.
- `POST /v1/remote/push/subscribe` stores `{endpoint, p256dh, auth}` against the remote session. Endpoint host must be on the allowlist (`fcm.googleapis.com`, `updates.push.services.mozilla.com`, `*.push.apple.com`, `*.notify.windows.com`) over `https://`; anything else gets 400 and is not stored, so a client cannot make the controller call arbitrary hosts.
- Sender: aes128gcm (RFC 8291) with ECDH P-256 and HKDF from `node:crypto`, VAPID JWT ES256 (RFC 8292), TTL 1 day, urgency normal. A 404 or 410 deletes the subscription; other errors are logged and not retried in a loop.
- Triggers come from store events: `awaiting-review`, `failed`, `stalled`, merge-ready (integrated), worker question. Payload: `{kind, projectId, taskId}`. Titles and diffs are never sent.
- Revoking a session deletes its subscriptions.

## 4. Installable web app

- `manifest.webmanifest` (name, icons from the brand mark, `display: standalone`, theme colours from brand tokens), `sw.js` served from `/`.
- CSP gains `manifest-src 'self'` and `worker-src 'self'`.
- The service worker precaches the hashed build assets and `index.html` and bypasses `/v1/*`. A new build replaces the cache on activate.
- Embedded in the SEA like the rest of the UI.

## 4b. Pairing page

- An unpaired request on an allowed remote Host gets a script-free page (CSP `default-src 'none'`, hashed style, `form-action 'self'`) whose form posts the code to `/v1/remote/pair`. A form post answers 303 to `/` with the session cookie; JSON callers are unchanged.
- The static UI admission accepts a paired remote session (remote hosts plus session resolver), so a phone can load the app.

## 5. Phone views

- Live session: screen view plus a key bar (Esc, Tab, Ctrl-C, arrows, Enter) through the existing session input route, now `operate`.
- Chat and task creation reuse the existing pages; this change only verifies them at 390 px.

## Platform differences

- **Host:** Linux, macOS and Windows all serve the same app. Windows runs workers at L0 only (ADR-023). Tailscale Serve runs on all three.
- **Phone:** Android Chrome supports install, push and passkeys. iOS Safari supports push only for the home-screen app (iOS 16.4+); passkeys work in Safari.
- HTTPS is required for service workers, passkeys and `__Host-` cookies. Plain `http://` remote access is already refused (ADR-027).

## Open questions

- None blocking. The architect added isolation-weakening settings and skill/plugin approval to the local-only list; the owner may veto. After security review, adding projects and browsing host folders are local too (a registered folder exposes its files to the phone).
