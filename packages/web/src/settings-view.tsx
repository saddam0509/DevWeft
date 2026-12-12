// Settings view (m12-tui-setup-web-settings-doctor, DW-003/DW-024;
// ADR-019/028/032/041): the live Settings section hosting the doctor
// surface — device summary from discovery when present (explicit
// empty/unavailable otherwise), the current project context, and the
// platform doctor report from `GET /v1/doctor` (checks, paths,
// outbound destinations). 404/unreachable doctor degrades to an
// explicit doctor-unavailable state; the view still renders context.
// Read-only: no repository/protected settings mutation controls
// (ADR-028) — the readonly note says so plainly.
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

  return (
    <section className="panel" aria-labelledby="settings-heading" aria-label="Settings">
      <h2 id="settings-heading">Settings</h2>

      <div className="settings-device" role="region" aria-label="Device summary">
        <h3>Device</h3>
        {deviceLoaded ? (
          <p>{deviceSummaryLine(device)}</p>
        ) : (
          <p role="status">Loading device summary…</p>
        )}
      </div>

      <div className="settings-project" role="region" aria-label="Current project">
        <h3>Project</h3>
        <p>{projectId !== '' ? projectId : 'No project selected.'}</p>
      </div>

      <div className="settings-doctor" role="region" aria-label="Doctor checks">
        <h3>Doctor</h3>
        {doctor.kind === 'loading' ? (
          <p role="status">Loading doctor report…</p>
        ) : doctor.kind === 'malformed' ? (
          <p role="alert">Doctor report unavailable (malformed response).</p>
        ) : doctor.kind === 'unavailable' ? (
          <p role="alert">
            Doctor unavailable: {doctor.failure.message}
          </p>
        ) : (
          <div role="group" aria-label="Doctor report" className="settings-doctor-report">
            {doctor.report.supported === false ? (
              <p role="alert">
                Unsupported platform{doctor.report.refusal ? `: ${doctor.report.refusal}` : ''}.
              </p>
            ) : null}
            {doctor.report.warnings.length > 0 ? (
              <div role="group" aria-label="Doctor warnings" className="settings-doctor-warnings">
                <h4>Warnings</h4>
                <ul>
                  {doctor.report.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div role="group" aria-label="Doctor checks list" className="settings-doctor-checks">
              <h4>Checks</h4>
              {doctorChecks(doctor.report).length === 0 ? (
                <p>No doctor checks registered.</p>
              ) : (
                <ul>
                  {doctorChecks(doctor.report).map((check) => (
                    <li key={check.id} data-status={check.status} className={`settings-doctor-check settings-doctor-check-${check.status}`}>
                      <span aria-label={`Check ${check.id} status ${doctorStatusWord(check.status)}`}>
                        {check.id}: {doctorStatusWord(check.status)} — {check.detail}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div role="group" aria-label="Doctor paths" className="settings-doctor-paths">
              <h4>Paths</h4>
              <dl>
                {doctorPathRows(doctor.report).map((row) => (
                  <div key={row.label}>
                    <dt>{row.label}</dt>
                    <dd>{row.path}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div role="group" aria-label="Doctor outbound destinations" className="settings-doctor-outbound">
              <h4>Outbound destinations</h4>
              {doctorOutbound(doctor.report).length === 0 ? (
                <p>No outbound destinations registered.</p>
              ) : (
                <ul>
                  {doctorOutbound(doctor.report).map((dest) => (
                    <li key={dest}>{dest}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      <p role="note">{SETTINGS_READONLY_NOTE}</p>
    </section>
  );
}


