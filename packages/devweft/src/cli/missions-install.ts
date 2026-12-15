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
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { buildApartmentFixturePack } from '../learning/index.ts';

/** The flagship mission id installed by `ensureBundledMissionPacks`. */
export const FLAGSHIP_MISSION_ID = 'apartment-maintenance-001';

/** Data-root-relative default mission packs dir (learning-paths D1 layout). */
export const DEFAULT_MISSION_PACKS_DIR = 'missions';

/**
 * Ensure the bundled flagship pack exists under `packsDir` (the installed
 * packs root serve loads from). Returns `true` when this call installed
 * it; `false` when it was already there (never overwritten) or refused.
 * Never throws: every failure goes to `onRefused` and yields `false`.
 */
export function ensureBundledMissionPacks(
  packsDir: string,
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

    const target = join(packsDir, FLAGSHIP_MISSION_ID);
    if (existsSync(target)) {
      if (lstatSync(target).isSymbolicLink()) {
        return refuse(target, 'mission pack directory is a symlink');
      }
      return false;
    }

    const { packDir: built } = buildApartmentFixturePack();
    try {
      // Stage beside the target, verify the copy is whole, then rename
      // into place: a failed copy never leaves a half-written pack dir
      // the loader would refuse (or serve) on the next boot. The temp
      // builder dir lives next to its target so the rename is same-fs.
      const staging = join(packsDir, `.install-${FLAGSHIP_MISSION_ID}-${process.pid}`);
      rmSync(staging, { recursive: true, force: true });
      cpSync(built, staging, { recursive: true });
      const copied = readdirSync(staging).sort();
      const expected = readdirSync(built).sort();
      if (JSON.stringify(copied) !== JSON.stringify(expected)) {
        rmSync(staging, { recursive: true, force: true });
        return refuse(packsDir, 'flagship mission pack copy was incomplete');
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
      rmSync(dirname(built), { recursive: true, force: true });
    }
  } catch (err) {
    return refuse(packsDir, `flagship mission pack install failed: ${err instanceof Error ? err.message : String(err)}`);
  }
}
