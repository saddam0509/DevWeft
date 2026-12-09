// Platform port (ADR-029): per-OS data roots (ADR-032), user-only folder
// creation, the doctor registry/report (ADR-023) and the outbound-destination
// registry (ADR-035). Other modules import only this file. Node built-ins
// only; no network calls. The `devweft doctor` CLI rendering is M1-11.
import { resolvePaths, ensureRoots } from './roots.ts';
import { registerDoctorCheck, registerOutboundDestination, runDoctor } from './doctor.ts';
import type { DataRoots, DoctorCheck, DoctorInput, PathInput, Unregister } from './types.ts';

export type {
  DataRoots,
  PathInput,
  DoctorCheck,
  DoctorCheckResult,
  DoctorCheckStatus,
  DoctorInput,
  DoctorReport,
  Unregister,
} from './types.ts';

/** Implementation namespace matching the shared contract `Platform.paths()` (ADR-032). */
export const Platform = {
  paths(input?: PathInput): DataRoots {
    return resolvePaths(input ?? {});
  },
  ensureRoots(roots: DataRoots): void {
    ensureRoots(roots);
  },
  registerDoctorCheck(check: DoctorCheck): Unregister {
    return registerDoctorCheck(check);
  },
  registerOutboundDestination(destination: string): Unregister {
    return registerOutboundDestination(destination);
  },
  doctor(input?: DoctorInput): import('./types.ts').DoctorReport {
    return runDoctor(input ?? {});
  },
} as const;
