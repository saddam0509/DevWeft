// Plugin manifest validation (ADR-034, DW-005; M7-01). The
// `devweft-plugin.json` schema is checked before any use: Kind 1 manifests
// are validated as data only, and a Kind 2 manifest must pass before the
// host builds a SandboxSpec. Pure functions over `unknown` input; no I/O.

/** Host-supported plugin protocol major (ADR-034): plugins declaring `1.x` run; `2.x` is refused. */
export const SUPPORTED_PROTOCOL_MAJOR = 1;

export const PLUGIN_PORTS = ['SkillScanner', 'KnowledgeIndex', 'BrowserEngine', 'Gateway'] as const;

export type PluginPort = (typeof PLUGIN_PORTS)[number];

export type PluginKind = 'manifest' | 'process';

/** Specialist categories (DW-025; living `specialist-integrations` spec). */
export const SPECIALIST_CATEGORIES = ['design', 'research', 'media', 'simulation', 'security'] as const;

export type SpecialistCategory = (typeof SPECIALIST_CATEGORIES)[number];

/**
 * Optional specialist block (DW-025; ADR-034): a Kind 2 process plugin that
 * declares the capability tags it `provides` and whether it `needsModel`.
 * Network needs use the existing `capabilities.origins`.
 */
export interface SpecialistBlock {
  category: SpecialistCategory;
  provides: string[];
  needsModel: boolean;
}

export interface PluginCapabilities {
  paths: { read: string[]; write: string[] };
  origins: string[];
  maxMemoryMb: number;
  maxTimeMs: number;
}

export interface PluginManifest {
  name: string;
  version: string;
  licence: string;
  port: PluginPort;
  protocol: string;
  entry: string[];
  capabilities: PluginCapabilities;
  /** Absent means Kind 2 (process). `'manifest'` means Kind 1 (data only). */
  kind?: 'manifest';
  /**
   * Tree digest pinned at approval (ADR-024/ADR-034; recorded by the later
   * intake task). The host checks an L0 opt-in against this pin — it does
   * not compute digests. Absent for plain approved manifests not yet pinned.
   */
  digest?: string;
  /**
   * Specialist adapter declaration (DW-025; living
   * `specialist-integrations` spec). Present only on Kind 2 process
   * plugins; absent on ordinary plugins and Kind 1 manifests.
   */
  specialist?: SpecialistBlock;
}

export interface ManifestIssue {
  path: string;
  reason: string;
}

export type ManifestValidation =
  | { ok: true; manifest: PluginManifest }
  | { ok: false; issues: ManifestIssue[] };

export type ProtocolCheck = { ok: true } | { ok: false; declaredMajor: number | null; reason: string };

const ALLOWED_FIELDS = new Set([
  'name',
  'version',
  'licence',
  'port',
  'protocol',
  'entry',
  'capabilities',
  'kind',
  'digest',
  'specialist',
]);

const ALLOWED_ORIGIN_PROTOCOLS = new Set(['http:', 'https:', 'ws:', 'wss:']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'string');
}

/** Absolute POSIX/Windows paths only; `..` segments and empty entries fail. */
function validDeclaredPath(p: string): boolean {
  if (p === '') return false;
  const absolute = p.startsWith('/') || /^[A-Za-z]:[\\/]/.test(p) || p.startsWith('\\\\');
  if (!absolute) return false;
  return !p.split(/[\\/]/).includes('..');
}

function validOrigin(o: string): boolean {
  if (o.includes('*')) return false;
  try {
    const url = new URL(o);
    return ALLOWED_ORIGIN_PROTOCOLS.has(url.protocol) && url.host !== '';
  } catch {
    return false;
  }
}

/**
 * Validate an already-approved (or candidate) `devweft-plugin.json` object
 * against the plugin-api schema (ADR-034). Returns a typed manifest or the
 * full list of issues; nothing is registered from a failing manifest.
 */
export function validateManifest(input: unknown): ManifestValidation {
  const issues: ManifestIssue[] = [];
  const fail = (path: string, reason: string) => issues.push({ path, reason });

  if (!isRecord(input)) {
    return { ok: false, issues: [{ path: '$', reason: 'manifest must be a JSON object' }] };
  }

  for (const key of Object.keys(input)) {
    if (!ALLOWED_FIELDS.has(key)) fail(key, `unknown field "${key}"`);
  }

  const name = input['name'];
  if (!isNonEmptyString(name) || /\s/.test(name)) {
    fail('name', 'name must be a non-empty string without whitespace');
  }

  const version = input['version'];
  if (!isNonEmptyString(version) || !/^\d+\.\d+\.\d+$/.test(version)) {
    fail('version', 'version must be semver "x.y.z"');
  }

  const licence = input['licence'];
  if (!isNonEmptyString(licence)) {
    fail('licence', 'licence is required');
  }

  const port = input['port'];
  if (typeof port !== 'string' || !(PLUGIN_PORTS as readonly string[]).includes(port)) {
    fail('port', `port must be one of ${PLUGIN_PORTS.join('|')}`);
  }

  const protocol = input['protocol'];
  if (!isNonEmptyString(protocol)) {
    fail('protocol', 'protocol is required (e.g. "1.x")');
  }

  const entry = input['entry'];
  if (!isStringArray(entry) || entry.length === 0 || !isNonEmptyString(entry[0])) {
    fail('entry', 'entry must be a non-empty string array (entry command)');
  }

  const kind = input['kind'];
  if (kind !== undefined && kind !== 'manifest') {
    fail('kind', 'kind must be "manifest" (Kind 1) or absent (Kind 2 process)');
  }

  const digest = input['digest'];
  if (digest !== undefined && !isNonEmptyString(digest)) {
    fail('digest', 'digest must be a non-empty string when present');
  }

  const capabilities = input['capabilities'];
  let caps: PluginCapabilities | undefined;
  if (!isRecord(capabilities)) {
    fail('capabilities', 'capabilities object is required');
  } else {
    for (const key of Object.keys(capabilities)) {
      if (!['paths', 'origins', 'maxMemoryMb', 'maxTimeMs'].includes(key)) {
        fail(`capabilities.${key}`, `unknown field "capabilities.${key}"`);
      }
    }
    const paths = capabilities['paths'];
    let read: string[] | undefined;
    let write: string[] | undefined;
    if (!isRecord(paths)) {
      fail('capabilities.paths', 'capabilities.paths { read, write } is required');
    } else {
      if (!isStringArray(paths['read']) || !(paths['read'] as string[]).every(validDeclaredPath)) {
        fail('capabilities.paths.read', 'paths.read must be absolute paths without ".."');
      } else {
        read = paths['read'] as string[];
      }
      if (!isStringArray(paths['write']) || !(paths['write'] as string[]).every(validDeclaredPath)) {
        fail('capabilities.paths.write', 'paths.write must be absolute paths without ".."');
      } else {
        write = paths['write'] as string[];
      }
    }
    const origins = capabilities['origins'];
    if (!isStringArray(origins) || !(origins as string[]).every(validOrigin)) {
      fail('capabilities.origins', 'origins must be http(s)/ws(s) URLs without wildcards');
    }
    const maxMemoryMb = capabilities['maxMemoryMb'];
    if (typeof maxMemoryMb !== 'number' || !Number.isInteger(maxMemoryMb) || maxMemoryMb <= 0 || maxMemoryMb > 65536) {
      fail('capabilities.maxMemoryMb', 'maxMemoryMb must be a positive integer ≤ 65536');
    }
    const maxTimeMs = capabilities['maxTimeMs'];
    if (typeof maxTimeMs !== 'number' || !Number.isInteger(maxTimeMs) || maxTimeMs <= 0) {
      fail('capabilities.maxTimeMs', 'maxTimeMs must be a positive integer');
    }
    if (read !== undefined && write !== undefined && isStringArray(origins) &&
        typeof maxMemoryMb === 'number' && typeof maxTimeMs === 'number') {
      caps = {
        paths: { read, write },
        origins: origins as string[],
        maxMemoryMb,
        maxTimeMs,
      };
    }
  }

  // Specialist block (DW-025): optional; when present it must describe a
  // Kind 2 process adapter — a Kind 1 (data-only) manifest has no process
  // to activate, so declaring `specialist` there is a schema failure.
  const specialistInput = input['specialist'];
  let specialist: SpecialistBlock | undefined;
  if (specialistInput !== undefined) {
    if (!isRecord(specialistInput)) {
      fail('specialist', 'specialist must be an object { category, provides, needsModel }');
    } else {
      for (const key of Object.keys(specialistInput)) {
        if (!['category', 'provides', 'needsModel'].includes(key)) {
          fail(`specialist.${key}`, `unknown field "specialist.${key}"`);
        }
      }
      const category = specialistInput['category'];
      const categoryOk =
        typeof category === 'string' && (SPECIALIST_CATEGORIES as readonly string[]).includes(category);
      if (!categoryOk) {
        fail('specialist.category', `category must be one of ${SPECIALIST_CATEGORIES.join('|')}`);
      }
      const provides = specialistInput['provides'];
      const providesOk =
        isStringArray(provides) &&
        (provides as string[]).length > 0 &&
        (provides as string[]).every((p) => p.trim() !== '');
      if (!providesOk) {
        fail('specialist.provides', 'provides must be a non-empty array of non-empty capability tags');
      }
      const needsModel = specialistInput['needsModel'];
      if (typeof needsModel !== 'boolean') {
        fail('specialist.needsModel', 'needsModel must be a boolean');
      }
      if (kind === 'manifest') {
        fail('specialist', 'a Kind 1 (data-only) manifest cannot declare a specialist block; specialists are Kind 2 process plugins');
      }
      if (categoryOk && providesOk && typeof needsModel === 'boolean' && kind !== 'manifest') {
        specialist = {
          category: category as SpecialistCategory,
          provides: [...(provides as string[])],
          needsModel,
        };
      }
    }
  }

  if (issues.length > 0 || caps === undefined) {
    if (issues.length === 0) fail('capabilities', 'capabilities are invalid');
    return { ok: false, issues };
  }

  const manifest: PluginManifest = {
    name: name as string,
    version: version as string,
    licence: licence as string,
    port: port as PluginPort,
    protocol: protocol as string,
    entry: entry as string[],
    capabilities: caps,
    ...(kind === 'manifest' ? { kind: 'manifest' as const } : {}),
    ...(isNonEmptyString(digest) ? { digest } : {}),
    ...(specialist !== undefined ? { specialist } : {}),
  };
  return { ok: true, manifest };
}

/** Extract the major version from `"1.x"`, `"1.1"` or `"1.2.3"`; null when unparseable. */
export function parseProtocolMajor(protocol: string): number | null {
  const match = /^(\d+)\.(x|\d+)(?:\.\d+)?$/.exec(protocol.trim());
  if (!match) return null;
  const major = Number(match[1]);
  return Number.isInteger(major) ? major : null;
}

/** Refuse a manifest whose declared protocol major is not the supported one (ADR-034). */
export function checkProtocol(manifest: Pick<PluginManifest, 'protocol'>): ProtocolCheck {
  const declaredMajor = parseProtocolMajor(manifest.protocol);
  if (declaredMajor === null) {
    return { ok: false, declaredMajor: null, reason: `unparseable protocol "${manifest.protocol}"` };
  }
  if (declaredMajor !== SUPPORTED_PROTOCOL_MAJOR) {
    return {
      ok: false,
      declaredMajor,
      reason: `unsupported protocol major ${declaredMajor} (host supports ${SUPPORTED_PROTOCOL_MAJOR}.x)`,
    };
  }
  return { ok: true };
}
