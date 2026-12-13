/** Readable agent log (R-I02): turns OpenCode `run --format json` event lines into one short line. */
export interface AgentLogLine {
  tag: string;
  text: string;
  tone: 'info' | 'ok' | 'warn' | 'error';
}

const clean = (s: string): string => s.replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').replace(/\s+/g, ' ').trim();
const obj = (v: unknown): Record<string, unknown> | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v : null);
const TARGET_KEYS = ['filePath', 'file_path', 'path', 'command', 'pattern', 'url', 'description', 'query'];

/** `null` ⇒ drop the line (pure bookkeeping events). Unknown JSON shapes fall back to the event type name. */
export function formatAgentLogLine(raw: string): AgentLogLine | null {
  const line = raw.trim();
  if (line === '') return null;
  let ev: Record<string, unknown> | null = null;
  if (line.startsWith('{')) {
    try { ev = obj(JSON.parse(line)); } catch { ev = null; }
  }
  if (ev === null || str(ev['type']) === null) return { tag: 'log', text: clean(line), tone: 'info' };
  const type = ev['type'] as string;
  const part = obj(ev['part']);
  switch (type) {
    case 'step_start': return null;
    case 'step_finish': return { tag: 'step', text: 'done', tone: 'ok' };
    case 'text': {
      const t = str(part?.['text']) ?? str(ev['text']);
      return t === null ? { tag: 'agent', text: 'text', tone: 'info' } : { tag: 'agent', text: clean(t), tone: 'info' };
    }
    case 'tool_use': {
      const state = obj(part?.['state']);
      const name = str(part?.['tool']) ?? str(part?.['name']) ?? 'tool';
      const input = obj(state?.['input']) ?? obj(part?.['input']);
      let target = '';
      for (const k of TARGET_KEYS) { const v = str(input?.[k]); if (v !== null) { target = v; break; } }
      const failed = str(state?.['status']) === 'error';
      return { tag: 'tool', text: clean(`${name} ${target}`), tone: failed ? 'error' : 'info' };
    }
    case 'error': {
      const e = obj(ev['error']);
      const msg = str(obj(e?.['data'])?.['message']) ?? str(e?.['message']) ?? str(e?.['name']) ?? 'error';
      return { tag: 'error', text: clean(msg), tone: 'error' };
    }
    default: return { tag: 'event', text: clean(type), tone: 'info' };
  }
}
