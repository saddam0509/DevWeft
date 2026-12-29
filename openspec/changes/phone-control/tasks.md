## 1. Scope

- [ ] 1.1 Add `operate` to `Scope`; pairing grants `read`, `approve`, `operate` (`api/types.ts`, `api/admit.ts`, `api/api.ts`). Test: `api/admit.test.ts`.
- [ ] 1.2 Route classification table and re-tag `local` → `operate` except the local-only list (`api/`). Test: a coverage test fails on an unclassified route; remote calls to listed routes get 403.

## 2. Passkey re-confirm

- [ ] 2.1 CBOR/COSE decoder and WebAuthn registration and assertion verify (`api/webauthn.ts`). Test: generated ES256 and RS256 vectors, wrong rpId, missing UV, replayed challenge, counter regression.
- [ ] 2.2 Passkey routes and the `reconfirm` gate on merge-integration, approve-merge and project remove. Test: remote without assertion gets 403 and the repo is unchanged; with a fresh assertion it passes; local unchanged.

## 3. Web Push

- [ ] 3.1 VAPID keys via the key-vault port; aes128gcm and VAPID JWT (`api/webpush.ts`). Test: decrypt round trip with the RFC 8291 test vector.
- [ ] 3.2 Subscribe and unsubscribe routes, endpoint allowlist, deletion on session revoke. Test: non-allowlisted host gets 400 and is not stored.
- [ ] 3.3 Event triggers and the sender with 404/410 cleanup (`cli/serve.ts`). Test: fake push server; the payload holds only kind and ids.

## 4. Installable app

- [ ] 4.1 Manifest, icons, service worker, CSP (`packages/web`). Test: build includes the manifest and sw; the sw bypasses `/v1/`; CSP test updated.
- [ ] 4.2 Settings: "Install on phone" help, "Notifications" opt-in, "Passkey" register (`packages/web/src`). Test: web unit tests.

## 5. Phone views

- [ ] 5.1 Live session key bar at 390 px (`packages/web/src`). Test: web test; the route sweep at 390 px has no overflow.

## 6. Docs and acceptance

- [ ] 6.1 `docs/guides/PHONE.md`: Tailscale Serve setup, pairing, install, passkey, notifications, revoke.
- [ ] 6.2 Real-phone acceptance over Tailscale (owner phone), with evidence under `docs/research/evidence/`.
- [ ] 6.3 `openspec validate --strict`; update PROJECT-STATUS.md and SESSION-HANDOVER.md.
