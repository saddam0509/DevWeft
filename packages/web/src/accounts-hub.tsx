// Accounts container (R-N02, DW-006/DW-024; ADR-018): fetches the
// accounts/quota join, owns the add-account form, the inline pause
// form and per-row account commands (sign-in/out/pause/clear-pause).
// Read scope suffices to list; writes need `local` (server enforces
// the human-principal gate regardless — presentation only here).
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  listAccountsWithQuota, postAccount, postAccountCommand, sessionScopes,
} from './api.ts';
import { accountRows } from './accounts-model.ts';
import { AccountsView } from './accounts-view.ts';
import { canApprove } from './scope.ts';
import type { FailureState } from './failure.ts';

export interface AccountsHubProps {
  onNotice: (text: string) => void;
}

export function AccountsHub({ onNotice }: AccountsHubProps) {
  const [rows, setRows] = useState<ReturnType<typeof accountRows> | null>(null);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [pauseFor, setPauseFor] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [addFailure, setAddFailure] = useState<FailureState | null>(null);
  const inFlightRef = useRef<Set<string>>(new Set());

  const say = useCallback((text: string) => {
    setNotice(text);
    onNotice(text);
  }, [onNotice]);

  useEffect(() => {
    void sessionScopes().then((scopes) => setCanWrite(canApprove(scopes) && scopes.includes('local')));
  }, []);

  const reload = useCallback(async () => {
    const result = await listAccountsWithQuota();
    if (!result.ok) {
      setFailure(result.failure);
      setRows(null);
      return;
    }
    // Join via the pure model so the logic lives in exactly one place.
    setRows(accountRows(result.value.accounts, result.value.quota, Date.now()));
    setStale(result.value.quotaStale);
    setFailure(null);
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const runCommand = useCallback(async (
    id: string,
    body: { command: string; pausedUntil?: number; resetSource?: string },
    label: string,
  ) => {
    if (inFlightRef.current.has(id)) return;
    inFlightRef.current.add(id);
    setBusyId(id);
    try {
      const result = await postAccountCommand(id, body);
      if (result.ok) {
        say(`${id}: ${label}.`);
        setPauseFor(null);
        void reload();
      } else {
        say(result.serverMessage ?? result.failure.message);
      }
    } finally {
      inFlightRef.current.delete(id);
      setBusyId(null);
    }
  }, [reload, say]);

  const doAdd = useCallback(async (input: { id: string; provider: string; signedInNow: boolean }) => {
    if (inFlightRef.current.has('__add__')) return;
    inFlightRef.current.add('__add__');
    setBusyId('__add__');
    try {
      const created = await postAccount({ id: input.id, provider: input.provider });
      if (!created.ok) {
        setAddFailure(created.failure);
        return;
      }
      setAddFailure(null);
      if (input.signedInNow) {
        const signed = await postAccountCommand(input.id, { command: 'sign-in' });
        if (!signed.ok) {
          say(signed.serverMessage ?? signed.failure.message);
          setAddOpen(false);
          void reload();
          return;
        }
      }
      say(`Account ${input.id} added.`);
      setAddOpen(false);
      void reload();
    } finally {
      inFlightRef.current.delete('__add__');
      setBusyId(null);
    }
  }, [reload, say]);

  return (
    <AccountsView
      rows={rows}
      failure={failure}
      canWrite={canWrite}
      busyId={busyId}
      notice={notice}
      stale={stale}
      now={Date.now()}
      onRetry={() => void reload()}
      onSignIn={(id) => void runCommand(id, { command: 'sign-in' }, 'signed in')}
      onSignOut={(id) => void runCommand(id, { command: 'sign-out' }, 'signed out')}
      onPause={(id, pausedUntil, resetSource) =>
        void runCommand(id, { command: 'pause', pausedUntil, resetSource }, 'paused')}
      onClearPause={(id) => void runCommand(id, { command: 'clear-pause' }, 'pause cleared')}
      onOpenPause={setPauseFor}
      pauseFor={pauseFor}
      addOpen={addOpen}
      addFailure={addFailure}
      onToggleAdd={() => { setAddOpen((v) => !v); setAddFailure(null); }}
      onOpenAdd={() => { setAddOpen(true); setAddFailure(null); }}
      onCloseAdd={() => { setAddOpen(false); setAddFailure(null); }}
      openMenuId={openMenuId}
      onToggleMenu={setOpenMenuId}
      onAdd={(input) => void doAdd(input)}
    />
  );
}
