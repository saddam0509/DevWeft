// Keys (Vault) view (M10-05; R-H18 guide tables, DW-006/DW-003; ADR-041/018/033): status panel,
// metadata-only key list (provider, label, last-4 fingerprint, added),
// add/verify/remove/export/import controls. JSX-free like
// plugins-view.ts so node --test can server-render it; the container
// (state, fetches, single-flight sends) lives here too, below the
// presentational VaultView. Secrets live only in password fields,
// are sent once in POST bodies and cleared on settle; nothing here
// ever renders a secret back.
import { createElement, useCallback, useEffect, useRef, useState, type FormEvent, type ReactElement, type ReactNode } from 'react';
import { Lock } from 'lucide-react';
import type { FailureState } from './failure.ts';
import { postJson, sessionScopes, getVaultStatus, listVaultKeys, postVaultKey, postVaultKeyCommand, deleteVaultKey, postVaultExport, postVaultImport } from './api.ts';
import {
  addKeyBody, backendLabel, lockedCopy, parseConnectionTest,
  parseVaultKeys, parseVaultStatus, vaultEmptyCopy, verifyKeyBody,
  type ConnectionTestResultView, type VaultKeyView, type VaultStatusView,
} from './vault.ts';
import { absoluteTime, relativeTime } from './time.ts';
import { captureReturnFocus, deferredRestoreReturnFocus } from './focus-return.ts';
import { PageHeader, Field, ModalDialog, EmptyStateView, RowMenu, btnClass } from './primitives-view.ts';
import { useState as useViewState } from 'react';

const h = createElement;

export interface VaultViewProps {
  status: VaultStatusView | null;
  keys: VaultKeyView[] | null;
  failure: FailureState | null;
  scopes: readonly string[];
  notice?: string | null;
  verifyingId?: string | null;
  verifyResult?: ConnectionTestResultView | null;
  confirmingRemoveId?: string | null;
  sending?: boolean;
  exportBundle?: string | null;
  /** Which tool modal is open (null = none). Container-owned (D4). */
  dialog?: 'add' | 'transfer' | null;
  openMenuId?: string | null;
  onToggleMenu?: (id: string | null) => void;
  onOpenAddKey?: () => void;
  onOpenTransfer?: () => void;
  onCloseDialog?: () => void;
  form?: {
    provider: string;
    label: string;
    account: string;
    secret: string;
    expiresAtIso: string;
    exportPassphrase: string;
    importFile: string;
    importPassphrase: string;
  };
  onRetry?: () => void;
  /** web-only-journey: unlock the encrypted-file vault with a passphrase (never kept). */
  onUnlock?: (passphrase: string) => void;
  onNotice?: (text: string) => void;
  onFormChange?: (field: string, value: string) => void;
  onAddKey?: () => void;
  onVerify?: (id: string) => void;
  onRemove?: (id: string) => void;
  onConfirmRemove?: (id: string) => void;
  onCancelRemove?: () => void;
  onExport?: () => void;
  onImport?: () => void;
}

function failurePanel(failure: FailureState, onRetry?: () => void): ReactElement {
  const children: ReactNode[] = [
    h('h2', { key: 'h', id: 'vault-heading' }, 'Keys'),
    h('p', { key: 'm' }, failure.message),
  ];
  if (failure.retryable && onRetry) {
    children.push(h('button', { key: 'r', type: 'button', className: btnClass('secondary'), onClick: onRetry }, 'Retry'));
  }
  return h('section', { className: 'panel', role: 'status', 'aria-label': 'Request state' }, children);
}

function dash(value: string | null | undefined): string {
  return value === null || value === undefined || value === '' ? '—' : value;
}

function addedLine(key: VaultKeyView): ReactNode {
  const absolute = absoluteTime(key.createdAt);
  return h('time', {
    dateTime: absolute === '' ? undefined : new Date(key.createdAt).toISOString(),
    title: absolute || undefined,
  }, relativeTime(key.createdAt));
}

function expiresLine(iso: string): ReactNode {
  const absolute = absoluteTime(iso);
  return h('time', { dateTime: absolute === '' ? undefined : iso, title: absolute || undefined }, absolute === '' ? iso : absolute);
}

function verifiedText(key: VaultKeyView): string {
  if (key.lastVerifiedOk === true) return 'verified ok';
  if (key.lastVerifiedOk === false) return 'verify failed';
  return 'not verified';
}

function field(
  props: { id: string; label: string; type?: string; value: string; onChange?: (v: string) => void; autoComplete?: string; required?: boolean },
): ReactElement {
  return h(Field, {
    id: props.id, label: props.label, type: props.type ?? 'text', value: props.value,
    required: props.required ?? false, autoComplete: props.autoComplete, onChange: props.onChange,
  });
}

export function VaultView(props: VaultViewProps): ReactElement {
  const {
    status, keys, failure, scopes, notice = null, verifyingId = null, verifyResult = null,
    confirmingRemoveId = null, sending = false, exportBundle = null, form, onRetry,
    onFormChange, onAddKey, onVerify, onRemove, onConfirmRemove, onCancelRemove, onExport, onImport,
  } = props;
  const dialog = props.dialog ?? null;
  const [localOpenMenu, setLocalOpenMenu] = useViewState<string | null>(null);
  const openMenuId = props.openMenuId ?? localOpenMenu;
  const toggleMenu = props.onToggleMenu ?? setLocalOpenMenu;
  const allowed = scopes.includes('local');
  const set = (name: string) => (value: string): void => { onFormChange?.(name, value); };

  if (failure) {
    return h('div', null, failurePanel(failure, onRetry));
  }
  if (status === null || keys === null) {
    return h('section', { className: 'panel', 'aria-labelledby': 'vault-heading' },
      h('h2', { id: 'vault-heading' }, 'Keys'),
      h('p', { role: 'status' }, 'Loading vault…'),
    );
  }

  const body: ReactNode[] = [];
  if (notice) body.push(h('p', { key: 'notice', role: 'status' }, notice));
  if (!allowed) {
    body.push(h('p', { key: 'scope-note', className: 'gp-sub' }, 'Your session cannot change the vault (needs local scope). Keys are shown for review only.'));
  }
  // Status: guide rail-style entries (label over value, hairline rule).
  body.push(h('div', { key: 'status', className: 'gp-entries', role: 'group', 'aria-label': 'Key vault status' },
    h('div', { className: 'gp-entry' },
      h('p', { className: 'gp-label' }, 'Backend'),
      h('p', { className: 'ov-strong' }, backendLabel(status.backend)),
      h('p', { className: 'gp-muted' }, status.detail)),
    h('div', { className: 'gp-entry' },
      h('p', { className: 'gp-label' }, 'Lock state'),
      status.locked
        ? [h('p', { key: 's', className: 'ov-tone-wait' }, h(Lock as never, { size: 13, 'aria-hidden': 'true' }), ' Locked'),
          allowed && props.onUnlock
            ? h('form', {
                key: 'unlock', className: 'vault-unlock',
                onSubmit: (e: FormEvent<HTMLFormElement>) => {
                  e.preventDefault();
                  const input = e.currentTarget.elements.namedItem('passphrase') as HTMLInputElement | null;
                  const value = input?.value ?? '';
                  if (input) input.value = '';
                  if (value.trim() !== '') props.onUnlock?.(value);
                },
              },
              h('p', { className: 'gp-muted' }, 'No OS keychain answered, so keys are kept in an encrypted file. Enter its passphrase to unlock (first time: choose one).'),
              h('input', { name: 'passphrase', type: 'password', className: 'input', autoComplete: 'current-password', 'aria-label': 'Vault passphrase', disabled: sending }),
              h('button', { type: 'submit', className: btnClass('primary', 'btn-sm'), disabled: sending }, sending ? 'Unlocking…' : 'Unlock'))
            : h('p', { key: 'c', className: 'gp-muted' }, lockedCopy())]
        : h('p', { className: 'ov-tone-ok' }, 'Unlocked')),
  ));

  // Keys: guide table, metadata only (last 4, never the secret).
  body.push(h('p', { key: 'keys-label', id: 'vault-keys-heading', className: 'gp-label' }, 'Stored keys'));
  if (keys.length === 0) {
    const copy = vaultEmptyCopy();
    body.push(h(EmptyStateView, { key: 'empty', message: copy.message, body: copy.hint }));
  } else {
    const rows: ReactNode[] = [];
    for (const key of keys) {
      const actions: ReactNode[] = [];
      if (allowed && confirmingRemoveId !== key.id) {
        actions.push(h(RowMenu, {
          key: 'menu',
          label: `More actions for ${key.label}`,
          open: openMenuId === key.id,
          disabled: sending,
          items: [
            { label: verifyingId === key.id ? 'Verifying…' : 'Verify', onSelect: () => onVerify?.(key.id) },
            { label: 'Remove', destructive: true, onSelect: () => onRemove?.(key.id) },
          ],
          onToggle: () => toggleMenu(openMenuId === key.id ? null : key.id),
          onClose: () => toggleMenu(null),
        }));
      }
      rows.push(h('tr', { key: key.id },
        h('td', { className: 'gp-ellipsis' }, key.provider),
        h('td', { className: 'gp-ellipsis' }, key.label),
        h('td', { className: 'gp-ellipsis' }, dash(key.account)),
        h('td', { className: 'gp-mono' }, key.fingerprint),
        h('td', { className: 'gp-muted' }, key.expiresAt ? expiresLine(key.expiresAt) : '—'),
        h('td', { className: 'gp-muted' }, addedLine(key), ' · ', verifiedText(key)),
        h('td', { className: 'row-actions' }, actions),
      ));
      if (allowed && confirmingRemoveId === key.id) {
        rows.push(h('tr', { key: `${key.id}-confirm`, className: 'gp-confirm' }, h('td', { colSpan: 7 },
          h('span', { role: 'alertdialog', 'aria-label': `Remove ${key.label}?` },
            `Remove ${key.label} (${key.fingerprint})? This cannot be undone. `,
            h('button', { type: 'button', className: btnClass('destructive'), disabled: sending, onClick: () => onConfirmRemove?.(key.id) }, 'Confirm removal'),
            ' ',
            h('button', { type: 'button', className: btnClass('secondary'), onClick: () => onCancelRemove?.() }, 'Cancel'),
          ))));
      }
      if (verifyingId === key.id && verifyResult) {
        rows.push(h('tr', { key: `${key.id}-result`, className: 'gp-confirm' }, h('td', { colSpan: 7 },
          h('p', { role: 'status' },
            `Verify: ${verifyResult.ok === null ? 'unknown' : verifyResult.ok ? 'ok' : 'failed'} — ${verifyResult.detail}`))));
      }
    }
    body.push(h('div', { key: 'keys', className: 'gp-wrap', role: 'group', 'aria-labelledby': 'vault-keys-heading' }, h('table', { className: 'gp-table gp-keys' },
      h('thead', null, h('tr', null,
        h('th', null, 'Provider'), h('th', null, 'Label'), h('th', null, 'Account'),
        h('th', null, 'Last 4'), h('th', null, 'Expires'), h('th', null, 'Added · verified'),
        h('th', null, h('span', { className: 'sr-only' }, 'Actions')),
      )),
      h('tbody', null, rows),
    )));
  }

  const dialogs: ReactNode[] = [];
  if (allowed && dialog !== null) {
    const f = form ?? { provider: '', label: '', account: '', secret: '', expiresAtIso: '', exportPassphrase: '', importFile: '', importPassphrase: '' };
    const addDisabled = sending || f.provider.trim() === '' || f.label.trim() === '' || f.secret === '';
    const exportDisabled = sending || f.exportPassphrase === '';
    const importDisabled = sending || f.importFile === '' || f.importPassphrase === '';
    if (dialog === 'add') {
      dialogs.push(h(ModalDialog, {
        key: 'add-dialog',
        labelledBy: 'vault-add-heading',
        title: 'Add a key',
        onClose: () => props.onCloseDialog?.(),
      },
      h('form', {
        onSubmit: (e: FormEvent) => { e.preventDefault(); onAddKey?.(); },
      },
        field({ id: 'vault-provider', label: 'Provider', value: f.provider, required: true, onChange: set('provider') }),
        field({ id: 'vault-label', label: 'Label', value: f.label, required: true, onChange: set('label') }),
        field({ id: 'vault-account', label: 'Account (optional)', value: f.account, onChange: set('account') }),
        field({ id: 'vault-secret', label: 'Secret', type: 'password', value: f.secret, required: true, autoComplete: 'new-password', onChange: set('secret') }),
        field({ id: 'vault-expires', label: 'Expires (optional)', type: 'date', value: f.expiresAtIso, onChange: set('expiresAtIso') }),
        h('p', { key: 'note', className: 'gp-muted gp-form-note' }, 'The secret is sent once to the vault and never shown again — only its last 4 characters are listed.'),
        h('div', { key: 'acts', className: 'modal-actions' },
          h('button', { key: 'cancel', type: 'button', className: btnClass('secondary'), onClick: () => props.onCloseDialog?.() }, 'Cancel'),
          h('button', { key: 'submit', type: 'submit', className: btnClass('primary'), disabled: addDisabled }, sending ? 'Adding…' : 'Add key')),
      )));
    } else {
      dialogs.push(h(ModalDialog, {
        key: 'transfer-dialog',
        labelledBy: 'vault-transfer-heading',
        title: 'Export and import',
        onClose: () => props.onCloseDialog?.(),
      },
      h('div', null,
        h('p', { key: 'export-note', className: 'gp-muted' }, 'Export returns an encrypted bundle: anyone with the bundle and the passphrase can read your keys. Save it somewhere safe, or use the CLI instead.'),
        field({ id: 'vault-export-passphrase', label: 'Export passphrase', type: 'password', value: f.exportPassphrase, autoComplete: 'new-password', onChange: set('exportPassphrase') }),
        h('button', { key: 'export', type: 'button', className: btnClass('secondary'), disabled: exportDisabled, onClick: () => onExport?.() }, sending ? 'Exporting…' : 'Export bundle'),
        exportBundle !== null
          ? h('div', { key: 'bundle', className: 'field' },
              h('label', { htmlFor: 'vault-export-bundle', key: 'bl' }, 'Encrypted vault bundle — save this to a file'),
              h('textarea', { id: 'vault-export-bundle', key: 'bt', readOnly: true, rows: 4, value: exportBundle }),
            )
          : null,
        h('p', { key: 'import-note', className: 'gp-muted' },
          'Paste an exported bundle to import it. Or use ',
          h('code', null, 'devweft key import <file>'),
          '.',
        ),
        h('div', { key: 'import-file', className: 'field' },
          h('label', { htmlFor: 'vault-import-file' }, 'Encrypted bundle'),
          h('textarea', {
            id: 'vault-import-file', rows: 4, value: f.importFile,
            onChange: (e: { target: { value: string } }) => set('importFile')(e.target.value),
          }),
        ),
        field({ id: 'vault-import-passphrase', label: 'Import passphrase', type: 'password', value: f.importPassphrase, autoComplete: 'new-password', onChange: set('importPassphrase') }),
        h('div', { key: 'acts', className: 'modal-actions' },
          h('button', { key: 'import', type: 'button', className: btnClass('secondary'), disabled: importDisabled, onClick: () => onImport?.() }, sending ? 'Importing…' : 'Import bundle'),
          h('button', { key: 'close', type: 'button', className: btnClass('secondary'), onClick: () => props.onCloseDialog?.() }, 'Close')),
      )));
    }
  } else if (!allowed) {
    body.push(h('p', { key: 'readonly', className: 'gp-sub' }, 'Read-only session — add, export, import and remove need local scope.'));
  }

  return h('section', { className: 'panel gp-vault-panel', 'aria-labelledby': 'vault-heading' },
    h(PageHeader, {
      id: 'vault-heading',
      title: 'Keys',
      // A locked vault cannot store a key: the button says why instead of opening a dialog that can only fail (WUX-28).
      primary: allowed ? { label: 'Add a key', onClick: () => props.onOpenAddKey?.(), disabled: status.locked === true, title: status.locked === true ? 'Unlock the vault first' : undefined } : null,
      secondary: allowed ? { label: 'Export / import', onClick: () => props.onOpenTransfer?.() } : null,
    }),
    body,
    dialogs,
  );
}

interface VaultFormState {
  provider: string;
  label: string;
  account: string;
  secret: string;
  expiresAtIso: string;
  exportPassphrase: string;
  importFile: string;
  importPassphrase: string;
}

const EMPTY_FORM: VaultFormState = {
  provider: '', label: '', account: '', secret: '', expiresAtIso: '',
  exportPassphrase: '', importFile: '', importPassphrase: '',
};

export function VaultContainer({ onNotice }: { onNotice?: (text: string) => void }): ReactElement {
  const [status, setStatus] = useState<VaultStatusView | null>(null);
  const [keys, setKeys] = useState<VaultKeyView[] | null>(null);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [scopes, setScopes] = useState<readonly string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState<VaultFormState>(EMPTY_FORM);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<ConnectionTestResultView | null>(null);
  const [confirmingRemoveId, setConfirmingRemoveId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [exportBundle, setExportBundle] = useState<string | null>(null);
  const [dialog, setDialog] = useState<'add' | 'transfer' | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  // R-N12 (RD-03/WD-17): the removal confirm row replaces the focused
  // Remove button; capture it on open and restore after the
  // cancelling render, like main.tsx's confirms.
  const returnRef = useRef<unknown>(null);

  const say = useCallback((text: string) => {
    setNotice(text);
    onNotice?.(text);
  }, [onNotice]);

  const reload = useCallback(async () => {
    const [statusResult, keysResult] = await Promise.all([getVaultStatus(), listVaultKeys()]);
    if (!statusResult.ok) { setFailure(statusResult.failure); return; }
    if (!keysResult.ok) { setFailure(keysResult.failure); return; }
    setStatus(parseVaultStatus(statusResult.value));
    setKeys(parseVaultKeys({ keys: keysResult.ok ? keysResult.value.rows : [] }));
    setFailure(null);
  }, []);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { void sessionScopes().then(setScopes); }, []);

  const runOnce = useCallback(async (action: () => Promise<void>): Promise<void> => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setSending(true);
    try {
      await action();
    } finally {
      inFlightRef.current = false;
      setSending(false);
    }
  }, []);

  const clearSecrets = useCallback((): void => {
    setForm((prev) => ({ ...prev, secret: '', exportPassphrase: '', importPassphrase: '' }));
  }, []);

  const onFormChange = useCallback((name: string, value: string): void => {
    setForm((prev) => ({ ...prev, [name]: value }));
  }, []);

  const onAddKey = useCallback((): void => {
    void runOnce(async () => {
      const body = addKeyBody(form);
      const secretWasSet = body.secret !== '';
      clearSecrets();
      const result = await postVaultKey(body);
      if (!secretWasSet) return;
      if (result.ok) {
        say(`Key added (${result.value.fingerprint}).`);
        setDialog(null);
        await reload();
      } else {
        say(result.failure.message);
      }
    });
  }, [form, reload, runOnce, say, clearSecrets]);

  const onVerify = useCallback((id: string): void => {
    void runOnce(async () => {
      setVerifyingId(id);
      const result = await postVaultKeyCommand(id, verifyKeyBody);
      if (result.ok) {
        setVerifyResult(parseConnectionTest(result.value.result) ?? { ok: null, latencyMs: null, detail: 'connection test not available yet', checkedAt: '' });
        await reload();
      } else {
        say(result.failure.message);
      }
    });
  }, [reload, runOnce, say]);

  const onConfirmRemove = useCallback((id: string): void => {
    void runOnce(async () => {
      const result = await deleteVaultKey(id);
      setConfirmingRemoveId(null);
      if (result.ok) {
        say(`Key removed (${id}).`);
        await reload();
      } else {
        say(result.failure.message);
      }
    });
  }, [reload, runOnce, say]);

  const onExport = useCallback((): void => {
    void runOnce(async () => {
      const passphrase = form.exportPassphrase;
      clearSecrets();
      const result = await postVaultExport(passphrase);
      if (result.ok) {
        setExportBundle(result.value.file);
        say('Encrypted bundle ready — save it to a file somewhere safe.');
      } else {
        say(result.failure.message);
      }
    });
  }, [form.exportPassphrase, runOnce, say, clearSecrets]);

  const onImport = useCallback((): void => {
    void runOnce(async () => {
      const file = form.importFile;
      const passphrase = form.importPassphrase;
      clearSecrets();
      const result = await postVaultImport(file, passphrase);
      if (result.ok) {
        say(`Imported ${result.value.imported} key(s), skipped ${result.value.skipped}.`);
        setForm((prev) => ({ ...prev, importFile: '' }));
        await reload();
      } else {
        say(result.failure.message);
      }
    });
  }, [form.importFile, form.importPassphrase, runOnce, reload, say, clearSecrets]);

  return h(VaultView, {
    status, keys, failure, scopes,
    notice, verifyingId, verifyResult, confirmingRemoveId, sending, exportBundle, form,
    dialog, openMenuId, onToggleMenu: setOpenMenuId,
    onUnlock: (passphrase: string) => void runOnce(async () => {
      const r = await postJson('/v1/vault/unlock', { passphrase });
      if (r.ok) { setNotice('Vault unlocked.'); await reload(); } else setNotice(r.serverMessage ?? r.failure.message);
    }),
    onOpenAddKey: () => setDialog('add'),
    onOpenTransfer: () => setDialog('transfer'),
    onCloseDialog: () => { setDialog(null); clearSecrets(); },
    onRetry: () => void reload(),
    onFormChange,
    onAddKey, onVerify,
    onRemove: (id: string) => { returnRef.current = captureReturnFocus(document as never); setConfirmingRemoveId(id); },
    onConfirmRemove, onCancelRemove: () => {
      setConfirmingRemoveId(null);
      const target = returnRef.current as HTMLElement | null;
      returnRef.current = null;
      if (target) deferredRestoreReturnFocus(target, null, document);
    },
    onExport, onImport,
  });
}
