// Live connection state (web-premium-shell, WUX-05; ADR-018): a pure
// reducer over the app-level `/v1/events` stream and the `/v1/version`
// probe, so the top bar never says "Connected" after the controller
// stopped. Stream error → Reconnecting at once; no reopen within
// RECONNECT_GRACE_MS, or a failed probe → Offline; reopen → Connected.

import { classifyFailure, type FailureState } from './failure.ts';

export type ConnectionState = 'checking' | 'online' | 'reconnecting' | 'unreachable';

export type ConnectionEvent =
  | { type: 'open' }
  | { type: 'error' }
  | { type: 'probe-ok' }
  | { type: 'probe-fail' }
  | { type: 'timeout' }
  | { type: 'offline' };

export const RECONNECT_GRACE_MS = 10_000;

export function nextConnection(state: ConnectionState, event: ConnectionEvent): ConnectionState {
  switch (event.type) {
    case 'open':
      return 'online';
    case 'error':
      // Before the first open, an error is a failed connect, not a drop.
      return state === 'online' ? 'reconnecting' : state === 'checking' ? 'reconnecting' : state;
    case 'probe-ok':
      // A reachable controller with a dropped stream is still reconnecting.
      return state === 'checking' ? 'online' : state === 'unreachable' ? 'reconnecting' : state;
    case 'probe-fail':
    case 'offline':
      return 'unreachable';
    case 'timeout':
      return state === 'reconnecting' ? 'unreachable' : state;
  }
}

export interface ConnectionCopy {
  label: string;
  tone: 'success' | 'warning' | 'danger' | 'neutral';
  detail: string;
}

export function connectionCopy(state: ConnectionState): ConnectionCopy {
  switch (state) {
    case 'online':
      return { label: 'Connected', tone: 'success', detail: 'Live updates from the controller are streaming.' };
    case 'reconnecting':
      return { label: 'Reconnecting', tone: 'warning', detail: 'The live event stream dropped. Retrying…' };
    case 'unreachable':
      return { label: 'Offline', tone: 'danger', detail: 'The controller is not answering. Start it with `devweft start`, then retry.' };
    case 'checking':
      return { label: 'Connecting', tone: 'neutral', detail: 'Connecting to the controller…' };
  }
}

/**
 * WUX-14: while the controller is unreachable the page shows this one failure
 * (one Retry) instead of each panel's own error; null otherwise.
 */
export function pageLevelFailure(state: ConnectionState): FailureState | null {
  return state === 'unreachable' ? classifyFailure({ kind: 'network' }) : null;
}
