// Settings area › Device section (R-N05, DW-016; ADR-023/019): sourced readings
// from `GET /v1/device` — CPU, RAM, GPU/VRAM, disk — with the sample age
// from the fetch timestamp, the recommended worker count + reasons, and
// a refresh/retry control. Unknown values render `--`, never a guess
// (device-view-model). All parsing lives in the pure model; this file is
// the thin renderer + fetch/effects.
import { useCallback, useEffect, useState } from 'react';
import { getDeviceSnapshot } from './api.ts';
import type { FailureState } from './failure.ts';
import {
  deviceRows,
  parseDeviceSnapshot,
  sampleAgeLabel,
  type DeviceSnapshotView,
} from './device-view-model.ts';

type DeviceState =
  | { kind: 'loading' }
  | { kind: 'ready'; snap: DeviceSnapshotView; fetchedAt: number }
  | { kind: 'malformed' }
  | { kind: 'unavailable'; failure: FailureState };

export function DeviceView() {
  const [state, setState] = useState<DeviceState>({ kind: 'loading' });
  const [nonce, setNonce] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const load = useCallback(async () => {
    const result = await getDeviceSnapshot();
    if (!result.ok) {
      setState({ kind: 'unavailable', failure: result.failure });
      return;
    }
    const snap = parseDeviceSnapshot(result.value);
    setState(snap !== null ? { kind: 'ready', snap, fetchedAt: Date.now() } : { kind: 'malformed' });
  }, []);

  useEffect(() => {
    void load();
  }, [load, nonce]);

  // Sample-age clock (design D7): ages come from the fetch timestamp,
  // refreshed on the shell's 30 s tick cadence.
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const refresh = () => {
    setNowMs(Date.now());
    setNonce((n) => n + 1);
  };

  return (
    <section className="settings-page sec-view" aria-labelledby="device-heading" aria-label="Device">
      <h2 id="device-heading" className="page-title">Device</h2>
      <div className="ov-entry" role="region" aria-label="Device profile">
        <h3 className="ov-label ov-caps">Device profile</h3>
        {state.kind === 'loading' ? (
          <p role="status" className="ov-muted">Loading device profile…</p>
        ) : state.kind === 'malformed' ? (
          <>
            <p role="alert" className="fail">Device profile unavailable (malformed response).</p>
            <button className="btn btn-secondary" type="button" onClick={refresh}>Retry</button>
          </>
        ) : state.kind === 'unavailable' ? (
          <>
            <p role="alert" className="fail">Device profile unavailable: {state.failure.message}</p>
            <button className="btn btn-secondary" type="button" onClick={refresh}>Retry</button>
          </>
        ) : (
          <>
            <p role="status" className="ov-muted">{sampleAgeLabel(state.fetchedAt, nowMs)}</p>
            <table className="gb-table sec-device-table" aria-label="Device readings">
              <thead><tr><th scope="col">Reading</th><th scope="col">Value</th><th scope="col">Source</th></tr></thead>
              <tbody>
                {deviceRows(state.snap).map((row) => (
                  <tr key={row.label}>
                    <td data-label="Reading">{row.label}</td>
                    <td data-label="Value">{row.value}</td>
                    <td data-label="Source" className="ov-muted">{row.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {state.snap.gpus.length > 1 ? (
              <ul className="sec-list" aria-label="All GPUs">
                {state.snap.gpus.slice(1).map((gpu, i) => (
                  <li key={i}>{`${gpu.vendor} ${gpu.model}`.trim()}{gpu.vramMb !== null ? ` — ${Math.round(gpu.vramMb).toLocaleString('en-US')} MB` : ''}</li>
                ))}
              </ul>
            ) : null}
          </>
        )}
      </div>

      {state.kind === 'ready' ? (
        <div className="ov-entry" role="region" aria-label="Worker recommendation">
          <h3 className="ov-label ov-caps">Workers</h3>
          <p>
            Recommended: <span className="sec-mode">{state.snap.recommendation.workers}</span> worker{state.snap.recommendation.workers === 1 ? '' : 's'}
            {' '}(max {state.snap.maxWorkers}, running {state.snap.running}).
          </p>
          {state.snap.recommendation.reasons.length > 0 ? (
            <ul className="sec-list">
              {state.snap.recommendation.reasons.map((reason, i) => (
                <li key={i}>{reason}</li>
              ))}
            </ul>
          ) : null}
          <p className="ov-muted">Sandbox: {state.snap.sandboxLabel}{state.snap.sandboxReasons.length > 0 ? ` — ${state.snap.sandboxReasons.join('; ')}` : ''}</p>
        </div>
      ) : null}

      <button type="button" className="btn btn-secondary sec-refresh" onClick={refresh} disabled={state.kind === 'loading'}>
        {state.kind === 'ready' ? 'Refresh' : 'Retry'}
      </button>
    </section>
  );
}
