// Doctor checks for Windows symlink support and the quality tools on PATH
// (ADR-032: modules register checks through Platform.registerDoctorCheck).

import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import { findOnPath } from './quality-tools.ts';

/** Install hints that match the owner-clicked installers in quality-tools.ts. */
export const QUALITY_TOOL_INSTALL_HINTS: Record<'openspec' | 'graphify', string> = {
  openspec: 'npm install -g @fission-ai/openspec@2.4.2',
  graphify: 'pipx install graphifyy (or: uv tool install graphifyy)',
};

/**
 * Windows Developer Mode check: probe real symlink creation in a scratch
 * folder and remove it again. Elsewhere symlinks work by default.
 */
export function symlinkDoctorCheck(platform: string = process.platform): { status: 'ok' | 'warn'; detail: string } {
  if (platform !== 'win32') {
    return { status: 'ok', detail: 'not Windows (symlinks work by default)' };
  }
  let dir: string;
  try {
    dir = mkdtempSync(join(tmpdir(), 'devweft-doctor-symlink-'));
  } catch {
    return { status: 'warn', detail: 'could not create a scratch folder to probe symlink support' };
  }
  try {
    const target = join(dir, 'target');
    const link = join(dir, 'link');
    writeFileSync(target, 'probe');
    try {
      symlinkSync(target, link);
      return { status: 'ok', detail: 'symlink creation works (Developer Mode or administrator)' };
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code ?? 'unknown';
      return {
        status: 'warn',
        detail: code === 'EPERM'
          ? 'symlink creation is refused (EPERM): turn on Developer Mode (Settings > System > For developers) or run as administrator; OpenCode plugin install copies the file instead'
          : `symlink creation failed (${code}): ${(err as Error).message}`,
      };
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** OpenSpec and Graphify must be on PATH; a missing tool names its install step. */
export function qualityToolsDoctorCheck(): { status: 'ok' | 'warn'; detail: string } {
  const missing = (['openspec', 'graphify'] as const).filter((tool) => findOnPath(tool) === null);
  if (missing.length === 0) return { status: 'ok', detail: 'openspec and graphify found on PATH' };
  const hints = missing.map((tool) => `${tool}: ${QUALITY_TOOL_INSTALL_HINTS[tool]}`).join('; ');
  return { status: 'warn', detail: `missing on PATH — install with ${hints}` };
}

/** The doctor registry is process-global: register these checks once. */
let registered = false;

export function registerExecutionDoctorChecks(): void {
  if (registered) return;
  registered = true;
  Platform.registerDoctorCheck({ id: 'windows-dev-mode', run: () => symlinkDoctorCheck() });
  Platform.registerDoctorCheck({ id: 'quality-tools', run: () => qualityToolsDoctorCheck() });
}
