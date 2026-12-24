// Providers hub container (M10-03, DW-003/DW-006; ADR-041;
// R-U02b registry): fetches discovery + reviewed overlay + the
// registered provider/agent records, merges badges, owns the per-row
// connection test and the registry mutations. Read scope suffices to
// list; Test needs `local` (presentation gate — the server stays
// authoritative). The registry sections render beside discovered rows;
// create/edit/delete happen in the shared modal dialogs.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getDiscovery,
  getJsonShared,
  listAgents,
  listOverlay,
  listProviders,
  listVaultKeys,
  sessionScopes,
  setProviderEnabled,
  testProvider,
  type ConnectionTestResult,
  type ProviderRecordView,
} from './api.ts';
import { CliConnectionsView, ProvidersHubView, type CliConnectionRow } from './providers-view.ts';
import { ProvidersRegistrySection } from './provider-agent-registry-view.ts';
import { RegistryDialogs, type RegistryDialog } from './provider-agent-dialogs.tsx';
import { registryActionPolicy } from './provider-agent-model.ts';
import { mergeOverlayBadges, providersFromDiscovery, type ProviderRow } from './providers-model.ts';
import { providerTestBody } from './setup-model.ts';
import { canApprove } from './scope.ts';
import type { FailureState } from './failure.ts';

export interface ProvidersHubProps {
  onOpenVault: () => void;
  onNotice: (text: string) => void;
  onOpenAgents?: () => void;
}

export function ProvidersHub({ onOpenVault, onNotice, onOpenAgents }: ProvidersHubProps) {
  const [rows, setRows] = useState<ProviderRow[] | null>(null);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [testResults, setTestResults] = useState<Record<string, ConnectionTestResult>>({});
  const [testFailures, setTestFailures] = useState<Record<string, FailureState>>({});
  const [testingId, setTestingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inFlightRef = useRef<Set<string>>(new Set());
  // R-U02b registry state (additive; the discovery/overlay hub above is
  // untouched). Registry failures degrade per-section, never blanking
  // the discovered rows.
  const [registeredProviders, setRegisteredProviders] = useState<ProviderRecordView[] | null>(null);
  const [registryFailure, setRegistryFailure] = useState<FailureState | null>(null);
  const [keyFingerprints, setKeyFingerprints] = useState<Record<string, string>>({});
  const [scopes, setScopes] = useState<readonly string[]>([]);
  const [dialog, setDialog] = useState<RegistryDialog>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [hubMenuId, setHubMenuId] = useState<string | null>(null);
  const [clis, setClis] = useState<CliConnectionRow[] | null>(null);

  // WUX-11: the coding CLIs on this machine, joined with their registered worker record.
  useEffect(() => {
    void Promise.all([getJsonShared('/v1/agents/clis'), listAgents()]).then(([c, a]) => {
      const list = c.ok ? ((c.value as { clis?: Array<Omit<CliConnectionRow, 'worker' | 'models'> & { models?: unknown[] }> }).clis ?? []) : [];
      const agents = a.ok ? a.value : [];
      setClis(list.map((x) => {
        const rec = agents.find((r) => r.id === x.id);
        return { id: x.id, label: x.label, binary: x.binary, installed: x.installed, version: x.version ?? null, paid: x.paid,
          models: Array.isArray(x.models) ? x.models.length : 0, worker: rec === undefined ? 'none' : rec.enabled ? 'enabled' : 'disabled' };
      }));
    });
  }, []);

  const say = useCallback((text: string) => {
    setNotice(text);
    onNotice(text);
  }, [onNotice]);

  useEffect(() => {
    void sessionScopes().then((s) => {
      setScopes(s);
      setCanWrite(canApprove(s) && s.includes('local'));
    });
  }, []);

  const registeredIdsRef = useRef<string[]>([]);
  const reloadRegistry = useCallback(async () => {
    const [providersResult, keysResult] = await Promise.all([listProviders(), listVaultKeys()]);
    if (!providersResult.ok) {
      setRegistryFailure(providersResult.failure);
      setRegisteredProviders(null);
      return;
    }
    // A deleted record's last test result must not resurface under a new record with the same id.
    const now = new Set(providersResult.value.map((p) => p.id));
    const gone = registeredIdsRef.current.filter((id) => !now.has(id));
    registeredIdsRef.current = [...now];
    if (gone.length > 0) setTestResults((r) => Object.fromEntries(Object.entries(r).filter(([id]) => !gone.includes(id))));
    setRegisteredProviders(providersResult.value);
    setRegistryFailure(null);
    if (keysResult.ok) {
      setKeyFingerprints(Object.fromEntries(keysResult.value.rows.map((k) => [k.id, k.fingerprint])));
    }
  }, []);

  useEffect(() => { void reloadRegistry(); }, [reloadRegistry]);

  const reload = useCallback(async () => {
    const [discoveryResult, overlayResult] = await Promise.all([getDiscovery(), listOverlay()]);
    if (!discoveryResult.ok) {
      setFailure(discoveryResult.failure);
      setRows(null);
      return;
    }
    const base = providersFromDiscovery(discoveryResult.value);
    // Overlay failure degrades to unbadged rows (still honest — badges
    // are additive), never a fabricated reviewed state.
    const overlay = overlayResult.ok ? overlayResult.value.rows : [];
    setRows(mergeOverlayBadges(base, overlay));
    setFailure(null);
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const doTest = useCallback(async (id: string) => {
    if (inFlightRef.current.has(id)) return;
    inFlightRef.current.add(id);
    setTestingId(id);
    setTestFailures((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    try {
      const result = await testProvider(id, providerTestBody(undefined));
      if (result.ok) {
        setTestResults((prev) => ({ ...prev, [id]: result.value }));
        say(result.value.ok ? `${id}: ${result.value.detail}` : `${id}: ${result.value.detail}`);
      } else {
        setTestFailures((prev) => ({ ...prev, [id]: result.failure }));
      }
    } finally {
      inFlightRef.current.delete(id);
      setTestingId(null);
    }
  }, [say]);

  const policy = registryActionPolicy(scopes);

  const doSetEnabled = useCallback(async (id: string, enabled: boolean) => {
    const result = await setProviderEnabled(id, enabled);
    if (!result.ok) {
      // The server refusal (e.g. the human gate) prints verbatim.
      say(result.serverMessage ?? result.failure.message);
      return;
    }
    say(enabled ? `${id} enabled.` : `${id} disabled.`);
    void reloadRegistry();
  }, [say, reloadRegistry]);

  const recordFor = useCallback((id: string): ProviderRecordView | null =>
    registeredProviders?.find((p) => p.id === id) ?? null, [registeredProviders]);

  return (
    <>
      <ProvidersHubView
        rows={rows}
        failure={failure}
        canWrite={canWrite}
        testResults={testResults}
        testFailures={testFailures}
        testingId={testingId}
        notice={notice}
        onRetry={() => void reload()}
        onTest={(id) => void doTest(id)}
        onOpenVault={onOpenVault}
        openMenuId={hubMenuId}
        onToggleMenu={setHubMenuId}
      />
      <CliConnectionsView rows={clis} onOpenAgents={() => onOpenAgents?.()} />
      <ProvidersRegistrySection
        providers={registeredProviders}
        failure={registryFailure}
        policy={policy}
        keyFingerprints={keyFingerprints}
        testResults={testResults}
        testFailures={testFailures}
        testingId={testingId}
        openMenuId={openMenuId}
        onRetry={() => void reloadRegistry()}
        onAdd={() => setDialog({ type: 'provider-create' })}
        onTest={(id) => void doTest(id)}
        onEnable={(id) => void doSetEnabled(id, true)}
        onDisable={(id) => void doSetEnabled(id, false)}
        onEdit={(id) => { const r = recordFor(id); if (r !== null) setDialog({ type: 'provider-edit', record: r }); }}
        onDelete={(id) => { const r = recordFor(id); if (r !== null) setDialog({ type: 'provider-delete', record: r }); }}
        onToggleMenu={setOpenMenuId}
      />
      <RegistryDialogs
        dialog={dialog}
        providers={registeredProviders ?? []}
        onClose={() => setDialog(null)}
        onChanged={(text) => { say(text); void reloadRegistry(); }}
      />
    </>
  );
}
