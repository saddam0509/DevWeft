// Headless worker transcripts (ORC-07, live-agent-sessions). The logger already
// writes every worker output line, redacted, to `<tasksRoot>/<task>/<attempt>.log`
// (JSONL `{ts, stream, text}`); this reads a bounded tail and normalises the
// CLIs' JSON event streams (OpenCode `run --format json`, Claude/agy/cursor
// `stream-json`, Codex `exec --json`) into turns. Unknown lines stay raw.
import { existsSync, openSync, readSync, closeSync, fstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export interface TranscriptLine { ts: string; stream: string; text: string }
export interface TranscriptTurn {
  ts: string;
  role: 'assistant' | 'tool' | 'user' | 'system' | 'error' | 'raw';
  text?: string;
  tool?: string;
  args?: unknown;
  result?: string;
  /** The tool call reported an error (absent = it did not). */
  failed?: boolean;
}

const MAX_FIELD = 4000;
const cut = (v: unknown): string => {
  const s = typeof v === 'string' ? v : v === undefined ? '' : JSON.stringify(v);
  return s.length > MAX_FIELD ? `${s.slice(0, MAX_FIELD)}…` : s;
};

/** Normalise one JSON event into zero or more turns; null = not a known event (keep raw). */
export function normaliseEvent(ts: string, j: Record<string, unknown>): TranscriptTurn[] | null {
  const type = j.type;
  const part = (j.part ?? {}) as Record<string, unknown>;
  // OpenCode run --format json
  if (type === 'text' && typeof part.text === 'string') return [{ ts, role: 'assistant', text: cut(part.text) }];
  if (type === 'tool_use' && typeof part.tool === 'string') {
    const state = (part.state ?? {}) as Record<string, unknown>;
    return [{ ts, role: 'tool', tool: part.tool, args: state.input, result: cut(state.output ?? state.error), ...(state.status === 'error' || state.error !== undefined ? { failed: true } : {}) }];
  }
  if (type === 'step_start' || type === 'step_finish' || type === 'reasoning') return [];
  if (type === 'error' || type === 'retry') return [{ ts, role: 'error', text: cut(j.error ?? j.message ?? j) }];
  // Claude / agy / cursor stream-json
  if ((type === 'assistant' || type === 'user') && typeof j.message === 'object' && j.message !== null) {
    const content = (j.message as { content?: unknown }).content;
    if (typeof content === 'string') return [{ ts, role: type, text: cut(content) }];
    if (!Array.isArray(content)) return [];
    const turns: TranscriptTurn[] = [];
    for (const c of content as Array<Record<string, unknown>>) {
      if (c.type === 'text') turns.push({ ts, role: type, text: cut(c.text) });
      else if (c.type === 'tool_use') turns.push({ ts, role: 'tool', tool: String(c.name ?? 'tool'), args: c.input });
      else if (c.type === 'tool_result') turns.push({ ts, role: 'tool', tool: 'result', result: cut(c.content), ...(c.is_error === true ? { failed: true } : {}) });
    }
    return turns;
  }
  if (type === 'result') return [{ ts, role: j.is_error === true ? 'error' : 'system', text: cut(j.result ?? j.subtype) }];
  if (type === 'system') return [];
  // Codex exec --json (`item.completed` with an item)
  if (type === 'item.completed' && typeof j.item === 'object' && j.item !== null) {
    const item = j.item as Record<string, unknown>;
    if (item.type === 'agent_message') return [{ ts, role: 'assistant', text: cut(item.text) }];
    if (item.type === 'command_execution') return [{ ts, role: 'tool', tool: 'shell', args: item.command, result: cut(item.aggregated_output), ...(typeof item.exit_code === 'number' && item.exit_code !== 0 ? { failed: true } : {}) }];
    return [{ ts, role: 'system', text: cut(item) }];
  }
  return null;
}

export function normaliseTranscript(lines: readonly TranscriptLine[]): TranscriptTurn[] {
  const turns: TranscriptTurn[] = [];
  for (const line of lines) {
    let parsed: unknown;
    try { parsed = JSON.parse(line.text); } catch { parsed = undefined; }
    const known = parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? normaliseEvent(line.ts, parsed as Record<string, unknown>)
      : null;
    if (known === null) {
      if (line.text.trim() !== '') turns.push({ ts: line.ts, role: line.stream === 'stderr' ? 'error' : 'raw', text: cut(line.text) });
    } else {
      turns.push(...known);
    }
  }
  return turns;
}

/** Bounded tail of a task attempt's transcript; the latest attempt when none is named. */
export function readTaskTranscript(
  tasksRoot: string,
  taskId: string,
  opts: { attempt?: number | undefined; maxBytes?: number | undefined } = {},
): { attempt: number | null; attempts: number[]; lines: TranscriptLine[]; turns: TranscriptTurn[]; truncated: boolean } {
  const dir = join(tasksRoot, taskId.replace(/[/\\]/g, '_'));
  const empty = { attempt: null, attempts: [] as number[], lines: [], turns: [], truncated: false };
  if (!existsSync(dir)) return empty;
  const attempts = readdirSync(dir)
    .map((f) => /^(\d+)\.log$/.exec(f)?.[1])
    .filter((v): v is string => v !== undefined)
    .map(Number)
    .sort((a, b) => a - b);
  const attempt = opts.attempt ?? attempts[attempts.length - 1];
  if (attempt === undefined || !attempts.includes(attempt)) return { ...empty, attempts };
  const max = Math.min(Math.max(opts.maxBytes ?? 256 * 1024, 1024), 4 * 1024 * 1024);
  const fd = openSync(join(dir, `${attempt}.log`), 'r');
  let text: string;
  let truncated: boolean;
  try {
    const size = fstatSync(fd).size;
    truncated = size > max;
    const len = Math.min(size, max);
    const buf = Buffer.alloc(len);
    readSync(fd, buf, 0, len, size - len);
    text = buf.toString('utf8');
  } finally {
    closeSync(fd);
  }
  if (truncated) text = text.slice(text.indexOf('\n') + 1);
  const lines: TranscriptLine[] = [];
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue;
    try {
      const r = JSON.parse(line) as { ts?: unknown; stream?: unknown; text?: unknown };
      lines.push({ ts: String(r.ts ?? ''), stream: String(r.stream ?? 'stdout'), text: String(r.text ?? '') });
    } catch { /* partial line */ }
  }
  return { attempt, attempts, lines, turns: normaliseTranscript(lines), truncated };
}
