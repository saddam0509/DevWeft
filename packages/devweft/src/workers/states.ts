// Worker state from one output line: a working line, a real request for
// input, or a provider limit (a stop, even when it asks a question). Pure and
// deterministic; the provider-stop rule comes from `architect/profiles.ts` so
// a disguised limit is never mistaken for a request for the user.
import { detectStopSignal } from '../architect/index.ts';

export type WorkerState = 'working' | 'needs-input' | 'provider-stop' | 'unknown';

export interface WorkerStateVerdict {
  state: WorkerState;
  reason: string;
  /** Bounded copy of the matched line. */
  evidence: string;
  /** Reset time of a provider stop, when the line names one. */
  resetsAt: number | null;
  /** True when the line asks a question without a known limit message. */
  question: boolean;
}

const INPUT_PATTERNS: ReadonlyArray<{ pattern: RegExp; reason: string }> = [
  { pattern: /\(y\/n\)|\[y\/n\]|\(yes\/no\)/i, reason: 'yes/no prompt' },
  { pattern: /press (?:any key|enter) to/i, reason: 'press-to-continue prompt' },
  { pattern: /waiting for (?:your )?(?:input|reply|response|confirmation)/i, reason: 'waiting for input' },
  { pattern: /please (?:provide|confirm|reply|tell me|choose)/i, reason: 'asks the user for a value' },
  { pattern: /(?:do you want|would you like|should i)\b[^?]*\?/i, reason: 'asks the user a question' },
  { pattern: /which (?:branch|file|option|approach)\b[^?]*\?/i, reason: 'asks the user to choose' },
  { pattern: /\ballow\b[^?]*\b(?:edit|run|access|command)\b[^?]*\?/i, reason: 'permission request' },
  // Agent CLIs' first-run folder trust screens (Claude Code, Antigravity) and their menu footers.
  { pattern: /\btrust (?:this folder|this project|the contents of this (?:project|folder))\b/i, reason: 'folder trust prompt' },
  { pattern: /\benter to (?:confirm|select)\b|↑\/↓[^\n]*\benter\b/i, reason: 'menu awaiting a choice' },
];

/**
 * The words the agent says to the person. A JSON event line (`opencode run --format json`)
 * counts only when it is a text part; tool calls, tool output and step events are null,
 * because a "?" inside a file or command is not a question to the user.
 */
function agentText(line: string): string | null {
  if (!line.startsWith('{')) return line;
  let event: unknown;
  try { event = JSON.parse(line); } catch { return line; }
  if (event === null || typeof event !== 'object') return line;
  const part = (event as { part?: { type?: unknown; text?: unknown } }).part;
  if (part && typeof part === 'object') return part.type === 'text' && typeof part.text === 'string' ? part.text : null;
  const type = (event as { type?: unknown }).type;
  return type === 'text' && typeof (event as { text?: unknown }).text === 'string' ? (event as { text: string }).text : null;
}

function bounded(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > 200 ? `${clean.slice(0, 200)}…` : clean;
}

/**
 * Classify one worker output line. A known provider limit line wins over every
 * input pattern (a disguised limit is a stop, not a question). A line with no
 * recognised signal is `working`: plain output never waits for a person.
 */
export function classifyWorkerOutput(line: string, options: { now?: number } = {}): WorkerStateVerdict {
  const text = line.trim();
  if (text === '') {
    return { state: 'unknown', reason: 'empty line', evidence: '', resetsAt: null, question: false };
  }
  const stop = detectStopSignal(text, options.now === undefined ? {} : { now: options.now });
  if (stop !== null) {
    return {
      state: 'provider-stop',
      reason: `${stop.kind}${stop.disguised ? ' (disguised as a prompt)' : ''}`,
      evidence: stop.evidence,
      resetsAt: stop.resetsAt,
      question: false,
    };
  }
  const spoken = agentText(text);
  if (spoken === null) return { state: 'working', reason: 'tool or step event', evidence: bounded(text), resetsAt: null, question: false };
  for (const rule of INPUT_PATTERNS) {
    if (rule.pattern.test(spoken)) {
      return {
        state: 'needs-input',
        reason: rule.reason,
        evidence: bounded(text),
        resetsAt: null,
        question: true,
      };
    }
  }
  return { state: 'working', reason: 'output line', evidence: bounded(text), resetsAt: null, question: false };
}
