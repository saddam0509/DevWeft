// Rendering helpers (ADR-020 as amended by ADR-038, DW-022): untrusted
// output is printed as data — terminal control sequences are stripped,
// never interpreted; `--json` emits exactly one JSON object per line.
// Node built-ins only; no packages.

import type { KeySpec } from '../config/index.ts';

/**
 * Strip terminal control sequences and C0/C1 control characters (except
 * tab and newline) so log/task text can never act on the terminal.
 */
export function sanitize(text: string): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const ch = text[i] as string;
    if (ch === '\u001b') {
      const next = text[i + 1];
      if (next === '[') {
        // CSI: consume until the final byte (0x40–0x7e).
        i += 2;
        while (i < text.length) {
          const code = text.charCodeAt(i);
          i += 1;
          if (code >= 0x40 && code <= 0x7e) break;
        }
        continue;
      }
      if (next === ']') {
        // OSC: consume until BEL or ST (ESC \).
        i += 2;
        while (i < text.length) {
          if (text[i] === '\u0007') { i += 1; break; }
          if (text[i] === '\u001b' && text[i + 1] === '\\') { i += 2; break; }
          i += 1;
        }
        continue;
      }
      // ESC followed by a single intermediate character.
      i += 2;
      continue;
    }
    const code = text.charCodeAt(i);
    if (code === 0x09 || code === 0x0a) {
      out += ch;
      i += 1;
      continue;
    }
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) {
      i += 1;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

/**
 * Human-renderer status word (R-K12 F1). The scheduler promotes `draft` to
 * `ready` on its next tick (about a second), so a freshly planned task is
 * honestly labelled; JSON output keeps the raw state.
 */
export function humanTaskStatus(status: string, dependencies: readonly string[] = []): string {
  // A draft with dependencies stays a draft until they are done: name them
  // instead of the generic "objective and acceptance" reason.
  if (status === 'draft' && dependencies.length > 0) return `draft (waits for ${dependencies.join(', ')}; starts on its own once ${dependencies.length === 1 ? 'it is' : 'they are'} done)`;
  // ORC-19: a complete draft is promoted and may dispatch within a second;
  // say so instead of implying it waits.
  return status === 'draft' ? 'draft (starts on the next scheduler tick once objective and acceptance are set; `devweft task hold-draft <id>` keeps it a draft)' : status;
}

/** One JSON object on exactly one line (no embedded newlines). */
export function jsonLine(value: unknown): string {
  return JSON.stringify(value);
}

/**
 * Parse a CLI string value per the config schema kind. Throws on a value
 * the kind cannot represent (NaN, negative where a minimum applies,
 * non-boolean spelling, value outside the enum).
 */
export function parseConfigValue(spec: KeySpec, raw: string): string | number | boolean | string[] {
  switch (spec.kind) {
    case 'string':
      return raw;
    case 'string-enum': {
      if (!(spec.enumValues ?? []).includes(raw)) {
        throw new Error(`"${raw}" is not one of ${(spec.enumValues ?? []).join(', ')} for ${spec.key}`);
      }
      return raw;
    }
    case 'boolean': {
      if (raw === 'true') return true;
      if (raw === 'false') return false;
      throw new Error(`"${raw}" is not a boolean (use true or false) for ${spec.key}`);
    }
    case 'number': {
      const n = Number(raw);
      if (!Number.isFinite(n)) throw new Error(`"${raw}" is not a number for ${spec.key}`);
      if (spec.minimum !== undefined && n < spec.minimum) {
        throw new Error(`${n} is below the minimum ${spec.minimum} for ${spec.key}`);
      }
      return n;
    }
    case 'string-array': {
      if (raw === '') return [];
      // JSON-array spelling (M8-05, #79): the runbook's
      // `config set allowedRunners '["local/fake-runner"]'` must store the
      // array it names, not the bracketed text as one element. A value
      // starting with `[` is parsed as JSON and must be a string array;
      // malformed JSON is refused rather than stored as text. The comma
      // form below keeps working for hand-typed values.
      if (raw.trim().startsWith('[')) {
        let parsed: unknown;
        try {
          parsed = JSON.parse(raw);
        } catch {
          throw new Error(`"${raw}" is not a valid JSON array for ${spec.key}`);
        }
        if (!Array.isArray(parsed) || !parsed.every((v) => typeof v === 'string')) {
          throw new Error(`"${raw}" is not a JSON array of strings for ${spec.key}`);
        }
        return (parsed as string[]).map((s) => s.trim()).filter((s) => s !== '');
      }
      return raw.split(',').map((s) => s.trim()).filter((s) => s !== '');
    }
    case 'roles': {
      // M9-04: `config set roles '<json>'` — the object is parsed here and
      // validated by the config write path (setConfigValue). Managed
      // day-to-day through `devweft roles`, never hand-edited JSON.
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        throw new Error(`"${raw}" is not valid JSON for ${spec.key}`);
      }
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error(`roles value must be a JSON object for ${spec.key}`);
      }
      return parsed as never;
    }
    default:
      throw new Error(`unsupported config kind for ${spec.key}`);
  }
}
