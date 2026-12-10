## Decisions

1. **Port.** `QuotaReader { provider: string; name: string; read(accountId): Promise<{ remaining: number; unit: string; window?: string; at: number } | null> }`. Readers run in the controller only, with a 5 s timeout each; a failure yields unknown plus a reason.
2. **Assembly.** `buildQuotaView(store, readers, now)` joins accounts, the latest limit pause and attempt counts per account in the last 24 hours (from attempt rows or events, whichever the store already records), then reader results.
3. **No default readers.** Real figures need an official source per provider. The OmniRoute gateway reader waits until its quota endpoint is confirmed (an owner or later task), so nothing contacts the network by default.
4. **Surface.** `GET /v1/quota` (read scope) and `devweft quota [--json]`: one line per account, with clear "unknown" text.

## Architect review (2026-12-10)

Accepted as written. Read-only view: no account, pause or event writes, no network (no default readers), read scope, unknown quota is never a number, reader detail passes through the response redactor. Tests 1009/0.
