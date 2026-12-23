// Settings area › Security section (R-N05, DW-019/DW-023; ADR-027/018/019):
// remote-access state from `GET /v1/remote/access` (off by default,
// never public), pairing-code issuance with a hard lifecycle — the code
// shows only while unexpired, leaves the DOM at expiry/close/unmount,
// and is never logged or stored — paired sessions with confirm-gated
// revoke, and the read-only policy summary. All decisions live in the
// pure security-model; this file is the thin renderer + fetch/effects.
import { useCallback, useEffect, useRef, useState } from 'react';
import { getDeviceSnapshot, getLocalModels, getRemoteAccess, issuePairingCode, revokeRemoteSession } from './api.ts';
import type { FailureState } from './failure.ts';
import {
  canMutate,
  pairingCodeVisible,
  pairingCountdownLabel,
  parsePairingIssued,
  parsePolicy,
  parseRemoteAccess,
  policyRows,
  remoteModeLine,
  sessionPrefix,
  type PairingIssuedView,
  type PolicyView,
  type RemoteAccessView,
} from './security-model.ts';
import { parseDeviceSnapshot } from './device-view-model.ts';

type AccessState =
  | { kind: 'loading' }
  | { kind: 'ready'; view: RemoteAccessView }
  | { kind: 'malformed' }
  | { kind: 'unavailable'; failure: FailureState };

function fmtTime(ms: number): string {
  return new Date(ms).toLocaleString();
}

export function SecurityView() {
  const [access, setAccess] = useState<AccessState>({ kind: 'loading' });
  const [policy, setPolicy] = useState<PolicyView | null>(null);
  const [sandboxLabel, setSandboxLabel] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [issued, setIssued] = useState<PairingIssuedView | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [issueFailure, setIssueFailure] = useState<string | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [confirmHash, setConfirmHash] = useState<string | null>(null);
  const [revokingHash, setRevokingHash] = useState<string | null>(null);
  const [revokeFailure, setRevokeFailure] = useState<string | null>(null);
  const tickRef = useRef<number | null>(null);

  const load = useCallback(async () => {
    const [acc, dev, local] = await Promise.all([getRemoteAccess(), getDeviceSnapshot(), getLocalModels()]);
    if (dev.ok) {
      const snap = parseDeviceSnapshot(dev.value);
      if (snap !== null) setSandboxLabel(snap.sandboxLabel);
    }
    if (local.ok) {
      const body = local.value as { policy?: unknown } | null;
      setPolicy(parsePolicy(body?.policy));
    }
    if (!acc.ok) {
      setAccess({ kind: 'unavailable', failure: acc.failure });
      return;
    }
    const view = parseRemoteAccess(acc.value);
    setAccess(view !== null ? { kind: 'ready', view } : { kind: 'malformed' });
  }, []);

  useEffect(() => {
    void load();
  }, [load, reloadNonce]);

  // Countdown tick + hard removal at expiry (design D2). The interval
  // exists only while a code is issued; unmount clears it, and expiry
  // clears the state so the code leaves the DOM.
  const issuedExpiry = issued?.expiresAt ?? null;
  useEffect(() => {
    if (issuedExpiry === null) return;
    tickRef.current = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      if (tickRef.current !== null) window.clearInterval(tickRef.current);
      tickRef.current = null;
    };
  }, [issuedExpiry]);

  useEffect(() => {
    if (issued !== null && !pairingCodeVisible(issued, nowMs)) {
      setIssued(null);
      setReloadNonce((n) => n + 1);
    }
  }, [issued, nowMs]);

  const admitted = access.kind === 'ready';
  const failure: FailureState | null =
    access.kind === 'unavailable' ? access.failure : null;
  const mayMutate = admitted && canMutate(failure);

  const onIssue = async () => {
    if (issuing || !mayMutate) return;
    setIssuing(true);
    setIssueFailure(null);
    try {
      const result = await issuePairingCode();
      if (!result.ok) {
        setIssueFailure(result.failure.message);
        return;
      }
      const parsed = parsePairingIssued(result.value);
      if (parsed === null) {
        setIssueFailure('The controller responded without a pairing code; none was shown.');
        return;
      }
      setIssued(parsed);
      setNowMs(Date.now());
    } finally {
      setIssuing(false);
    }
  };

  const onCloseCode = () => {
    setIssued(null);
  };

  const onRevoke = async (idHash: string) => {
    if (revokingHash !== null || !mayMutate) return;
    setRevokingHash(idHash);
    setRevokeFailure(null);
    try {
      const result = await revokeRemoteSession(idHash);
      if (!result.ok) {
        setRevokeFailure(result.serverMessage ?? result.failure.message);
        return;
      }
      setConfirmHash(null);
      setReloadNonce((n) => n + 1);
    } finally {
      setRevokingHash(null);
    }
  };

  const codeVisible = issued !== null && pairingCodeVisible(issued, nowMs);

  return (
    <section className="settings-page sec-view" aria-labelledby="security-heading" aria-label="Security">
      <h2 id="security-heading" className="page-title">Security</h2>
      <div className="ov-entry" role="region" aria-label="Remote access">
        <h3 className="ov-label ov-caps">Remote access</h3>
        {access.kind === 'loading' ? (
          <p role="status" className="ov-muted">Loading remote-access state…</p>
        ) : access.kind === 'malformed' ? (
          <p role="alert" className="fail">Remote-access state unavailable (malformed response).</p>
        ) : access.kind === 'unavailable' ? (
          <p role="alert" className="fail">Remote-access state unavailable: {access.failure.message}</p>
        ) : (
          <>
            <p className="sec-mode">{remoteModeLine(access.view)}</p>
            <p className="ov-muted">
              Remote mode is off by default and never public. Pairing is issued here, redeemed on an
              allowed device, and can be revoked at any time.
            </p>
            {mayMutate ? (
              <button type="button" className="btn btn-primary" onClick={() => void onIssue()} disabled={issuing}>
                {issuing ? 'Creating…' : 'Create pairing code'}
              </button>
            ) : null}
          </>
        )}
      </div>

      {codeVisible && issued !== null ? (
        <div className="ov-entry sec-code-panel" role="region" aria-label="Pairing code">
          <h3 className="ov-label ov-caps">Pairing code</h3>
          <p className="sec-code" aria-label="One-time pairing code">{issued.code}</p>
          <p role="status" className="ov-muted">{pairingCountdownLabel(issued, nowMs)}</p>
          <p className="ov-muted">Single-use. Enter it on the remote device before it expires.</p>
          <button className="btn btn-secondary" type="button" onClick={onCloseCode}>Close</button>
        </div>
      ) : null}
      {issueFailure !== null ? (
        <p role="alert" className="fail sec-failure">Could not create a pairing code: {issueFailure}</p>
      ) : null}

      {access.kind === 'ready' ? (
        <div className="ov-entry" role="region" aria-label="Paired devices">
          <h3 className="ov-label ov-caps">Paired devices</h3>
          {access.view.sessions.length === 0 ? (
            <p className="ov-muted">No paired devices.</p>
          ) : (
            <table className="gb-table sec-sessions" aria-label="Paired devices list">
              <thead><tr><th scope="col">Session</th><th scope="col">Paired</th><th scope="col">Expires</th><th scope="col">Action</th></tr></thead>
              <tbody>
                {access.view.sessions.map((s) => (
                  <tr key={s.idHash}>
                    <td data-label="Session" className="task-id">{sessionPrefix(s.idHash)}</td>
                    <td data-label="Paired">{fmtTime(s.createdAt)}</td>
                    <td data-label="Expires">{fmtTime(s.expiresAt)}</td>
                    <td data-label="Action">
                      {mayMutate ? (
                        confirmHash === s.idHash ? (
                          <span className="sec-confirm">
                            <span>Revoke session {sessionPrefix(s.idHash)}?</span>{' '}
                            <button
                              type="button"
                              className="btn btn-destructive btn-sm"
                              onClick={() => void onRevoke(s.idHash)}
                              disabled={revokingHash !== null}
                            >
                              {revokingHash === s.idHash ? 'Revoking…' : 'Confirm revoke'}
                            </button>{' '}
                            <button className="btn btn-secondary btn-sm" type="button" onClick={() => setConfirmHash(null)} disabled={revokingHash !== null}>
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button className="btn btn-danger-outline btn-sm" type="button" onClick={() => { setConfirmHash(s.idHash); setRevokeFailure(null); }}>
                            Revoke
                          </button>
                        )
                      ) : (
                        <span className="ov-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {revokeFailure !== null ? (
            <p role="alert" className="fail sec-failure">Revoke failed: {revokeFailure}</p>
          ) : null}
        </div>
      ) : null}

      <div className="ov-entry" role="region" aria-label="Policy summary">
        <h3 className="ov-label ov-caps">Policy</h3>
        <dl className="sec-policies">
          {policyRows(policy, sandboxLabel).map((row) => (
            <div key={row.label} className="sec-policy-row">
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
        <p className="ov-muted">Read-only. Change spend, sandbox and approval settings from the terminal.</p>
      </div>
    </section>
  );
}
