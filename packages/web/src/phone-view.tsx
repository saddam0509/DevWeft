// Settings "Phone" panel (phone-control, ADR-046): install help, passkey
// and notifications for a remote session.
import { Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { disablePush, enablePush, getRemoteMe, passkeyProblem, phoneEnv, pushProblem, pushSubscribed, registerPasskey, type RemoteMe } from './phone.ts';
import { btnClass } from './primitives-view.ts';

export function PhonePanel() {
  const [me, setMe] = useState<RemoteMe | null>(null);
  const [passkey, setPasskey] = useState(false);
  const [push, setPush] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    void getRemoteMe().then((value) => {
      setMe(value);
      if (!value?.remote) return;
      setPasskey(value.passkey);
      if (!pushProblem(phoneEnv())) void pushSubscribed().then((on) => setPush(on && value.push));
    });
  }, []);

  if (!me) return null;

  const run = async (action: () => Promise<void>, done: () => void, text: string) => {
    setBusy(true);
    setStatus('');
    try {
      await action();
      done();
      setStatus(text);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    }
    setBusy(false);
  };

  const env = me.remote ? phoneEnv() : null;
  const noPasskey = env ? passkeyProblem(env) : null;
  const noPush = env ? pushProblem(env) : null;

  return (
    <div className="ov-entry" role="region" aria-label="Phone">
      <h3 className="ov-label ov-caps"><Smartphone size={14} aria-hidden="true" /> Phone</h3>
      {!me.remote ? (
        <p className="ov-muted">Open DevWeft on your phone through your private network to set it up. See the phone guide.</p>
      ) : (
        <dl className="settings-paths">
          <div>
            <dt>Install</dt>
            <dd>{typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches ? 'Installed' : 'Android: choose “Install app” in the browser menu. iPhone: tap Share, then “Add to Home Screen”.'}</dd>
          </div>
          <div>
            <dt>Passkey</dt>
            <dd>
              {noPasskey ?? (passkey ? 'Registered' : (
                <button type="button" className={btnClass('secondary', 'btn-sm')} disabled={busy} aria-label="Register a passkey"
                  onClick={() => void run(registerPasskey, () => setPasskey(true), 'Passkey registered.')}>Register</button>
              ))}
            </dd>
          </div>
          <div>
            <dt>Notifications</dt>
            <dd>
              {noPush ?? (
                <button type="button" className={btnClass('secondary', 'btn-sm')} disabled={busy} aria-label={push ? 'Turn off notifications' : 'Turn on notifications'}
                  onClick={() => void run(push ? disablePush : enablePush, () => setPush(!push), push ? 'Notifications are off.' : 'Notifications are on.')}>
                  {push ? 'Turn off' : 'Turn on'}
                </button>
              )}
            </dd>
          </div>
        </dl>
      )}
      <p role="status" aria-live="polite" className="ov-muted">{status}</p>
    </div>
  );
}
