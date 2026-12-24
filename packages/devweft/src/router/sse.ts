// SSE relay for the free-model router (free-model-router 3.8; ADR-045).
// Events before the first answer content are held back, so the service can
// still fail over to another source while nothing has reached the client.
// Once content flows, every event is forwarded unchanged; the stream always
// ends with exactly one `data: [DONE]`.

export interface RelayResult {
  firstByteSent: boolean;
  completed: boolean;
  error?: string;
  usage?: { promptTokens?: number; completionTokens?: number };
}

const DONE = 'data: [DONE]\n\n';

export function errorEvent(message: string): string {
  return `data: ${JSON.stringify({ error: { message, type: 'upstream_error' } })}\n\n`;
}

interface Parsed {
  done: boolean;
  json: Record<string, unknown> | null;
}

function parseEvent(event: string): Parsed {
  const data = event
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).replace(/^ /, ''))
    .join('\n');
  if (data.trim() === '[DONE]') return { done: true, json: null };
  if (data === '') return { done: false, json: null };
  try {
    const value = JSON.parse(data) as unknown;
    return { done: false, json: value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null };
  } catch {
    return { done: false, json: null };
  }
}

function hasContent(json: Record<string, unknown>): boolean {
  const choices = json['choices'];
  if (!Array.isArray(choices)) return false;
  return choices.some((choice) => {
    const delta = (choice as { delta?: Record<string, unknown> } | null)?.delta;
    if (delta === undefined || delta === null) return false;
    const text = (key: string): boolean => typeof delta[key] === 'string' && (delta[key] as string) !== '';
    return text('content') || text('reasoning') || text('reasoning_content') || (Array.isArray(delta['tool_calls']) && delta['tool_calls'].length > 0);
  });
}

function errorMessage(json: Record<string, unknown>): string | null {
  const error = json['error'];
  if (error === undefined || error === null) return null;
  if (typeof error === 'string') return error;
  const message = (error as { message?: unknown }).message;
  return typeof message === 'string' ? message : 'upstream error';
}

export async function relayStream(
  body: ReadableStream<Uint8Array> | AsyncIterable<Uint8Array>,
  write: (chunk: string) => void | Promise<void>,
  opts?: { signal?: AbortSignal },
): Promise<RelayResult> {
  const decoder = new TextDecoder();
  const pending: string[] = [];
  let buffer = '';
  let firstByteSent = false;
  let doneSent = false;
  let usage: RelayResult['usage'];

  const result = (extra: Partial<RelayResult>): RelayResult => ({ firstByteSent, completed: false, ...(usage ? { usage } : {}), ...extra });

  const flush = async (): Promise<void> => {
    for (const event of pending.splice(0)) await write(event);
  };

  /** Returns a failure message when an error event arrives before any content. */
  const handle = async (event: string): Promise<string | null> => {
    if (doneSent || event.trim() === '') return null;
    const parsed = parseEvent(event);
    const text = `${event}\n\n`;
    if (parsed.done) {
      await flush();
      await write(DONE);
      doneSent = true;
      return null;
    }
    if (parsed.json !== null) {
      const failure = errorMessage(parsed.json);
      if (failure !== null && !firstByteSent) return failure;
      const u = parsed.json['usage'] as { prompt_tokens?: unknown; completion_tokens?: unknown } | undefined;
      if (u !== undefined && u !== null) {
        usage = {
          ...(typeof u.prompt_tokens === 'number' ? { promptTokens: u.prompt_tokens } : {}),
          ...(typeof u.completion_tokens === 'number' ? { completionTokens: u.completion_tokens } : {}),
        };
      }
      if (!firstByteSent && hasContent(parsed.json)) {
        firstByteSent = true;
        await flush();
      }
    }
    if (firstByteSent) await write(text);
    else pending.push(text);
    return null;
  };

  try {
    for await (const bytes of body as AsyncIterable<Uint8Array>) {
      if (opts?.signal?.aborted) throw new Error('client aborted');
      buffer += decoder.decode(bytes, { stream: true }).replace(/\r\n/g, '\n');
      let cut = buffer.indexOf('\n\n');
      while (cut !== -1) {
        const failure = await handle(buffer.slice(0, cut));
        if (failure !== null) return result({ error: failure });
        buffer = buffer.slice(cut + 2);
        cut = buffer.indexOf('\n\n');
      }
    }
    buffer += decoder.decode().replace(/\r\n/g, '\n');
    const failure = await handle(buffer);
    if (failure !== null) return result({ error: failure });
    // Clean end: anything held back is the whole (content-free) answer.
    await flush();
    if (!doneSent) {
      await write(DONE);
      doneSent = true;
    }
    return result({ completed: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (!firstByteSent) return result({ error: message });
    await write(errorEvent(message));
    if (!doneSent) await write(DONE);
    return result({ error: message });
  }
}
