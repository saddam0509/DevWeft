// Bundled flagship mission pack install (R-P02ad; learning-paths 5.1
// closure; design D1): the shipped `apartment-maintenance-001` pack
// materialises under `<data>/missions/<id>/` on a CLI-booted serve so
// `ServeOptions.missionPacksDir` resolves to a real installed pack.
// First-run seeding only: an existing pack dir is the user's installed
// content and is never overwritten (the loader's next boot leaves it
// byte-identical — the same discipline as the resource-catalogue seed).
// A symlinked packs root or pack dir, an unreadable target, or a copy
// error reports through `onRefused` and writes nothing, so the serve
// seam degrades to its empty-map 404 (logged) instead of serving a
// half-written or locally-redirected pack (design D1 symlink refusal).
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { getAsset, getAssetKeys, isSea } from 'node:sea';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApartmentFixturePack } from '../learning/index.ts';
import { CATALOGUE_PACKS } from '../learning/path-catalogue.ts';
import { applyPackInstall, planPackInstall } from '../packs/index.ts';
import type { DataRoots } from '../platform/index.ts';
import type { Store } from '../store/index.ts';

/** The flagship mission id installed by `ensureBundledMissionPacks`. */
export const FLAGSHIP_MISSION_ID = 'apartment-maintenance-001';

/** Data-root-relative default mission packs dir (learning-paths D1 layout). */
export const DEFAULT_MISSION_PACKS_DIR = 'missions';

/**
 * Copy one mission folder to `<packsDir>/<missionId>`. Returns `true` when
 * this call installed it; `false` when it was already there (never
 * overwritten) or refused. `source` is only called when a copy is needed.
 * Never throws: every failure goes to `onRefused` and yields `false`.
 */
export function installMissionDir(
  packsDir: string,
  missionId: string,
  source: () => { dir: string; cleanup?: () => void },
  onRefused?: (packDir: string, detail: string) => void,
): boolean {
  const refuse = (packDir: string, detail: string): boolean => {
    onRefused?.(packDir, detail);
    return false;
  };
  try {
    let rootStat;
    try {
      rootStat = lstatSync(packsDir);
    } catch {
      rootStat = undefined;
    }
    if (rootStat !== undefined) {
      if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) {
        return refuse(packsDir, 'mission packs root is a symlink or not a directory');
      }
    } else {
      mkdirSync(packsDir, { recursive: true });
    }

    const target = join(packsDir, missionId);
    if (existsSync(target)) {
      if (lstatSync(target).isSymbolicLink()) {
        return refuse(target, 'mission pack directory is a symlink');
      }
      return false;
    }

    const built = source();
    try {
      // Stage beside the target, verify the copy is whole, then rename
      // into place: a failed copy never leaves a half-written pack dir
      // the loader would refuse (or serve) on the next boot.
      const staging = join(packsDir, `.install-${missionId}-${process.pid}`);
      rmSync(staging, { recursive: true, force: true });
      cpSync(built.dir, staging, { recursive: true });
      const copied = readdirSync(staging).sort();
      const expected = readdirSync(built.dir).sort();
      if (JSON.stringify(copied) !== JSON.stringify(expected)) {
        rmSync(staging, { recursive: true, force: true });
        return refuse(packsDir, `mission pack ${missionId} copy was incomplete`);
      }
      // Rename is atomic on the same fs; fall back to a copy only when the
      // staging dir and target somehow span filesystems.
      try {
        renameSync(staging, target);
      } catch {
        cpSync(staging, target, { recursive: true });
        rmSync(staging, { recursive: true, force: true });
      }
      return true;
    } finally {
      built.cleanup?.();
    }
  } catch (err) {
    return refuse(packsDir, `mission pack ${missionId} install failed: ${err instanceof Error ? err.message : String(err)}`);
  }
}

/** Ensure the bundled flagship pack exists under `packsDir` (first run only). */
export function ensureBundledMissionPacks(
  packsDir: string,
  onRefused?: (packDir: string, detail: string) => void,
): boolean {
  return installMissionDir(
    packsDir,
    FLAGSHIP_MISSION_ID,
    () => {
      const { packDir } = buildApartmentFixturePack();
      return { dir: packDir, cleanup: () => rmSync(dirname(packDir), { recursive: true, force: true }) };
    },
    onRefused,
  );
}

/** SEA asset key prefix of the embedded bundled packs (written by scripts/sea.ts). */
export const SEA_PACKS_PREFIX = 'packs/';

/** Injectable probes for tests; defaults are the real `node:sea` calls. */
export interface SeaPackDeps {
  isSea?: (() => boolean) | undefined;
  getAssetKeys?: (() => string[]) | undefined;
  getAsset?: ((key: string) => ArrayBuffer) | undefined;
}

/** The content packs shipped beside the sources (`packages/devweft/packs`). */
export function bundledPackDir(packId: string): string {
  return fileURLToPath(new URL(`../../packs/${packId}/`, import.meta.url));
}

/** A readable folder of one bundled pack: the source folder, or in the single
 *  binary a temporary extraction of its embedded files (`cleanup` removes it). */
export function bundledPackSource(packId: string, deps: SeaPackDeps = {}): { dir: string; cleanup?: () => void } {
  if (!(deps.isSea ?? isSea)()) return { dir: bundledPackDir(packId) };
  const prefix = `${SEA_PACKS_PREFIX}${packId}/`;
  const dir = mkdtempSync(join(tmpdir(), 'devweft-pack-'));
  for (const key of (deps.getAssetKeys ?? getAssetKeys)()) {
    if (!key.startsWith(prefix)) continue;
    const parts = key.slice(prefix.length).split('/');
    if (parts.some((p) => p === '' || p === '..')) continue;
    const file = join(dir, ...parts);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, new Uint8Array((deps.getAsset ?? getAsset)(key)));
  }
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

/**
 * Install bundled learning packs through the ordinary pack pipeline (local
 * folder, digest planned and re-verified) and copy each pack's mission under
 * `missionsDir`. The person's Install action is the approval. Throws the
 * pipeline's `PackLifecycleError` on a refusal.
 */
export function installBundledPacks(
  store: Store,
  roots: DataRoots,
  missionsDir: string,
  packIds: readonly string[],
  sea: SeaPackDeps = {},
): Array<{ packId: string; version: string; digest: string; missionId: string; reused: boolean }> {
  return packIds.map((packId) => {
    const pack = CATALOGUE_PACKS.find((p) => p.packId === packId);
    if (pack === undefined) throw new Error(`"${packId}" is not a bundled pack`);
    const source = bundledPackSource(packId, sea);
    let plan, result;
    try {
      plan = planPackInstall(store, roots, source.dir);
      result = applyPackInstall(store, roots, plan, { approved: true, tier: 'built-in' });
    } finally {
      source.cleanup?.();
    }
    let refused: string | null = null;
    // Copy from the verified installed folder, not the bundle.
    installMissionDir(missionsDir, pack.missionId, () => ({ dir: join(result.directory, 'mission') }), (_dir, detail) => {
      refused = detail;
    });
    if (refused !== null) throw new Error(refused);
    return { packId, version: plan.manifest.version, digest: plan.digest, missionId: pack.missionId, reused: result.reused };
  });
}
