// Installed agent CLIs for the spawn picker (`GET /v1/agents/clis`): absolute
// path, version, models (listed by the CLI itself when that is cheap and
// local, else a short known list) and effort levels. Probes never send a
// prompt, so they spend no quota. Cached briefly.
import { execFile, execFileSync } from 'node:child_process';
import { isAbsolute } from 'node:path';
import { realpathSync } from 'node:fs';
import { CLI_ADAPTERS } from '../execution/index.ts';

export interface InstalledCli {
  id: string;
  label: string;
  binary: string;
  installed: boolean;
  path: string | null;
  version: string | null;
  models: string[];
  modelsSource: 'cli' | 'known' | 'none';
  efforts: string[];
  paid: boolean;
  supportsResume: boolean;
}

/** Absolute path of `binary` on PATH, or null (no shell; `which`/`where`). */
export function whichCommand(binary: string): string | null {
  try {
    const out = execFileSync(process.platform === 'win32' ? 'where' : 'which', [binary], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000 });
    const first = out.trim().split(/\r?\n/)[0];
    return first !== undefined && first !== '' && isAbsolute(first) ? first : null;
  } catch {
    return null;
  }
}

const run = (cmd: string, args: readonly string[], timeoutMs: number): Promise<string | null> => new Promise((done) => {
  execFile(cmd, [...args], { encoding: 'utf8', timeout: timeoutMs, maxBuffer: 2 * 1024 * 1024, env: { ...process.env, NO_COLOR: '1' } }, (err, stdout) => {
    done(err ? null : stdout);
  });
});

const MODEL_LINE = /^[A-Za-z0-9][A-Za-z0-9._:/#@+-]{1,127}$/;

export function createCliProbe(options: { which?: (b: string) => string | null; ttlMs?: number } = {}): () => Promise<InstalledCli[]> {
  const which = options.which ?? whichCommand;
  const ttl = options.ttlMs ?? 60_000;
  let cached: { at: number; value: Promise<InstalledCli[]> } | null = null;
  return () => {
    if (cached !== null && Date.now() - cached.at < ttl) return cached.value;
    const value = Promise.all(CLI_ADAPTERS.map(async (a): Promise<InstalledCli> => {
      const path = which(a.binary);
      const base = { id: a.id, label: a.label, binary: a.binary, paid: a.paid, efforts: [...a.efforts], supportsResume: a.resume({}) !== null };
      if (path === null) return { ...base, installed: false, path: null, version: null, models: [], modelsSource: 'none' };
      const versionOut = await run(path, ['--version'], 5000);
      const version = versionOut === null ? null : (/\d+\.\d+(?:\.\d+)?/.exec(versionOut)?.[0] ?? null);
      let real = path;
      try { real = realpathSync(path); } catch { /* keep the PATH entry */ }
      if (a.impostor !== undefined && (a.impostor.test(real) || (versionOut !== null && a.impostor.test(versionOut)))) {
        return { ...base, installed: false, path: null, version: null, models: [], modelsSource: 'none' };
      }
      let models: string[] = [];
      let modelsSource: InstalledCli['modelsSource'] = 'none';
      if (a.listModelsArgs !== undefined) {
        const out = await run(path, a.listModelsArgs, 10_000);
        if (out !== null) {
          // One id per line; `agy models` adds a tab and a display name.
          models = out.split(/\r?\n/).map((l) => (l.split('\t')[0] ?? '').trim()).filter((l) => MODEL_LINE.test(l)).slice(0, 500);
          if (models.length > 0) modelsSource = 'cli';
        }
      }
      if (models.length === 0 && a.knownModels.length > 0) { models = [...a.knownModels]; modelsSource = 'known'; }
      return { ...base, installed: true, path, version, models, modelsSource };
    }));
    cached = { at: Date.now(), value };
    return value;
  };
}
