## 1. Scope

- [x] 1.1 Add `operate` to `Scope`; pairing grants `read`, `approve`, `operate` (`api/types.ts`, `api/admit.ts`, `api/api.ts`). Test: `api/admit.test.ts`.
- [x] 1.2 Route classification table and re-tag `local` → `operate` except the local-only list (`api/`). Test: a coverage test fails on an unclassified route; remote calls to listed routes get 403.

## 2. Passkey re-confirm

- [x] 2.1 CBOR/COSE decoder and WebAuthn registration and assertion verify (`api/webauthn.ts`). Test: generated ES256 and RS256 vectors, wrong rpId, missing UV, replayed challenge, counter regression.
- [x] 2.2 Passkey routes and the `reconfirm` gate on merge-integration, approve-merge and project remove. Test: remote without assertion gets 403 and the repo is unchanged; with a fresh assertion it passes; local unchanged.

## 3. Web Push

- [x] 3.1 VAPID keys via the key-vault port; aes128gcm and VAPID JWT (`api/webpush.ts`). Test: decrypt round trip with the RFC 8291 test vector.
- [x] 3.2 Subscribe and unsubscribe routes, endpoint allowlist, deletion on session revoke. Test: non-allowlisted host gets 400 and is not stored.
- [x] 3.3 Event triggers and the sender with 404/410 cleanup (`cli/serve.ts`). Test: fake push server; the payload holds only kind and ids.

## 4. Installable app

- [x] 4.1 Manifest, icons, service worker, CSP (`packages/web`). Test: build includes the manifest and sw; the sw bypasses `/v1/`; CSP test updated.
- [x] 4.2 Settings: "Install on phone" help, "Notifications" opt-in, "Passkey" register (`packages/web/src`). Test: web unit tests.

## 5. Phone views

- [x] 5.1 Live session key bar at 390 px (`packages/web/src`). Test: web test; the route sweep at 390 px has no overflow.

## 6. Docs and acceptance

- [x] 6.1 `docs/operations/PHONE.md`: Tailscale Serve setup, pairing, install, passkey, notifications, revoke.
- [x] 6.2 Real-phone acceptance (owner phone), evidence: `docs/research/evidence/phone-control-real-phone-2026-12-29.md`.
- [x] 6.3 `openspec validate --strict`; update PROJECT-STATUS.md and SESSION-HANDOVER.md.

## Notes

- Added during apply: an unpaired phone gets a script-free pairing page and the pairing route accepts a form post (303 into the app); the static UI admission accepts a paired remote session. Without this a phone could never reach the app.
- Added during apply: live session merge (`POST /v1/sessions/:id/merge`) is gated by re-confirm too; handler-level gates on operate routes use `requireOperator`.
- Security review fixes: the re-confirm gate matches the normalised path (trailing or doubled slashes no longer bypass it); `POST /v1/projects` and `GET /v1/fs/browse` stay local; passkey enrolment only within 10 minutes of pairing. Assertions are bound to session and route, not to the target (2-minute, single-use; accepted).
- VAPID keys are stored in the store (`web_push_keys`), not the key vault: the vault can be locked, and the key only lets the holder push to this controller's own subscriptions.
- Real-phone run (2026-12-29, Android 17, Chrome 159, over USB with a TLS front standing in for Tailscale Serve): pairing page, form pairing, install (WebAPK), passkey registration and merge re-confirm with the phone's real passkey (refused without it, single use), Web Push delivered and opened the task, computer-only actions refused, revoke cut the phone off. Fixes from the run: remote cookie `SameSite=Lax` with 12 h `Max-Age` (Strict was dropped on installed-app launch), wrong pairing code shows the pairing page with a message, passkey challenges last 5 minutes (assertions stay 2), solid top bar on phones, Install row says Installed in the app. Not tested: Tailscale itself, iPhone.
