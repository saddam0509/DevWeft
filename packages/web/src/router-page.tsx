// Free router page container (free-model-router 7.3; ADR-045, DW-024).
// Loads /v1/router/sources and /v1/router/endpoint, owns the actions
// (enable, consent with the terms shown first, key attach, retry, order)
// and copies the router token only on request. The server stays
// authoritative: a refusal is shown as the notice, never hidden.
import { useCallback, useEffect, useState } from 'react';
import { failureHeading } from './setup-model.ts';
import { getJsonShared, addVaultKey, listVaultKeys, postJson, putJson, sendJson, type VaultKeyView } from './api.ts';
import { manualOrderFrom, moveSource, routerRows, type RouterSourceApi, type RouterSourceRow, type RouterSourcesApi } from './router-model.ts';
import { RouterPage, type RouterPageProps } from './router-view.ts';
import { Field, ModalDialog, btnClass } from './primitives-view.ts';

interface EndpointApi {
  running: boolean;
  reason: string | null;
  baseUrl: string;
  tokenMasked: string | null;
  snippets: Array<{ id: string; label: string; code: string }>;
}

type Dialog = { kind: 'consent'; source: RouterSourceApi } | { kind: 'connect'; source: RouterSourceApi } | null;

export function RouterPageContainer({ onNotice, onOpenVault }: { onNotice: (text: string) => void; onOpenVault: () => void }) {
  const [api, setApi] = useState<RouterSourcesApi | null>(null);
  const [endpoint, setEndpoint] = useState<EndpointApi | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [now, setNow] = useState(() => Date.now());

  const reload = useCallback(async () => {
    const [s, e] = await Promise.all([getJsonShared('/v1/router/sources'), getJsonShared('/v1/router/endpoint')]);
    if (!s.ok) {
      setError(failureHeading(s.failure));
      return;
    }
    setApi(s.value as RouterSourcesApi);
    setEndpoint(e.ok ? (e.value as EndpointApi) : null);
    setError(null);
    setNow(Date.now());
  }, []);

  useEffect(() => { void reload(); }, [reload]);
  // Cooldown labels ("Back in 2 min") stay current without refetching.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const change = useCallback(async (run: () => Promise<{ ok: boolean; serverMessage?: string | undefined }>, done: string) => {
    const out = await run();
    onNotice(out.ok ? done : (out.serverMessage ?? 'DevWeft refused the change.'));
    await reload();
  }, [onNotice, reload]);

  const byId = (id: string): RouterSourceApi | undefined => api?.sources.find((s) => s.id === id);
  const toggle = (id: string, enabled: boolean): void => {
    void change(() => putJson(`/v1/router/sources/${encodeURIComponent(id)}`, { enabled }), `${byId(id)?.label ?? id} ${enabled ? 'turned on' : 'turned off'}.`);
  };

  const props: RouterPageProps = {
    rows: api === null ? (error === null ? null : []) : routerRows(api, now),
    error,
    mode: api?.mode ?? 'auto',
    endpoint: endpoint?.running ? { baseUrl: endpoint.baseUrl, tokenMasked: endpoint.tokenMasked ?? '', snippets: endpoint.snippets } : null,
    routerOff: endpoint === null ? null : endpoint.running ? null : (endpoint.reason ?? 'The free router is off.'),
    snapshotDate: api?.snapshotDate ?? '',
    onRetry: () => { void reload(); },
    onMode: (mode) => {
      if (api === null) return;
      void change(() => putJson('/v1/router/order', mode === 'auto' ? { mode } : { mode, order: manualOrderFrom(api) }), mode === 'auto' ? 'DevWeft now orders sources automatically.' : 'Sources now follow your order.');
    },
    onMove: (id, delta) => {
      if (api === null) return;
      void change(() => putJson('/v1/router/order', { mode: 'manual', order: moveSource(manualOrderFrom(api), id, delta) }), 'Order saved.');
    },
    onReorder: (ids) => {
      if (api === null) return;
      void change(() => putJson('/v1/router/order', { mode: 'manual', order: ids }), 'Order saved.');
    },
    onToggle: toggle,
    onAction: (id, action: NonNullable<RouterSourceRow['action']>) => {
      const source = byId(id);
      if (source === undefined) return;
      if (action === 'consent') setDialog({ kind: 'consent', source });
      else if (action === 'connect' || action === 'reconnect') setDialog({ kind: 'connect', source });
      else if (action === 'enable') toggle(id, true);
      else void change(async () => {
        const out = await postJson(`/v1/router/test/${encodeURIComponent(id)}`, {});
        if (!out.ok) return out;
        const v = out.value as { ok: boolean; outcome: string };
        return v.ok ? { ok: true } : { ok: false, serverMessage: `${source.label} did not answer (${v.outcome}).` };
      }, `${source.label} answers: ready.`);
    },
    onCopyToken: () => {
      void sendJson('/v1/router/endpoint/token', 'GET').then((out) => {
        const token = out.ok ? (out.value as { token?: string | null }).token : null;
        if (typeof token !== 'string') {
          onNotice(out.ok ? 'The router is not running.' : 'Showing the token needs a person at this computer.');
          return;
        }
        void navigator.clipboard?.writeText(token).then(() => onNotice('Router token copied.'), () => onNotice('Could not copy: the browser blocked the clipboard.'));
      });
    },
  };

  return (
    <>
      <RouterPage {...props} />
      {dialog?.kind === 'consent' ? (
        <ConsentDialog
          source={dialog.source}
          onClose={() => setDialog(null)}
          onAccept={() => {
            setDialog(null);
            void change(() => putJson(`/v1/router/sources/${encodeURIComponent(dialog.source.id)}`, { consent: true, enabled: true }), `${dialog.source.label} accepted and turned on.`);
          }}
        />
      ) : null}
      {dialog?.kind === 'connect' ? (
        <ConnectDialog
          source={dialog.source}
          onOpenVault={() => { setDialog(null); onOpenVault(); }}
          onSignInOpened={() => {
            setDialog(null);
            onNotice('Finish signing in on the OpenRouter tab. This page updates when you come back.');
            window.addEventListener('focus', () => { void reload(); }, { once: true });
          }}
          onClose={() => setDialog(null)}
          onSave={(keyId, accountId) => {
            setDialog(null);
            const body: Record<string, unknown> = { keyId, enabled: true };
            if (accountId !== null) body.accountId = accountId;
            void change(() => putJson(`/v1/router/sources/${encodeURIComponent(dialog.source.id)}`, body), `${dialog.source.label} connected.`);
          }}
        />
      ) : null}
    </>
  );
}

function ConsentDialog({ source, onClose, onAccept }: { source: RouterSourceApi; onClose: () => void; onAccept: () => void }) {
  return (
    <ModalDialog labelledBy="fr-consent-title" title={`Use ${source.label}?`} onClose={onClose}>
      <p>{source.terms}</p>
      {source.warning ? <p className="fr-warning" role="note">{source.warning}</p> : null}
      {source.consentReasons.length > 0 ? <ul className="fr-reasons">{source.consentReasons.map((r) => <li key={r}>{r}</li>)}</ul> : null}
      <p className="gp-muted">If these terms change, DevWeft asks you again.</p>
      <div className="modal-actions">
        <button type="button" className={btnClass('secondary')} onClick={onClose}>Not now</button>
        <button type="button" className={btnClass('primary')} onClick={onAccept}>I agree</button>
      </div>
    </ModalDialog>
  );
}

function ConnectDialog({ source, onClose, onSave, onOpenVault, onSignInOpened }: { source: RouterSourceApi; onClose: () => void; onSave: (keyId: string, accountId: string | null) => void; onOpenVault: () => void; onSignInOpened: () => void }) {
  const [keys, setKeys] = useState<VaultKeyView[] | null>(null);
  const [keyId, setKeyId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [pasted, setPasted] = useState('');
  const [saveError, setSaveError] = useState<string | null>(null);
  const needsAccount = source.auth === 'account-and-token';
  // Cloudflare's id is 32 hex characters; the API token pasted here by mistake must be refused before it is stored.
  const accountOk = source.id === 'cloudflare' ? /^[0-9a-f]{32}$/i.test(accountId) : /^[A-Za-z0-9_-]{1,64}$/.test(accountId);
  const oauth = source.auth === 'oauth-pkce';
  // The sign-in URL is fetched up front so the click is a plain link (no popup blocker).
  const [authUrl, setAuthUrl] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [vaultLocked, setVaultLocked] = useState(false);
  useEffect(() => {
    if (!oauth) return;
    void sendJson('/v1/router/oauth/start', 'POST', {}).then((out) => {
      const url = out.ok ? (out.value as { authUrl?: unknown }).authUrl : undefined;
      if (typeof url === 'string' && url.startsWith('https://openrouter.ai/')) setAuthUrl(url);
      else {
        if (out.code === 'vault-locked') setVaultLocked(true);
        setAuthError(out.serverMessage ?? 'Sign-in is not available right now. Use a saved key instead.');
      }
    });
  }, [oauth]);
  useEffect(() => {
    void listVaultKeys().then((r) => {
      // Only keys saved for this provider can work here.
      const rows = (r.ok ? r.value.rows : []).filter((k) => k.provider === source.id);
      setKeys(rows);
      setKeyId(rows[0]?.id ?? '');
    });
  }, [source.id]);
  const canSave = (keyId !== '' || pasted.trim() !== '') && (!needsAccount || accountOk);
  const submit = async (): Promise<void> => {
    setSaveError(null);
    let id = keyId;
    if (pasted.trim() !== '') {
      const added = await addVaultKey({ provider: source.id, label: `${source.label} key`, secret: pasted.trim() });
      if (!added.ok) { setSaveError(added.failure.message); return; }
      id = added.value.id;
    }
    onSave(id, needsAccount ? accountId : null);
  };
  return (
    <ModalDialog
      labelledBy="fr-connect-title"
      title={`Connect ${source.label}`}
      onClose={onClose}
      onSubmit={(e) => { e.preventDefault(); if (canSave) void submit(); }}
    >
      {oauth ? (
        <div className="fr-oauth">
          {authUrl !== null ? (
            <a className={btnClass('primary')} href={authUrl} target="_blank" rel="noopener noreferrer" onClick={onSignInOpened}>Sign in with {source.label}</a>
          ) : authError !== null ? (
            <>
              <p role="alert">{authError}</p>
              {vaultLocked ? <button type="button" className={btnClass('primary')} onClick={onOpenVault}>Unlock vault</button> : null}
            </>
          ) : <p role="status">Preparing sign-in…</p>}
          <p className="gp-muted">DevWeft gets a key for this computer only and keeps it in your vault.</p>
          <p className="fr-oauth-or">Or use a key you saved yourself:</p>
        </div>
      ) : null}
      {source.keyUrl ? <p>Get a free key at <a href={source.keyUrl} target="_blank" rel="noopener noreferrer">{source.keyUrl}</a>, then paste it here.</p> : null}
      <Field
        id="fr-paste"
        label={`${source.label} key`}
        type="password"
        value={pasted}
        autoComplete="off"
        hint="Saved in your vault, never shown again."
        onChange={(v) => { setPasted(v); if (v !== '') setKeyId(''); }}
      />
      {keys !== null && keys.length > 0 ? (
        <div className="field">
          <label className="field-label" htmlFor="fr-key">Or a {source.label} key you saved before</label>
          <select id="fr-key" value={keyId} onChange={(e) => { setKeyId(e.target.value); if (e.target.value !== '') setPasted(''); }}>
            <option value="">Choose…</option>
            {keys.map((k) => <option key={k.id} value={k.id}>{k.label} (…{k.fingerprint.slice(-4)})</option>)}
          </select>
        </div>
      ) : null}
      {saveError !== null ? <p role="alert">{saveError}</p> : null}
      {needsAccount ? (
        <Field
          id="fr-account"
          label="Account id"
          value={accountId}
          required
          autoComplete="off"
          hint={source.id === 'cloudflare' ? 'The 32-character Account ID on your Cloudflare dashboard (not the API token).' : "Shown on your provider's dashboard. Letters, digits, - and _ only."}
          error={accountId !== '' && !accountOk ? (source.id === 'cloudflare' ? 'This is not a Cloudflare Account ID. Paste the token in the key field above.' : 'Use only letters, digits, - and _.') : undefined}
          onChange={(v) => setAccountId(v.trim())}
        />
      ) : null}
      <div className="modal-actions">
        <button type="button" className={btnClass('secondary')} onClick={onClose}>Cancel</button>
        <button type="submit" className={btnClass('primary')} disabled={!canSave}>Connect</button>
      </div>
    </ModalDialog>
  );
}
