// Idempotent SGR mouse-mode lifecycle helper (tui-mouse-support).
// Guarantees clean terminal teardown on quit, signals, crashes, and process exit
// so Windows Terminal / PowerShell PSReadLine never gets flooded with raw escape codes.

import { splitSgrMouseStreamChunk } from './mouse.ts';

export const MOUSE_ENABLE_SEQ = '\x1b[?1000h\x1b[?1006h';
export const MOUSE_DISABLE_SEQ = '\x1b[?1000l\x1b[?1006l';

export interface MouseModeOptions {
  stdout: { write(chunk: string): unknown; isTTY?: boolean };
  enabled?: boolean;
  env?: NodeJS.ProcessEnv;
}

/** Determine whether mouse tracking should be enabled for this session. */
export function shouldEnableMouse(options: MouseModeOptions): boolean {
  if (options.enabled === false) return false;
  if (!options.stdout.isTTY) return false;
  const env = options.env ?? process.env;
  if (env.DEVWEFT_TUI_MOUSE === '0' || env.DEVWEFT_TUI_MOUSE === 'false') return false;
  return true;
}

/**
 * Enable SGR mouse tracking on an interactive TTY and return an idempotent
 * `disable()` handle. Safe to call multiple times from exit/signal hooks.
 */
export function enableMouseMode(options: MouseModeOptions): { active: boolean; disable: () => void } {
  if (!shouldEnableMouse(options)) {
    return { active: false, disable: () => {} };
  }
  let disabled = false;
  const disable = (): void => {
    if (disabled) return;
    disabled = true;
    try {
      options.stdout.write(MOUSE_DISABLE_SEQ);
    } catch {
      // Stream already closed during shutdown: ignore safely.
    }
  };
  options.stdout.write(MOUSE_ENABLE_SEQ);
  return { active: true, disable };
}

export interface MouseFilterStdin {
  emit(event: string | symbol, ...args: unknown[]): boolean;
}

/**
 * Filter SGR mouse sequences out of a stdin-like emitter before listeners
 * (Ink's keyboard parser included) see them, forwarding each parsed event to
 * `onEvent`. Ordinary keys, paste and arrow-key escapes pass through intact.
 * Returns an uninstall function that restores the original `emit`.
 */
export function installMouseInputFilter(
  stdin: MouseFilterStdin,
  onEvent: (event: import('./mouse.ts').TuiMouseEvent) => void,
): () => void {
  const original = stdin.emit.bind(stdin);
  let pending = '';
  const patched = ((event: string | symbol, ...args: unknown[]): boolean => {
    if (event === 'data') {
      const raw = args[0];
      const chunk = typeof raw === 'string' ? raw : Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw ?? '');
      const split = splitSgrMouseStreamChunk(pending, chunk);
      pending = split.pending;
      for (const ev of split.events) onEvent(ev);
      if (split.text === '') return false;
      if (split.text === chunk) return original(event, ...args);
      return original(event, Buffer.from(split.text, 'utf8'));
    }
    return original(event, ...args);
  }) as MouseFilterStdin['emit'];
  stdin.emit = patched;
  return () => {
    if (stdin.emit === patched) stdin.emit = original as MouseFilterStdin['emit'];
  };
}
