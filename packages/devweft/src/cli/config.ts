// `devweft config get|set|unset|explain [--project]` (ADR-031; deferred
// M1-03b). All writes go through the config module's only writers
// (validate-before-write); values are parsed per the schema kind.

import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import { loadConfig, setConfigValue, unsetConfigValue, ConfigError, KEY_SPECS } from '../config/index.ts';
import type { ConfigKey } from '../config/index.ts';
import { parseConfigValue, sanitize, jsonLine } from './render.ts';
import { EXIT_OK, EXIT_FAILURE } from './client.ts';
import type { CliIo } from './index.ts';

export interface ConfigCommandOptions {
  roots: DataRoots;
  action: 'get' | 'set' | 'unset' | 'explain' | 'preset';
  key?: string | undefined;
  value?: string | undefined;
  /** Preset name for the `preset` action (M6-04): writes only `preset`. */
  preset?: 'student' | 'standard' | undefined;
  project: boolean;
  all: boolean;
  json: boolean;
  cwd: string;
}

function specForKey(key: string) {
  return KEY_SPECS.find((s) => s.key === key);
}

function isForbiddenKey(key: string): boolean {
  return /token|secret|password|passwd|api[-_]?key|credential|remote|pairing|lease|taskstatus|currenttask/i.test(key);
}

function userFile(roots: DataRoots): string {
  return join(roots.config, 'config.json');
}

/** Nearest ancestor (from cwd up) holding `.devweft/config.json`, else cwd. */
function projectRoot(cwd: string): string {
  let dir = resolve(cwd);
  for (;;) {
    if (existsSync(join(dir, '.devweft', 'config.json'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return resolve(cwd);
    dir = parent;
  }
}

function projectFile(cwd: string): string {
  return join(projectRoot(cwd), '.devweft', 'config.json');
}

function targetFile(options: ConfigCommandOptions): string {
  return options.project ? projectFile(options.cwd) : userFile(options.roots);
}

function loadForRead(options: ConfigCommandOptions) {
  const project = options.project ? projectFile(options.cwd) : existsSync(projectFile(options.cwd)) ? projectFile(options.cwd) : undefined;
  return loadConfig({ userFile: userFile(options.roots), ...(project ? { projectFile: project } : {}) });
}

export async function runConfigCommand(options: ConfigCommandOptions, io: CliIo): Promise<number> {
  const { action } = options;

  // `config preset <student|standard> [--project]` (M6-04, DW-021; ADR-031):
  // writes the ordinary `preset` key only, through the validated write path.
  // The preset-derived effective values (`spendPolicy`, `learning`,
  // `maxWorkers`) follow at read time in `loadConfig` — never written here —
  // so every preset value stays individually changeable and `explain` always
  // shows its real source layer.
  if (action === 'preset') {
    const name = options.preset;
    if (name !== 'student' && name !== 'standard') {
      io.stderr('devweft config preset: missing <student|standard>\n');
      return EXIT_FAILURE;
    }
    try {
      setConfigValue(targetFile(options), 'preset', name);
    } catch (err) {
      return configErrorExit(err, io);
    }
    if (options.json) io.stdout(`${jsonLine({ key: 'preset', value: name })}\n`);
    else io.stdout(`preset = ${name}\n`);
    return EXIT_OK;
  }

  if (action === 'explain' && options.all) {
    let config;
    try {
      config = loadForRead(options);
    } catch (err) {
      return configErrorExit(err, io);
    }
    if (options.json) {
      const out: Record<string, unknown> = {};
      for (const spec of KEY_SPECS) {
        const explained = config.explain(spec.key);
        out[spec.key] = { value: explained.value, source: explained.source, ...(explained.ignoredWidening ? { ignoredWidening: explained.ignoredWidening } : {}) };
      }
      io.stdout(`${jsonLine(out)}\n`);
    } else {
      for (const spec of KEY_SPECS) {
        const explained = config.explain(spec.key);
        io.stdout(`${spec.key}: ${formatValue(explained.value)} (source: ${explained.source})${explained.ignoredWidening ? ` [ignored widening hash ${explained.ignoredWidening.hash.slice(0, 12)}… approved=${explained.ignoredWidening.approved}]` : ''}\n`);
      }
    }
    return EXIT_OK;
  }

  const keyName = options.key ?? '';
  if (keyName === '') {
    io.stderr('devweft config: missing <key>\n');
    return EXIT_FAILURE;
  }
  const spec = specForKey(keyName);
  if (!spec) {
    const fileLabel = options.project ? '.devweft/config.json' : 'config.json';
    if (isForbiddenKey(keyName)) {
      io.stderr(`devweft config: ${fileLabel}: forbidden-key at ${keyName} — key "${keyName}" is not allowed in config files\n`);
    } else {
      io.stderr(`devweft config: ${fileLabel}: unknown-key at ${keyName} — unknown key "${keyName}"\n`);
    }
    return EXIT_FAILURE;
  }
  const key = spec.key as ConfigKey;

  if (action === 'set') {
    if (options.value === undefined) {
      io.stderr(`devweft config set: missing <value> for ${keyName}\n`);
      return EXIT_FAILURE;
    }
    let parsed: string | number | boolean | string[];
    try {
      parsed = parseConfigValue(spec, options.value);
    } catch (err) {
      const fileLabel = options.project ? '.devweft/config.json' : 'config.json';
      io.stderr(`devweft config: ${fileLabel}: invalid-value at ${keyName} — ${err instanceof Error ? err.message : String(err)}\n`);
      return EXIT_FAILURE;
    }
    try {
      setConfigValue(targetFile(options), key, parsed);
    } catch (err) {
      return configErrorExit(err, io);
    }
    if (options.json) io.stdout(`${jsonLine({ key: keyName, value: parsed })}\n`);
    else io.stdout(`${keyName} = ${formatValue(parsed)}\n`);
    return EXIT_OK;
  }

  if (action === 'unset') {
    try {
      unsetConfigValue(targetFile(options), key);
    } catch (err) {
      return configErrorExit(err, io);
    }
    if (options.json) io.stdout(`${jsonLine({ key: keyName, unset: true })}\n`);
    else io.stdout(`${keyName} unset\n`);
    return EXIT_OK;
  }

  // get / explain read the resolved layers.
  let config;
  try {
    config = loadForRead(options);
  } catch (err) {
    return configErrorExit(err, io);
  }
  if (action === 'get') {
    const value = config.get(key);
    if (options.json) {
      io.stdout(`${jsonLine({ key: keyName, value })}\n`);
    } else {
      io.stdout(`${formatValue(value)}\n`);
    }
    return EXIT_OK;
  }
  // explain
  const explained = config.explain(key);
  if (options.json) {
    io.stdout(`${jsonLine({ key: keyName, value: explained.value, source: explained.source, ...(explained.ignoredWidening ? { ignoredWidening: explained.ignoredWidening } : {}) })}\n`);
  } else {
    io.stdout(`${keyName}: ${formatValue(explained.value)} (source: ${explained.source})\n`);
    if (explained.ignoredWidening) {
      const w = explained.ignoredWidening;
      io.stdout(`  ignored widening: project value ${formatValue(w.projectValue)} widens user value ${formatValue(w.userValue)} (hash ${w.hash.slice(0, 12)}…, approved=${w.approved})\n`);
    }
  }
  return EXIT_OK;
}

function formatValue(value: unknown): string {
  if (Array.isArray(value)) return value.length === 0 ? '(empty)' : value.join(', ');
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return sanitize(String(value));
}

function configErrorExit(err: unknown, io: CliIo): number {
  if (err instanceof ConfigError) {
    for (const issue of err.issues) {
      io.stderr(`devweft config: ${issue.file}: ${issue.code} at ${issue.key || '(root)'} — ${sanitize(issue.message)}\n`);
    }
    return EXIT_FAILURE;
  }
  io.stderr(`devweft config: ${err instanceof Error ? err.message : String(err)}\n`);
  return EXIT_FAILURE;
}
