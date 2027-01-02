// Settings view (m12-tui-setup-web-settings-doctor, DW-003/DW-024;
// ADR-019/028/032/041): the live Settings section hosting the doctor
// surface — device summary from discovery when present (explicit
// empty/unavailable otherwise), the current project context, and the
// platform doctor report from `GET /v1/doctor` (checks, paths,
// outbound destinations). 404/unreachable doctor degrades to an
// explicit doctor-unavailable state; the view still renders context.
// Read-only: no repository/protected settings mutation controls
// (ADR-028) — the readonly note says so plainly.
// R-N05 (DW-016/018/019/023): this is the General page of the Settings
// area — Security, Device and Local models are sibling sections shown
// by the shell's single area tab strip (sections.ts), so no in-section
// tab strip lives here. The Security section's pairing/revoke
// mutations are local-scope server-side and the issued code is never
// stored.
import { Cpu, FolderGit2, FolderTree, Globe, Stethoscope } from 'lucide-react';
import { PhonePanel } from './phone-view.tsx';
import { RunSettings } from './run-settings.tsx';
import { AutoIntegrate } from './auto-integrate.ts';
import { ProjectChecks } from './project-checks.ts';
import { QualityStack } from './quality-stack.ts';
import { sessionScopes } from './api.ts';
import { scrollToChecks } from './failed-checks.ts';
import { useEffect, useRef, useState } from 'react';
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
type DoctorState =
  | { kind: 'loading' }
  | { kind: 'ready'; report: DoctorReportView }
  | { kind: 'malformed' }
  | { kind: 'unavailable'; failure: FailureState };

export function SettingsView({
  projectId,
}: {
  projectId: string;
}) {
  const [device, setDevice] = useState<SettingsDeviceView | null>(null);
  const [deviceLoaded, setDeviceLoaded] = useState(false);
  const [doctor, setDoctor] = useState<DoctorState>({ kind: 'loading' });
  const [canWrite, setCanWrite] = useState(false);
  useEffect(() => { void sessionScopes().then((s) => setCanWrite(s.includes('local'))); }, []);
  // Edit checks on a task page lands here; the doctor report above can arrive late and push the card down.
  const checksRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (typeof window === 'undefined' || projectId === '') return undefined;
    return scrollToChecks(checksRef.current, window.location.hash);
  }, [projectId, deviceLoaded]);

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
  // R-N05: General keeps the doctor surface; Security/Device/Local
  // models are sibling sections (sections.ts) mounted by main.tsx,
  // so the pairing code is never restored from storage (design D2).
  return (
    <section className="settings-page" aria-labelledby="settings-heading" aria-label="Settings">
      <h2 id="settings-heading" className="page-title">General</h2>

      <div className="ov-entry" role="region" aria-label="Device summary">
        <h3 className="ov-label ov-caps"><Cpu size={14} aria-hidden="true" /> Device</h3>
        {deviceLoaded ? (
          <p>{deviceSummaryLine(device)}</p>
        ) : (
          <p role="status" className="ov-muted">Loading device summary…</p>
        )}
      </div>

      <div className="ov-entry" role="region" aria-label="Current project">
        <h3 className="ov-label ov-caps"><FolderGit2 size={14} aria-hidden="true" /> Project</h3>
        <p className={projectId !== '' ? '' : 'ov-muted'}>{projectId !== '' ? <code className="mono-chip">{projectId}</code> : 'No project selected.'}</p>
      </div>

      {doctor.kind !== 'ready' ? (
        <div className="ov-entry" role="region" aria-label="Doctor checks">
          <h3 className="ov-label ov-caps"><Stethoscope size={14} aria-hidden="true" /> Doctor</h3>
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
            <h3 className="ov-label ov-caps"><Stethoscope size={14} aria-hidden="true" /> Doctor</h3>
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
                        <span className={`status-pill status-pill-${check.status === 'ok' ? 'ok' : check.status === 'warn' ? 'warn' : 'fail'}`}>{doctorStatusWord(check.status)}</span>
                      </td>
                      <td data-label="Detail" className="settings-detail">{tildePath(check.detail)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="ov-entry" role="region" aria-label="Doctor paths">
            <h3 className="ov-label ov-caps"><FolderTree size={14} aria-hidden="true" /> Paths</h3>
            <dl className="settings-paths">
              {doctorPathRows(doctor.report).map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd title={row.path}><code className="mono-chip">{tildePath(row.path)}</code></dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="ov-entry" role="region" aria-label="Doctor outbound destinations">
            <h3 className="ov-label ov-caps"><Globe size={14} aria-hidden="true" /> Outbound</h3>
            {doctorOutbound(doctor.report).length === 0 ? (
              <p className="ov-muted">No outbound destinations registered.</p>
            ) : (
              <ul className="settings-list settings-chips">
                {doctorOutbound(doctor.report).map((dest) => (
                  <li key={dest}><code className="mono-chip">{dest}</code></li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      <PhonePanel />

      <RunSettings canWrite={canWrite} />
      {projectId !== '' ? <QualityStack projectId={projectId} canWrite={canWrite} /> : null}
      {projectId !== '' ? <AutoIntegrate key={projectId} projectId={projectId} /> : null}
      {projectId !== '' ? <div ref={checksRef}><ProjectChecks projectId={projectId} canWrite={canWrite} /></div> : null}
      <p role="note" className="ov-note">{SETTINGS_READONLY_NOTE}</p>
    </section>
  );
}
