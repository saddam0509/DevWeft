// Hand-written schema validation (ADR-031): no dependency. Errors name the
// file and key path and are never silently dropped. Secret, token,
// remote-access, pairing and runtime-state keys are rejected structurally:
// the schema declares additionalProperties false, so only declared keys pass.

import { CONFIG_SCHEMA_ID, KEY_SPEC_MAP, isValidGatewayBaseUrl, type KeySpec } from './schema.ts';
import { validateRolesConfig } from '../roles/index.ts';

export type IssueCode =
  | 'missing-schema'
  | 'schema-mismatch'
  | 'unknown-key'
  | 'forbidden-key'
  | 'invalid-value'
  | 'invalid-json'
  | 'not-an-object';

export interface ConfigIssue {
  readonly file: string;
  readonly key: string;
  readonly code: IssueCode;
  readonly message: string;
}

const FORBIDDEN_RE = /token|secret|password|passwd|api[-_]?key|credential|remote|pairing|lease|taskstatus|currenttask/i;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function valueIssue(file: string, spec: KeySpec, value: unknown): ConfigIssue | undefined {
  const bad = (key: string, message: string): ConfigIssue => ({ file, key, code: 'invalid-value', message });
  if (spec.key === 'gatewayBaseUrl') {
    if (typeof value !== 'string') return bad(spec.key, `expected a string, got ${typeof value}`);
    if (!isValidGatewayBaseUrl(value)) return bad(spec.key, 'must be a loopback http/https URL or empty');
    return undefined;
  }
  if (spec.kind === 'roles') {
    // M9-04 (ADR-041 decision 6): the roles object validates through the
    // roles port — config files and the API share one validator.
    const issues = validateRolesConfig(value);
    return issues.length === 0 ? undefined : bad(spec.key, issues.join('; '));
  }
  if (spec.kind === 'string') {
    return typeof value === 'string' ? undefined : bad(spec.key, `expected a string, got ${typeof value}`);
  }
  if (spec.kind === 'boolean') {
    return typeof value === 'boolean' ? undefined : bad(spec.key, `expected a boolean, got ${typeof value}`);
  }
  if (spec.kind === 'number') {
    if (typeof value !== 'number' || !Number.isFinite(value)) return bad(spec.key, 'expected a finite number');
    if (spec.minimum !== undefined && value < spec.minimum) return bad(spec.key, `must be at least ${spec.minimum}`);
    // M3-09: stallMinutes is a whole-minute threshold, so fractional
    // values (e.g. 1.5) are rejected alongside zero/negative.
    if (spec.key === 'stallMinutes' && !Number.isInteger(value)) {
      return bad(spec.key, 'must be a positive integer number of minutes');
    }
    // R-U03b: untrackedFilesThreshold is a whole-file count, so
    // fractional values are rejected alongside negative ones.
    if (spec.key === 'untrackedFilesThreshold' && !Number.isInteger(value)) {
      return bad(spec.key, 'must be a non-negative integer file count');
    }
    // M9-03: discovery probe ports are whole TCP ports in 1-65535.
    if (
      (spec.key === 'discoveryOmniroutePort' || spec.key === 'discoveryMagpiePort' || spec.key === 'discoveryOllamaPort' || spec.key === 'discoveryLmstudioPort') &&
      (!Number.isInteger(value) || value < 1 || value > 65535)
    ) {
      return bad(spec.key, 'must be an integer TCP port between 1 and 65535');
    }
    if (spec.key === 'routerPort' && (!Number.isInteger(value) || value < 1024 || value > 65535)) {
      return bad(spec.key, 'must be an integer TCP port between 1024 and 65535');
    }
    return undefined;
  }
  if (spec.kind === 'string-enum') {
    return typeof value === 'string' && (spec.enumValues ?? []).includes(value)
      ? undefined
      : bad(spec.key, `must be one of: ${(spec.enumValues ?? []).join(', ')}`);
  }
  // string-array
  if (!Array.isArray(value)) return bad(spec.key, `expected an array of strings, got ${typeof value}`);
  for (let i = 0; i < value.length; i++) {
    if (typeof value[i] !== 'string') return bad(`${spec.key}[${i}]`, 'expected a string');
  }
  return undefined;
}

/** Validates a parsed config object; returns every issue found (empty = valid). */
export function validateConfigObject(file: string, value: unknown): ConfigIssue[] {
  if (!isPlainObject(value)) {
    return [{ file, key: '', code: 'not-an-object', message: 'config file must be a JSON object' }];
  }
  const issues: ConfigIssue[] = [];
  if (!('$schema' in value)) {
    issues.push({ file, key: '$schema', code: 'missing-schema', message: 'config file must declare "$schema"' });
  } else if (value['$schema'] !== CONFIG_SCHEMA_ID) {
    issues.push({
      file,
      key: '$schema',
      code: 'schema-mismatch',
      message: `unknown $schema identifier: ${String(value['$schema'])} (expected ${CONFIG_SCHEMA_ID})`,
    });
  }
  for (const [key, v] of Object.entries(value)) {
    if (key === '$schema') continue;
    const spec = KEY_SPEC_MAP.get(key);
    if (!spec) {
      const forbidden = FORBIDDEN_RE.test(key);
      issues.push({
        file,
        key,
        code: forbidden ? 'forbidden-key' : 'unknown-key',
        message: forbidden
          ? `key "${key}" is not allowed in config files (secrets, remote-access and runtime state stay out)`
          : `unknown key "${key}"`,
      });
      continue;
    }
    const issue = valueIssue(file, spec, v);
    if (issue) issues.push(issue);
  }
  return issues;
}

/** Parses JSON text and validates it; a parse failure is one `invalid-json` issue. */
export function validateConfigText(file: string, text: string): ConfigIssue[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [{ file, key: '', code: 'invalid-json', message: 'config file is not valid JSON' }];
  }
  return validateConfigObject(file, parsed);
}
