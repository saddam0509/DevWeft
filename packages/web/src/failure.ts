// Failure-state mapping (M5-01): every API failure becomes one explicit UI
// state — unreachable (retry), not-admitted (re-run `devweft ui`, never a
// redirect loop), envelope error (message passthrough), or empty. Pure.

export type FailureInput =
  | { kind: 'network' }
  | { kind: 'envelope'; status: number; code: string; message: string }
  | { kind: 'empty' };

export type FailureState =
  | { kind: 'unreachable'; message: string; retryable: true }
  | { kind: 'not-admitted'; message: string; retryable: false }
  | { kind: 'error'; message: string; retryable: false }
  | { kind: 'empty'; message: string; retryable: false };

const NOT_ADMITTED_CODES = new Set([
  'unauthenticated',
  'insufficient-scope',
  'bad-host',
  'bad-origin',
  'ui-origin-required',
  'bootstrap-token-reused',
]);

export function classifyFailure(input: FailureInput): FailureState {
  switch (input.kind) {
    case 'network':
      return {
        kind: 'unreachable',
        message: 'Controller unreachable. Is `devweft serve` running?',
        retryable: true,
      };
    case 'empty':
      return { kind: 'empty', message: 'Nothing here yet.', retryable: false };
    case 'envelope':
      if (input.status === 401 || input.status === 403 || NOT_ADMITTED_CODES.has(input.code)) {
        return {
          kind: 'not-admitted',
          message: 'Not admitted. Re-run `devweft ui` to open a fresh session.',
          retryable: false,
        };
      }
      return { kind: 'error', message: input.message, retryable: false };
  }
}

/** A lazy chunk from an older build is gone after an update: only a reload helps. */
export function isStaleChunkError(error: Error): boolean {
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(error.message);
}
