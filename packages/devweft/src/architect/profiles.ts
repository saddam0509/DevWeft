// Agent provider stop signals: pure, deterministic recognition of the lines a
// coding agent prints when its plan allowance runs out. Agents often end on a
// question ("wait or upgrade?") that looks like a request for user input; it
// is a quota stop, so DevWeft must not wait for a person. No network calls and
// no model calls: the patterns below come from the providers' own messages
// (recorded in the change design and evidence file).
export type ProviderFamily = 'claude' | 'codex' | 'grok' | 'cursor' | 'antigravity' | 'gemini' | 'opencode';

/** What stopped the agent. */
export type StopKind = 'quota-limit' | 'rate-limit' | 'credit-exhausted';

/** Which allowance ran out, when the message says so. */
export type StopWindow = 'session' | 'weekly' | 'monthly' | 'unknown';

export interface StopSignal {
  provider: ProviderFamily | null;
  kind: StopKind;
  window: StopWindow;
  /**
   * True when the line asks a question or offers an upgrade while it is in
   * fact a limit stop. DevWeft treats this as a provider stop, never as an
   * agent waiting for the user.
   */
  disguised: boolean;
  /** Epoch-ms reset time when the message names one, else null. */
  resetsAt: number | null;
  /** The reset text exactly as printed, or null. */
  resetText: string | null;
  /** A bounded copy of the matched line, for the event record. */
  evidence: string;
}

interface StopRule {
  family: ProviderFamily;
  pattern: RegExp;
  kind: StopKind;
}

/**
 * Limit messages, per provider. Each pattern matches one line. The list is
 * deliberately narrow: a plain word "limit" in a code comment must not pause
 * an account.
 */
const STOP_RULES: readonly StopRule[] = [
  // Claude Code: "You've hit your session limit · resets 3:45pm",
  // "You've hit your weekly limit", "Usage limit reached · limit resets 3:45pm".
  { family: 'claude', pattern: /you'?ve hit your (?:5-hour|session|weekly|opus|sonnet) limit/i, kind: 'quota-limit' },
  { family: 'claude', pattern: /(?:claude )?usage limit reached/i, kind: 'quota-limit' },
  // Cursor: "You've hit your usage limit. Upgrade for more usage." Checked
  // before Codex because Codex starts with the same sentence.
  { family: 'cursor', pattern: /you'?ve hit your usage limit[\s\S]*for more usage/i, kind: 'quota-limit' },
  // Codex: "You've hit your usage limit. Upgrade to Pro …", with a
  // ChatGPT, workspace or reset tail. A bare sentence alone is not enough.
  { family: 'codex', pattern: /you'?ve hit your usage limit[\s\S]*(?:chatgpt\.com|upgrade to (?:plus|pro)|workspace|request to your admin|try again|usage page)/i, kind: 'quota-limit' },
  { family: 'codex', pattern: /you'?ve hit your usage limit\.?\s*$/i, kind: 'quota-limit' },
  { family: 'cursor', pattern: /you have used all of your .*requests/i, kind: 'quota-limit' },
  // Grok: "You've reached your Grok Bot usage limit. It resets in N days."
  { family: 'grok', pattern: /you'?ve reached your (?:grok )?.*usage limit/i, kind: 'quota-limit' },
  // Antigravity: "Individual quota reached. … Resets in 143h57m55s."
  { family: 'antigravity', pattern: /individual quota reached/i, kind: 'quota-limit' },
  { family: 'antigravity', pattern: /third-party quota reached/i, kind: 'quota-limit' },
  { family: 'antigravity', pattern: /model quota limit exceeded/i, kind: 'quota-limit' },
  { family: 'antigravity', pattern: /ai credits balance is too low/i, kind: 'credit-exhausted' },
  { family: 'antigravity', pattern: /resource_exhausted.*quota/i, kind: 'quota-limit' },
  // Gemini CLI and a generic rate limit.
  { family: 'gemini', pattern: /quota exceeded/i, kind: 'quota-limit' },
  { family: 'gemini', pattern: /rate limit exceeded/i, kind: 'rate-limit' },
  // ORC-05: OpenAI-compatible free gateways (OmniRoute, DSH) through OpenCode.
  // The live line: `provider.rate-limit … [429]: You exceeded your current
  // quota`. Structured patterns need real JSON keys (an escaped `\"type\"`
  // inside a tool result never matches), so code that merely mentions rate
  // limits does not pause anything.
  { family: 'opencode', pattern: /you exceeded your current quota/i, kind: 'quota-limit' },
  { family: 'opencode', pattern: /"type"\s*:\s*"provider\.rate-limit"/, kind: 'rate-limit' },
  { family: 'opencode', pattern: /"(?:type|code)"\s*:\s*"rate_limit_exceeded"/, kind: 'rate-limit' },
  { family: 'opencode', pattern: /"(?:status|statusCode)"\s*:\s*429\b/, kind: 'rate-limit' },
  { family: 'opencode', pattern: /\bprovider\.rate-limit\b.*\[429\]/, kind: 'rate-limit' },
];

/** A limit line that offers a purchase or upgrade is a disguised prompt. */
const PURCHASE_PATTERNS: readonly RegExp[] = [
  /purchase more credits/i,
  /buy more credits/i,
  /add credits to continue/i,
  /upgrade (?:to|for) (?:plus|pro|more usage|a higher plan)/i,
  /upgrade your subscription/i,
  /contact your administrator to enable overages/i,
  /send a request to your admin/i,
  /out of credits/i,
  /credits balance is too low/i,
];

/** A limit line that offers to wait or asks the user is a disguised prompt. */
const WAIT_PATTERNS: readonly RegExp[] = [
  /continuing automatically at/i,
  /esc to cancel/i,
  /would you like to (?:wait|continue|upgrade)/i,
  /(?:wait|continue)\?/i,
  /try again later/i,
  /resets? in \d/i,
  /try again at/i,
  /limit resets?\s+\d/i,
];

const PROVIDER_ALIASES: Record<ProviderFamily, readonly string[]> = {
  claude: ['claude', 'anthropic', 'claude-code', 'claudecode'],
  codex: ['codex', 'openai', 'chatgpt'],
  grok: ['grok', 'xai', 'x-ai'],
  cursor: ['cursor'],
  antigravity: ['antigravity', 'google-antigravity'],
  gemini: ['gemini', 'google', 'vertex'],
  opencode: ['opencode', 'openrouter'],
};

/**
 * True when an account provider name belongs to a provider family. Used to
 * pause the right account after a stop line; an unknown name never matches.
 */
export function providerMatchesFamily(provider: string, family: ProviderFamily): boolean {
  const name = provider.trim().toLowerCase();
  if (name === '') return false;
  return PROVIDER_ALIASES[family].some((alias) => name === alias || name.startsWith(`${alias}-`) || name.includes(alias));
}

/** The provider family an account provider name belongs to, if any. */
export function familyForProvider(provider: string): ProviderFamily | null {
  const families = Object.keys(PROVIDER_ALIASES) as ProviderFamily[];
  return families.find((family) => providerMatchesFamily(provider, family)) ?? null;
}

function windowOf(text: string): StopWindow {
  if (/weekly|week/i.test(text)) return 'weekly';
  if (/monthly|month/i.test(text)) return 'monthly';
  if (/session|5-hour|five-hour|opus|sonnet/i.test(text)) return 'session';
  return 'unknown';
}

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

const WEEKDAYS: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };

function withTime(base: Date, hour: number, minute: number, second: number): number {
  const out = new Date(base);
  out.setHours(hour, minute, second, 0);
  return out.getTime();
}

/**
 * Read a reset time from a limit line. Supports the published forms:
 * `resets 3:45pm`, `try again at 3:42 PM`, `try again at Dec 7th, 2026 10:03 AM`,
 * `resets Mon 12:00am` and `Resets in 143h57m55s`. Returns epoch ms or null
 * when no time is named. Explicit dates are returned as written, even if past.
 */
export function parseResetTime(text: string, now: number): number | null {
  const countdown = /(?:resets? in\s+)?(\d+)h\s*(\d+)m\s*(\d+)s/i.exec(text);
  if (countdown) {
    const [, h, m, s] = countdown;
    return now + ((Number(h) * 60 + Number(m)) * 60 + Number(s)) * 1000;
  }
  const words = /(?:resets? in\s+)?(\d+)\s*hours?(?:\s+and\s+(\d+)\s+minutes?)?/i.exec(text);
  if (words) {
    const hours = Number(words[1]);
    const minutes = words[2] === undefined ? 0 : Number(words[2]);
    return now + (hours * 60 + minutes) * 60_000;
  }
  // ORC-05: gateway 429 bodies say "(reset after 26s)".
  const seconds = /(?:after|in)\s+(\d+)\s*(?:s|secs?|seconds?)\b/i.exec(text);
  if (seconds) return now + Number(seconds[1]) * 1000;
  const days = /(?:resets? in\s+)?(\d+)\s+days?/i.exec(text);
  if (days) return now + Number(days[1]) * 24 * 60 * 60 * 1000;
  const clock = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(text);
  if (!clock) return null;
  let hour = Number(clock[1]) % 12;
  if (clock[3] !== undefined && clock[3].toLowerCase() === 'pm') hour += 12;
  const minute = clock[2] === undefined ? 0 : Number(clock[2]);
  const dateMatch = /([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})/.exec(text);
  if (dateMatch) {
    const month = MONTHS[(dateMatch[1] as string).slice(0, 3).toLowerCase()];
    if (month === undefined) return null;
    return withTime(new Date(Number(dateMatch[3]), month, Number(dateMatch[2])), hour, minute, 0);
  }
  const weekday = /\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/i.exec(text);
  if (weekday) {
    const target = WEEKDAYS[(weekday[1] as string).toLowerCase()];
    if (target === undefined) return null;
    const base = new Date(now);
    const delta = (target - base.getDay() + 7) % 7;
    const out = new Date(base);
    out.setDate(base.getDate() + delta);
    let at = withTime(out, hour, minute, 0);
    if (at <= now) {
      out.setDate(out.getDate() + 7);
      at = withTime(out, hour, minute, 0);
    }
    return at;
  }
  const sameDay = withTime(new Date(now), hour, minute, 0);
  return sameDay <= now ? sameDay + 24 * 60 * 60 * 1000 : sameDay;
}

function bounded(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > 200 ? `${clean.slice(0, 200)}…` : clean;
}

/**
 * True for a structured agent event that is not a provider error envelope
 * (`retry`/`error`/`turn.failed`): assistant text and tool results may quote
 * any limit message, and must never pause a candidate. The leading-`type`
 * fallback covers a truncated event line.
 */
function isAgentContent(line: string): boolean {
  if (!line.trimStart().startsWith('{')) return false;
  let type: unknown;
  let isError = false;
  try {
    const event = JSON.parse(line) as { type?: unknown; is_error?: unknown };
    type = event.type;
    isError = event.is_error === true;
  } catch {
    type = /^\s*\{\s*"type"\s*:\s*"([^"]+)"/.exec(line)?.[1];
  }
  return typeof type === 'string' && !isError && !['retry', 'error', 'turn.failed'].includes(type);
}

export interface DetectOptions {
  /** Epoch-ms clock used to resolve a reset time. Default `Date.now`. */
  now?: number;
  /** Provider family hint when the runner is known before the line arrives. */
  provider?: ProviderFamily | null;
}

/**
 * Detect a plan-limit stop in one or more output lines. Returns the first
 * signal found, or null. A line matching no known limit message is ignored,
 * so ordinary conversation never pauses an account.
 */
export function detectStopSignal(lines: string | readonly string[], options: DetectOptions = {}): StopSignal | null {
  const raw = typeof lines === 'string' ? lines : lines.join('\n');
  // Providers use a curly apostrophe ("You’ve hit…"); normalise it once.
  const text = raw.replace(/[\u2018\u2019]/g, "'");
  if (text.trim() === '') return null;
  const now = options.now ?? Date.now();
  for (const line of text.split('\n')) {
    if (isAgentContent(line)) continue;
    for (const rule of STOP_RULES) {
      if (!rule.pattern.test(line)) continue;
      if (options.provider != null && options.provider !== rule.family) continue;
      const family = rule.family;
      const purchase = PURCHASE_PATTERNS.some((p) => p.test(line));
      const wait = WAIT_PATTERNS.some((p) => p.test(line));
      const resetText = /(?:try again at|resets? at|limit resets?|resets? in|resets?)\s+([^.;|]+)/i.exec(line)?.[1]?.trim() ?? null;
      const resetsAt = resetText === null ? null : parseResetTime(resetText, now);
      return {
        provider: family,
        kind: rule.kind,
        window: windowOf(line),
        disguised: purchase || wait,
        resetsAt,
        resetText,
        evidence: bounded(line),
      };
    }
  }
  return null;
}
