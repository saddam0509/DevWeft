// Settings view (m12-tui-setup-web-settings-doctor, DW-003/DW-024;
// ADR-019/028/032/041): the live Settings section hosting the doctor
// surface — device summary from discovery when present (explicit
// empty/unavailable otherwise), the current project context, and the
// platform doctor report from `GET /v1/doctor` (checks, paths,
// outbound destinations). 404/unreachable doctor degrades to an
// explicit doctor-unavailable state; the view still renders context.
// Read-only: no repository/protected settings mutation controls
// (ADR-028) — the readonly note says so plainly.
// R-N05 (DW-016/018/019/023): General / Security / Device / Local
// models tabs (in-section nav, mirroring nav.ts area tabs); the
// Security tab's pairing/revoke mutations are local-scope server-side
// and the issued code is never stored.
import { useEffect, useState } from 'react';
import { getDiscovery, getDoctor } from './api.ts';
import type { FailureState } from './failure.ts';
import {
  SETTINGS_READONLY_NOTE,
  deviceSummaryLine,
  doctorChecks,
  doctorOutbound,
  doctorPathRows,
  doctorStatusWord,
  parseDeviceSummary,
  parseDoctorReport,
  tildePath,
  type DoctorReportView,
  type SettingsDeviceView,
} from './settings.ts';
import { SecurityView } from './security-view.tsx';
import { DeviceView } from './device-view.tsx';
import { LocalModelsView } from './local-models-view.tsx';

type DoctorState =
  | { kind: 'loading' }
  | { kind: 'ready'; report: DoctorReportView }
  | { kind: 'malformed' }
  | { kind: 'unavailable'; failure: FailureState };

type SettingsTabId = 'general' | 'security' | 'device' | 'local';

const SETTINGS_TABS: ReadonlyArray<{ id: SettingsTabId; label: string; heading: string }> = [
  { id: 'general', label: 'General', heading: 'General' },
  { id: 'security', label: 'Security', heading: 'Security' },
  { id: 'device', label: 'Device', heading: 'Device' },
  { id: 'local', label: 'Local models', heading: 'Local models' },
];

export function SettingsView({
  projectId,
}: {
  projectId: string;
}) {
  const [device, setDevice] = useState<SettingsDeviceView | null>(null);
  const [deviceLoaded, setDeviceLoaded] = useState(false);
  const [doctor, setDoctor] = useState<DoctorState>({ kind: 'loading' });
  const [tab, setTab] = useState<SettingsTabId>('general');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [discovery, doc] = await Promise.all([getDiscovery(), getDoctor()]);
      if (cancelled) return;
      setDeviceLoaded(true);
      if (discovery.ok) {
        setDevice(parseDeviceSummary((discovery.value as { device?: unknown }).device));
      } else {
        setDevice(null);
      }
      if (doc.ok) {
        const report = parseDoctorReport(doc.value);
        if (report !== null) setDoctor({ kind: 'ready', report });
        else setDoctor({ kind: 'malformed' });
      } else {
        setDoctor({ kind: 'unavailable', failure: doc.failure });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // R-H19: guide rail language — .label sections separated by hairlines,
  // checks as rows with coloured status words, paths mono and home-relative.
  // R-N05: tabs switch the panel body; General keeps the doctor surface,
  // other tabs mount their views (the pairing code is never restored
  // from storage when a tab remounts — design D2).
  const activeTab = SETTINGS_TABS.find((t) => t.id === tab) ?? SETTINGS_TABS[0]!;
  return (
    <section className="settings-page" aria-labelledby="settings-heading" aria-label="Settings">
      <h2 id="settings-heading" className="page-title">{activeTab.heading}</h2>

      <nav className="sec-tabs" aria-label="Settings pages">
        {SETTINGS_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className="sec-tab"
            aria-current={t.id === tab ? 'page' : undefined}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === 'security' ? (
        <SecurityView />
      ) : tab === 'device' ? (
        <DeviceView />
      ) : tab === 'local' ? (
        <LocalModelsView />
      ) : (
        <>
      <div className="ov-entry" role="region" aria-label="Device summary">
        <h3 className="ov-label ov-caps">Device</h3>
        {deviceLoaded ? (
          <p>{deviceSummaryLine(device)}</p>
        ) : (
          <p role="status" className="ov-muted">Loading device summary…</p>
        )}
      </div>

      <div className="ov-entry" role="region" aria-label="Current project">
        <h3 className="ov-label ov-caps">Project</h3>
        <p className={projectId !== '' ? 'task-id' : 'ov-muted'}>{projectId !== '' ? projectId : 'No project selected.'}</p>
      </div>

      {doctor.kind !== 'ready' ? (
        <div className="ov-entry" role="region" aria-label="Doctor checks">
          <h3 className="ov-label ov-caps">Doctor</h3>
          {doctor.kind === 'loading' ? (
            <p role="status" className="ov-muted">Loading doctor report…</p>
          ) : doctor.kind === 'malformed' ? (
            <p role="alert" className="fail">Doctor report unavailable (malformed response).</p>
          ) : (
            <p role="alert" className="fail">Doctor unavailable: {doctor.failure.message}</p>
          )}
        </div>
      ) : (
        <>
          <div className="ov-entry" role="region" aria-label="Doctor checks">
            <h3 className="ov-label ov-caps">Doctor</h3>
            {doctor.report.supported === false ? (
              <p role="alert" className="fail">
                Unsupported platform{doctor.report.refusal ? `: ${doctor.report.refusal}` : ''}.
              </p>
            ) : null}
            {doctor.report.warnings.length > 0 ? (
              <ul aria-label="Doctor warnings" className="settings-list">
                {doctor.report.warnings.map((w, i) => (
                  <li key={i} className="wait">{w}</li>
                ))}
              </ul>
            ) : null}
            {doctorChecks(doctor.report).length === 0 ? (
              <p className="ov-muted">No doctor checks registered.</p>
            ) : (
              <table className="gb-table settings-checks" aria-label="Doctor checks list">
                <thead><tr><th scope="col">Check</th><th scope="col">Status</th><th scope="col">Detail</th></tr></thead>
                <tbody>
                  {doctorChecks(doctor.report).map((check) => (
                    <tr key={check.id} data-status={check.status}>
                      <td data-label="Check" className="task-id">{check.id}</td>
                      <td data-label="Status" className={check.status === 'ok' ? 'ok' : check.status === 'warn' ? 'wait' : 'fail'}
                        aria-label={`Check ${check.id} status ${doctorStatusWord(check.status)}`}>
                        {doctorStatusWord(check.status)}
                      </td>
                      <td data-label="Detail" className="settings-detail">{tildePath(check.detail)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="ov-entry" role="region" aria-label="Doctor paths">
            <h3 className="ov-label ov-caps">Paths</h3>
            <dl className="settings-paths">
              {doctorPathRows(doctor.report).map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd title={row.path}>{tildePath(row.path)}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="ov-entry" role="region" aria-label="Doctor outbound destinations">
            <h3 className="ov-label ov-caps">Outbound</h3>
            {doctorOutbound(doctor.report).length === 0 ? (
              <p className="ov-muted">No outbound destinations registered.</p>
            ) : (
              <ul className="settings-list">
                {doctorOutbound(doctor.report).map((dest) => (
                  <li key={dest} className="task-id">{dest}</li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      <p role="note" className="ov-note">{SETTINGS_READONLY_NOTE}</p>
        </>
      )}
    </section>
  );
}
