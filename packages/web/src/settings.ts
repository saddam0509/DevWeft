// Settings model (m12-tui-setup-web-settings-doctor, DW-003/DW-024;
// ADR-019/028/032/041): pure derivation of the live Settings surface —
// the discovery device summary (or an explicit unavailable note) and
// the doctor report (checks, outbound destinations, paths) from
// `GET /v1/doctor`, plus the current project context. Read-only: this
// module never builds a mutation; repository/protected settings stay
// refused (ADR-028) and are shown only as a note.

export interface SettingsDeviceView {
  cpuCores: number;
  memoryGb: number;
  gpu: string | null;
  recommendedWorkers: number;
}

export interface DoctorCheckView {
  id: string;
  status: 'ok' | 'warn' | 'fail';
  detail: string;
}

export interface DoctorReportView {
  supported: boolean;
  refusal?: string | undefined;
  paths: { config: string; data: string; logs: string; cache: string };
  warnings: string[];
  checks: DoctorCheckView[];
  outboundDestinations: string[];
}

export interface DoctorPathRow {
  label: string;
  path: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Parse a discovery `device` field; null when absent or malformed. */
export function parseDeviceSummary(value: unknown): SettingsDeviceView | null {
  if (!isRecord(value)) return null;
  const cpuCores = value.cpuCores;
  const memoryGb = value.memoryGb;
  const gpu = value.gpu;
  const recommendedWorkers = value.recommendedWorkers;
  if (typeof cpuCores !== 'number' || !Number.isFinite(cpuCores)) return null;
  if (typeof memoryGb !== 'number' || !Number.isFinite(memoryGb)) return null;
  if (gpu !== null && typeof gpu !== 'string') return null;
  if (typeof recommendedWorkers !== 'number' || !Number.isFinite(recommendedWorkers)) return null;
  return { cpuCores, memoryGb, gpu, recommendedWorkers };
}

/** Parse a `/v1/doctor` body; null when malformed (⇒ doctor-unavailable). */
export function parseDoctorReport(value: unknown): DoctorReportView | null {
  if (!isRecord(value)) return null;
  const supported = value.supported;
  if (typeof supported !== 'boolean') return null;
  const pathsRaw = value.paths;
  if (!isRecord(pathsRaw)) return null;
  const config = pathsRaw.config;
  const data = pathsRaw.data;
  const logs = pathsRaw.logs;
  const cache = pathsRaw.cache;
  if (typeof config !== 'string' || typeof data !== 'string' || typeof logs !== 'string' || typeof cache !== 'string') {
    return null;
  }
  const warningsRaw = value.warnings;
  const warnings: string[] = [];
  if (Array.isArray(warningsRaw)) {
    for (const w of warningsRaw) if (typeof w === 'string') warnings.push(w);
  }
  const checksRaw = value.checks;
  const checks: DoctorCheckView[] = [];
  if (Array.isArray(checksRaw)) {
    for (const c of checksRaw) {
      if (!isRecord(c)) continue;
      const id = c.id;
      const status = c.status;
      const detail = c.detail;
      if (typeof id !== 'string' || id === '') continue;
      if (status !== 'ok' && status !== 'warn' && status !== 'fail') continue;
      if (typeof detail !== 'string') continue;
      checks.push({ id, status, detail });
    }
  }
  const destRaw = value.outboundDestinations;
  const outboundDestinations: string[] = [];
  if (Array.isArray(destRaw)) {
    for (const d of destRaw) if (typeof d === 'string') outboundDestinations.push(d);
  }
  const refusal = typeof value.refusal === 'string' ? value.refusal : undefined;
  return {
    supported,
    ...(refusal !== undefined ? { refusal } : {}),
    paths: { config, data, logs, cache },
    warnings,
    checks,
    outboundDestinations,
  };
}

/** One-line device summary; explicit unavailable when discovery has none. */
export function deviceSummaryLine(device: SettingsDeviceView | null): string {
  if (device === null) return 'Device summary unavailable.';
  const gpu = device.gpu !== null && device.gpu !== '' ? ` · ${device.gpu}` : '';
  return `${device.cpuCores} cores · ${device.memoryGb} GB${gpu} · recommended workers ${device.recommendedWorkers}`;
}

/** Doctor checks in report order (platform sorts by id server-side). */
export function doctorChecks(report: DoctorReportView): readonly DoctorCheckView[] {
  return report.checks;
}

/** Outbound destination list in report order (sorted by the registry). */
export function doctorOutbound(report: DoctorReportView): readonly string[] {
  return report.outboundDestinations;
}

/** Labelled path rows for the resolved data roots. */
export function doctorPathRows(report: DoctorReportView): readonly DoctorPathRow[] {
  return [
    { label: 'Config', path: report.paths.config },
    { label: 'Data', path: report.paths.data },
    { label: 'Logs', path: report.paths.logs },
    { label: 'Cache', path: report.paths.cache },
  ];
}

/** One-line status word for a check (glyph+word, never colour alone). */
export function doctorStatusWord(status: DoctorCheckView['status']): string {
  if (status === 'ok') return 'ok';
  if (status === 'warn') return 'warn';
  return 'fail';
}

/** The Settings note: repository settings are read-only (ADR-028). */
export const SETTINGS_READONLY_NOTE =
  'Spend, sandbox, network and gateway settings change only from the terminal (`devweft config set`), so a browser session can never widen them.';

// shortcut: the browser is never told $HOME, so the home is inferred from
// the usual Linux/macOS layouts; if the doctor report gains a home field, use it.
const HOME_PREFIX = /(^|\s)(?:\/home\/[^/\s]+|\/Users\/[^/\s]+|\/root)(?=\/|\s|$)/g;

/** Paths under the user's home shown as `~/…` (R-H19), also inside a line of text; anything else verbatim. */
export function tildePath(text: string): string {
  return text.replace(HOME_PREFIX, '$1~');
}
