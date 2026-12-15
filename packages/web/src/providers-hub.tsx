// Providers hub container (M10-03, DW-003/DW-006; ADR-041): fetches
// discovery + reviewed overlay, merges badges, owns the per-row
// connection test. Read scope suffices to list; Test needs `local`
// (presentation gate — the server stays authoritative).
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getDiscovery,
  listOverlay,
  sessionScopes,
  testProvider,
  type ConnectionTestResult,
} from './api.ts';
import { ProvidersHubView } from './providers-view.ts';
import { mergeOverlayBadges, providersFromDiscovery, type ProviderRow } from './providers-model.ts';
import { providerTestBody } from './setup-model.ts';
import { canApprove } from './scope.ts';
import type { FailureState } from './failure.ts';

export interface ProvidersHubProps {
  onOpenVault: () => void;
  onNotice: (text: string) => void;
}

export function ProvidersHub({ onOpenVault, onNotice }: ProvidersHubProps) {
  const [rows, setRows] = useState<ProviderRow[] | null>(null);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [testResults, setTestResults] = useState<Record<string, ConnectionTestResult>>({});
  const [testFailures, setTestFailures] = useState<Record<string, FailureState>>({});
  const [testingId, setTestingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inFlightRef = useRef<Set<string>>(new Set());

  const say = useCallback((text: string) => {
    setNotice(text);
    onNotice(text);
  }, [onNotice]);

  useEffect(() => {
    void sessionScopes().then((scopes) => setCanWrite(canApprove(scopes) && scopes.includes('local')));
  }, []);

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

  return (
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
    />
  );
}
