// Data-root resolution (ADR-032) and folder creation. Pure given injected
// platform/env/home values; the only host reads are the documented defaults
// (os.platform(), process.env, os.homedir(), process.cwd()).
import { mkdirSync } from 'node:fs';
import { posix, win32, isAbsolute as isAbsPosix } from 'node:path';
import { platform as hostPlatform, homedir } from 'node:os';
import type { DataRoots, PathInput } from './types.ts';

const SUBDIRS = ['config', 'data', 'logs', 'cache'] as const;

function nonEmpty(value: string | undefined): string | undefined {
  return value === undefined || value === '' ? undefined : value;
}

function envValue(env: Readonly<Record<string, string | undefined>>, key: string): string | undefined {
  return nonEmpty(env[key]);
}

/** Resolve `<home>/{config,data,logs,cache}` with platform-correct joins. */
function underHome(home: string, isWin: boolean): DataRoots {
  const p = isWin ? win32 : posix;
  return {
    config: p.join(home, 'config'),
    data: p.join(home, 'data'),
    logs: p.join(home, 'logs'),
    cache: p.join(home, 'cache'),
  };
}

/**
 * Resolve the four data roots (ADR-032). Precedence: explicit `home` input
 * (the `--home` value) > absolute `DEVWEFT_HOME` > native per-OS roots.
 * Relative or empty `DEVWEFT_HOME`/XDG values are ignored (XDG spec; design D2).
 */
export function resolvePaths(input: PathInput = {}): DataRoots {
  const platform = input.platform ?? hostPlatform();
  const env = input.env ?? process.env;
  const homeDir = input.homeDir ?? homedir();
  const isWin = platform === 'win32';
  const p = isWin ? win32 : posix;
  const isAbsolute = (value: string): boolean => (isWin ? win32.isAbsolute(value) : isAbsPosix(value));

  // One-folder override: explicit --home input, else absolute DEVWEFT_HOME.
  const explicitHome = nonEmpty(input.home);
  if (explicitHome !== undefined) {
    const home = isAbsolute(explicitHome) ? explicitHome : p.join(input.cwd ?? process.cwd(), explicitHome);
    return underHome(home, isWin);
  }
  const devweftHome = envValue(env, 'DEVWEFT_HOME');
  if (devweftHome !== undefined && isAbsolute(devweftHome)) {
    return underHome(devweftHome, isWin);
  }

  if (platform === 'darwin') {
    const base = p.join(homeDir, 'Library');
    return {
      config: p.join(base, 'Application Support', 'DevWeft', 'Config'),
      data: p.join(base, 'Application Support', 'DevWeft', 'Data'),
      logs: p.join(base, 'Logs', 'DevWeft'),
      cache: p.join(base, 'Caches', 'DevWeft'),
    };
  }

  if (isWin) {
    const localAppData = envValue(env, 'LOCALAPPDATA');
    const base =
      localAppData !== undefined && isAbsolute(localAppData)
        ? p.join(localAppData, 'DevWeft')
        : p.join(homeDir, 'AppData', 'Local', 'DevWeft');
    return {
      config: p.join(base, 'Config'),
      data: p.join(base, 'Data'),
      logs: p.join(base, 'Logs'),
      cache: p.join(base, 'Cache'),
    };
  }

  // Linux and every other POSIX platform: XDG (absolute only), else defaults.
  const xdg = (key: string, fallback: string): string => {
    const value = envValue(env, key);
    return value !== undefined && isAbsolute(value) ? p.join(value, 'devweft') : fallback;
  };
  return {
    config: xdg('XDG_CONFIG_HOME', p.join(homeDir, '.config', 'devweft')),
    data: xdg('XDG_DATA_HOME', p.join(homeDir, '.local', 'share', 'devweft')),
    logs: posix.join(xdg('XDG_STATE_HOME', p.join(homeDir, '.local', 'state', 'devweft')), 'logs'),
    cache: xdg('XDG_CACHE_HOME', p.join(homeDir, '.cache', 'devweft')),
  };
}

/**
 * Create the four root folders user-only (0700 on POSIX; OS-default ACLs on
 * Windows pending the design-D3 mechanism). Idempotent: existing folders and
 * their contents are left untouched. `<cache>` is always recreatable empty.
 */
export function ensureRoots(roots: DataRoots, platform: string = hostPlatform()): void {
  const mode = platform === 'win32' ? undefined : 0o700;
  for (const dir of SUBDIRS.map((k) => roots[k])) {
    mkdirSync(dir, { recursive: true, ...(mode === undefined ? {} : { mode }) });
  }
}
