// Upstream response → outcome classification for the free-model router. Pure:
// no I/O, no clock, no fetch.
import type { Outcome, RateLimitInfo } from './types.ts';

const QUOTA_BODY = /insufficient_quota|quota exceeded|out of credits|credits? (balance )?(is )?too low|daily limit|key limit exceeded|FreeUsageLimit/i;

// Broad region signal: applies to any status.
const REGION_ANY = /unsupported (country|region)|region.?(blocked|restricted)/i;

// 403-specific region signal.
const REGION_403 = /region|country|location|not available in your/i;

const MODEL_UNAVAILABLE_BODY =
  // The last two: the model itself cannot serve a plain chat (tool-only, audio-only), seen live 2026-12-25; another model can.
  /model (is )?(unavailable|not found|does not exist|unsupported)|no endpoints found|model requires a non-empty|can only respond with a tool|requires \\?"?modalities/i;

export function classifyUpstream(
  status: number,
  bodyText: string,
  rl?: RateLimitInfo,
): Outcome {
  // `rl` is accepted for future cooldown wiring; classification is status/body driven.
  void rl;

  // status 0 = caller uses it for fetch/network failure.
  if (status === 0) return 'network';

  // 2xx → ok.
  if (status >= 200 && status <= 299) return 'ok';

  // Any status whose body says the model/region is unsupported or blocked → region.
  if (REGION_ANY.test(bodyText)) return 'region';

  // 402 → quota exhausted.
  if (status === 402) return 'quota-exhausted';

  // 429 → quota-exhausted or rate-limited.
  if (status === 429) {
    return QUOTA_BODY.test(bodyText) ? 'quota-exhausted' : 'rate-limited';
  }

  // 401 → auth.
  if (status === 401) return 'auth';

  // 403 → auth, unless the body names a region → region.
  if (status === 403) {
    // A gateway's shared upstream key out of quota (Kilo, 2026-12-25) is not our key: fail over, do not lock.
    if (QUOTA_BODY.test(bodyText)) return 'quota-exhausted';
    return REGION_403.test(bodyText) ? 'region' : 'auth';
  }

  // 404 → model-unavailable.
  if (status === 404) return 'model-unavailable';

  // model-unavailable body on 400/404/422 → model-unavailable.
  if ((status === 400 || status === 422) && MODEL_UNAVAILABLE_BODY.test(bodyText)) {
    return 'model-unavailable';
  }

  // Groq answers 413 when one request exceeds its tokens-per-minute limit: another source can take it.
  if (status === 413 && /rate.?limit|tokens per minute|\bTPM\b/i.test(bodyText)) return 'rate-limited';

  // Gemini (and others) answer a bad key with 400 "API key not valid": that is the key, not the request.
  if (status === 400 && /api.?key|unauthori[sz]ed|invalid.{0,20}(key|token)/i.test(bodyText)) return 'auth';

  // 400, 413, 422 → bad-request.
  if (status === 400 || status === 413 || status === 422) return 'bad-request';

  // 5xx → server (503 overloaded/capacity is still server).
  if (status >= 500 && status <= 599) return 'server';

  // anything else → server.
  return 'server';
}
