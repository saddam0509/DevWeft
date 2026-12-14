// Settings › Security model (R-N05, DW-019/DW-023; ADR-027/018/019):
// pure derivation of the remote-access surface — access state (hashes
// only), the pairing-code lifecycle (visible only while unexpired), the
// not-admitted mapping that hides every mutation control, and the
// read-only policy summary. No I/O: api.ts fetches, the view renders.
import type { FailureState } from './failure.ts';

export interface RemoteSessionView {
  idHash: string;
  createdAt: number;
  expiresAt: number;
}

export interface RemoteAccessView {
  enabled: boolean;
  allowedHosts: readonly string[];
  sessions: readonly RemoteSessionView[];
}

export interface PairingIssuedView {
  code: string;
  expiresAt: number;
}

export interface PolicyView {
  spendPolicy: string;
  approvalMode: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function finiteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Parse a `GET /v1/remote/access` body; null when malformed. */
export function parseRemoteAccess(value: unknown): RemoteAccessView | null {
  if (!isRecord(value)) return null;
  if (typeof value.enabled !== 'boolean') return null;
  if (!Array.isArray(value.allowedHosts) || !value.allowedHosts.every((h) => typeof h === 'string')) return null;
  if (!Array.isArray(value.sessions)) return null;
  const sessions: RemoteSessionView[] = [];
  for (const s of value.sessions) {
    if (!isRecord(s)) return null;
    if (typeof s.idHash !== 'string' || s.idHash === '') return null;
    if (!finiteNumber(s.createdAt) || !finiteNumber(s.expiresAt)) return null;
    sessions.push({ idHash: s.idHash, createdAt: s.createdAt, expiresAt: s.expiresAt });
  }
  return {
    enabled: value.enabled,
    allowedHosts: [...value.allowedHosts],
    sessions,
  };
}

/** Parse a `POST /v1/remote/pairing` body; null when malformed (no code shown). */
export function parsePairingIssued(value: unknown): PairingIssuedView | null {
  if (!isRecord(value)) return null;
  if (typeof value.code !== 'string' || value.code === '') return null;
  if (!finiteNumber(value.expiresAt)) return null;
  return { code: value.code, expiresAt: value.expiresAt };
}

/** Parse the local-models route's `policy` block; null when malformed. */
export function parsePolicy(value: unknown): PolicyView | null {
  if (!isRecord(value)) return null;
  if (typeof value.spendPolicy !== 'string' || value.spendPolicy === '') return null;
  if (typeof value.approvalMode !== 'string' || value.approvalMode === '') return null;
  return { spendPolicy: value.spendPolicy, approvalMode: value.approvalMode };
}

/**
 * The pairing code renders only while unexpired (design D2): at/after
 * `expiresAt` the view clears state and the code leaves the DOM.
 */
export function pairingCodeVisible(issued: PairingIssuedView | null, nowMs: number): boolean {
  return issued !== null && nowMs < issued.expiresAt;
}

/** Countdown label for the issued panel; empty once expired. */
export function pairingCountdownLabel(issued: PairingIssuedView, nowMs: number): string {
  const remainingMs = issued.expiresAt - nowMs;
  if (remainingMs <= 0) return '';
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `Expires in ${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Short hash prefix naming a session row (matches server event payloads). */
export function sessionPrefix(idHash: string): string {
  return idHash.slice(0, 12);
}

/** One-line remote-mode summary; off by default and never public (DW-019). */
export function remoteModeLine(view: RemoteAccessView): string {
  if (!view.enabled) return 'Off';
  const hosts = view.allowedHosts.join(', ');
  return hosts === '' ? 'On' : `On — ${hosts}`;
}

/** The Security tab may offer mutations only on a live, admitted load. */
export function canMutate(failure: FailureState | null): boolean {
  return failure === null;
}

/** Read-only policy rows: config values or `--`, never a guessed default. */
export function policyRows(
  policy: PolicyView | null,
  sandboxLabel: string | null,
): ReadonlyArray<{ label: string; value: string }> {
  return [
    { label: 'Spend policy', value: policy?.spendPolicy ?? '--' },
    { label: 'Sandbox level', value: sandboxLabel ?? '--' },
    { label: 'Approval default', value: policy?.approvalMode ?? '--' },
  ];
}
