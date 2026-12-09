// Validate-before-write (ADR-031): the only writers of config files. The
// candidate object is validated first; on failure nothing is written, so a
// rejected write leaves the target file byte-identical. CLI (M1-11) and the
// web UI (M5) must write through here — there is no other write path.

import { readFileSync, existsSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { dirname, basename } from 'node:path';
import { CONFIG_SCHEMA_ID, specFor, type ConfigKey } from './schema.ts';
import { validateConfigObject } from './validate.ts';
import { ConfigError, type ConfigValue } from './resolve.ts';

function fileLabel(file: string): string {
  return basename(file);
}

function readExisting(file: string): Record<string, unknown> {
  if (!existsSync(file)) return {};
  const parsed = JSON.parse(readFileSync(file, 'utf8')) as unknown;
  return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
}

function assertWritableKey(file: string, key: unknown): asserts key is ConfigKey {
  if (typeof key !== 'string' || !specFor(key)) {
    const forbidden = typeof key === 'string' && /token|secret|password|passwd|api[-_]?key|credential|remote|pairing|lease|taskstatus|currenttask/i.test(key);
    throw new ConfigError([{
      file: fileLabel(file),
      key: String(key),
      code: forbidden ? 'forbidden-key' : 'unknown-key',
      message: forbidden ? `key "${String(key)}" is not allowed in config files` : `unknown key "${String(key)}"`,
    }]);
  }
}

function validateCandidate(file: string, candidate: Record<string, unknown>): void {
  const issues = validateConfigObject(fileLabel(file), candidate);
  if (issues.length > 0) throw new ConfigError(issues);
}

function writeCandidate(file: string, candidate: Record<string, unknown>): void {
  mkdirSync(dirname(file), { recursive: true });
  // Write a sibling temp file and rename it into place, so a crash never leaves a half-written config.
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(candidate, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
  renameSync(tmp, file);
}

/** Sets one key in the target file after validation; a rejected set writes nothing. */
export function setConfigValue(file: string, key: ConfigKey, value: ConfigValue): void {
  assertWritableKey(file, key);
  const candidate: Record<string, unknown> = { $schema: CONFIG_SCHEMA_ID, ...readExisting(file), [key]: value };
  validateCandidate(file, candidate);
  writeCandidate(file, candidate);
}

/** Removes one key from the target file after validation; unsetting an unset key is a no-op. */
export function unsetConfigValue(file: string, key: ConfigKey): void {
  assertWritableKey(file, key);
  const existing = readExisting(file);
  if (!(key in existing)) return;
  const candidate: Record<string, unknown> = { $schema: CONFIG_SCHEMA_ID, ...existing };
  delete candidate[key];
  validateCandidate(file, candidate);
  writeCandidate(file, candidate);
}
