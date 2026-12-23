// Run settings (web-only-journey): the few config keys the controller lets the
// web write (PUT /v1/config/:key, local human only). Spend, sandbox, egress,
// gateway and editor keys stay CLI-only.
import { useEffect, useState } from 'react';
import { getJsonShared, sendJson } from './api.ts';
import { btnClass } from './primitives-view.ts';

const FIELDS = [
  { key: 'maxWorkers', label: 'Parallel workers', hint: 'How many agents may run at once.', type: 'number' },
  { key: 'stallMinutes', label: 'Stall after (minutes)', hint: 'Idle time before a running attempt counts as stalled.', type: 'number' },
  { key: 'testCommand', label: 'Test command', hint: 'Run after each task, e.g. npm test. Empty: none.', type: 'text' },
] as const;

export function RunSettings({ canWrite }: { canWrite: boolean }) {
  const [values, setValues] = useState<Record<string, string> | null>(null);
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void getJsonShared('/v1/config').then((r) => {
      if (!r.ok) return;
      const v = (r.value as { values?: Record<string, unknown> }).values ?? {};
      const next = Object.fromEntries(FIELDS.map((f) => [f.key, v[f.key] === undefined ? '' : String(v[f.key])]));
      setValues(next);
      setSaved(next);
    });
  }, []);
  if (values === null) return null;

  const save = async () => {
    setBusy(true);
    setMessage(null);
    for (const f of FIELDS) {
      if (values[f.key] === saved[f.key]) continue;
      const value = f.type === 'number' ? Number(values[f.key]) : values[f.key];
      const r = await sendJson(`/v1/config/${f.key}`, 'PUT', { value });
      if (!r.ok) { setBusy(false); setMessage({ ok: false, text: `${f.label}: ${r.serverMessage ?? r.failure.message}` }); return; }
    }
    setSaved(values);
    setBusy(false);
    setMessage({ ok: true, text: 'Saved. The controller uses the new values now.' });
  };
  const dirty = FIELDS.some((f) => values[f.key] !== saved[f.key]);

  return (
    <div className="ov-entry" role="region" aria-label="Run settings">
      <h3 className="ov-label ov-caps">Run settings</h3>
      <div className="run-settings">
        {FIELDS.map((f) => (
          <label key={f.key} className="run-settings-field">
            <span>{f.label}</span>
            <input className="input" type={f.type} min={f.type === 'number' ? 1 : undefined} value={values[f.key]} disabled={!canWrite || busy}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} />
            <span className="ov-muted">{f.hint}</span>
          </label>
        ))}
      </div>
      <button type="button" className={btnClass('primary', 'btn-sm')} disabled={!canWrite || busy || !dirty} onClick={() => void save()}>{busy ? 'Saving…' : 'Save'}</button>
      {message ? <p role={message.ok ? 'status' : 'alert'} className={message.ok ? 'ov-muted' : 'review-refusal'}>{message.text}</p> : null}
    </div>
  );
}
