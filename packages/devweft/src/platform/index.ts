// Platform port (ADR-029): per-OS data roots (ADR-032), user-only folder
// creation, the doctor registry/report (ADR-023) and the outbound-destination
// registry (ADR-035). Other modules import only this file. Node built-ins
// only; no network calls. The `devweft doctor` CLI rendering is M1-11.
import { resolvePaths, ensureRoots } from './roots.ts';
import type { EnsureRootsOptions } from './roots.ts';
import { applyOwnerOnlyAcl, checkOwnerOnlyDir, checkOwnerOnlyFileAcl, checkOwnerOnlyPath, defaultOwnerOnlyDirCheck, defaultOwnerOnlyFileCheck, defaultOwnerOnlyPathCheck } from './acl.ts';
import { registerDoctorCheck, registerOutboundDestination, runDoctor } from './doctor.ts';
import type { AclApplyResult, AclCheckResult, CommandRunner, DataRoots, DoctorCheck, DoctorInput, PathInput, Unregister } from './types.ts';

export type {
  AclApplyResult,
  AclCheckResult,
  CommandResult,
  CommandRunner,
  DataRoots,
  PathInput,
  DoctorCheck,
  DoctorCheckResult,
  DoctorCheckStatus,
  DoctorInput,
  DoctorReport,
  OwnerOnlyDirCheck,
  Unregister,
} from './types.ts';
export type { EnsureRootsOptions } from './roots.ts';

/** Options for the Windows ACL functions (injectable runner and env). */
export interface AclOptions {
  runner?: CommandRunner | undefined;
  env?: Readonly<Record<string, string | undefined>> | undefined;
}

/** Implementation namespace matching the shared contract `Platform.paths()` (ADR-032). */
export const Platform = {
  paths(input?: PathInput): DataRoots {
    return resolvePaths(input ?? {});
  },
  ensureRoots(roots: DataRoots, platform?: string, options?: EnsureRootsOptions): void {
    ensureRoots(roots, platform, options);
  },
  /** Apply the owner-only ACL to one Windows directory (ADR-032). */
  applyOwnerOnlyAcl(dir: string, options?: AclOptions): AclApplyResult {
    return applyOwnerOnlyAcl(dir, options);
  },
  /** Read a directory ACL back and confirm it is owner-only (ADR-032). */
  checkOwnerOnlyDir(dir: string, options?: AclOptions): AclCheckResult {
    return checkOwnerOnlyDir(dir, options);
  },
  /** Read any path's ACL back and confirm only the current user has access. */
  checkOwnerOnlyPath(target: string, options?: AclOptions & { requireNoInherited?: boolean | undefined }): AclCheckResult {
    return checkOwnerOnlyPath(target, options);
  },
  /**
   * Guarded-file verdict: file ACL and containing-directory ACL (ADR-032).
   * The directory may be omitted, in which case it is derived from the file.
   */
  checkOwnerOnlyFile(file: string, dirOrOptions?: string | AclOptions, options?: AclOptions): AclCheckResult {
    return checkOwnerOnlyFileAcl(file, dirOrOptions, options);
  },
  /** Default containing-directory check for guarded files on Windows. */
  ownerOnlyDirCheck: defaultOwnerOnlyDirCheck,
  /** Default effective-ACL check for a guarded file on Windows. */
  ownerOnlyPathCheck: defaultOwnerOnlyPathCheck,
  /** Default guarded-file check (file + containing directory) on Windows. */
  ownerOnlyFileCheck: defaultOwnerOnlyFileCheck,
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
