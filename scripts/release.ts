// Release 0.1 gate (ADR-028): notices file, CycloneDX SBOM and checksums,
// generated from the bundled component tree with no timestamp and no random
// serial number, so the same tree yields identical bytes. Node standard
// library only; `npm pack` runs with an argument array, never a shell
// string; nothing here tags, publishes or touches the network.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSbom, renderSbom } from './sbom.ts';

export { parseSbom, renderSbom } from './sbom.ts';
export type { SbomComponent } from './sbom.ts';

export interface Component {
  name: string;
  version: string;
  license: string;
  source: string;
  bundled: boolean;
  notice?: string;
}

interface LockPackage {
  version?: string;
  license?: string;
  resolved?: string;
  dev?: boolean;
  /** Relative path of the package's own NOTICE file, when it carries one (ADR-030). */
  noticeFile?: string;
  link?: boolean;
}

interface Lockfile {
  packages?: Record<string, LockPackage>;
}

/** Reader for a component's NOTICE file; injected so tests need no real packages. */
export type NoticeReader = (componentPath: string, noticeFile: string) => string | undefined;

/**
 * Default NOTICE reader: reads `<root>/<componentPath>/<noticeFile>` when it
 * exists. A `noticeFile` escaping the workspace root is refused (returns
 * `undefined`) — the path comes from the lockfile, which is untrusted input.
 */
function defaultNoticeReader(root: string): NoticeReader {
  return (componentPath, noticeFile) => {
    const target = resolve(root, componentPath, noticeFile);
    const rootResolved = resolve(root);
    if (target !== rootResolved && !target.startsWith(`${rootResolved}/`)) return undefined;
    if (!existsSync(target)) return undefined;
    return readFileSync(target, 'utf8');
  };
}

interface Manifest {
  name?: string;
  version?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  workspaces?: string[] | { packages?: string[] };
  files?: string[];
}

const SIMPLE_SPDX = /^[A-Za-z0-9.+-]+$/;

/**
 * Bundled components from a lockfile: `node_modules/*` entries that are not
 * dev-only. When a lockfile entry names its own NOTICE file (`noticeFile`),
 * the reader supplies that text verbatim (ADR-030; ADR-019); components
 * without one carry no notice.
 */
export function collectFromLockfile(lock: Lockfile, readNotice?: NoticeReader): Component[] {
  const out: Component[] = [];
  for (const [path, pkg] of Object.entries(lock.packages ?? {})) {
    // `link` entries are workspace symlinks to first-party packages, never bundled third-party code.
    if (!path.startsWith('node_modules/') || pkg.dev === true || pkg.link === true) continue;
    const name = path.slice('node_modules/'.length);
    // Nested node_modules paths (a/node_modules/b) name the inner package.
    const inner = name.lastIndexOf('node_modules/');
    const pkgName = inner >= 0 ? name.slice(inner + 'node_modules/'.length) : name;
    const component: Component = {
      name: pkgName,
      version: pkg.version ?? '',
      license: pkg.license ?? 'NOASSERTION',
      source: pkg.resolved ?? '',
      bundled: true,
    };
    if (pkg.noticeFile && readNotice) {
      const notice = readNotice(path, pkg.noticeFile);
      if (notice !== undefined) component.notice = notice;
    }
    out.push(component);
  }
  out.sort((a, b) => `${a.name}@${a.version}`.localeCompare(`${b.name}@${b.version}`));
  return out;
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

/**
 * The bundled component tree for a workspace root. With a lockfile the
 * components are its non-dev `node_modules/*` entries. Without one, a
 * workspace declaring external dependencies fails the gate (an
 * undetectable tree); a workspace with none bundles nothing.
 */
export function collect(root: string): Component[] {
  const lockPath = join(root, 'package-lock.json');
  if (existsSync(lockPath)) {
    return collectFromLockfile(readJson<Lockfile>(lockPath), defaultNoticeReader(root));
  }
  const manifests = [join(root, 'package.json')];
  const rootManifest = readJson<Manifest>(join(root, 'package.json'));
  const patterns = Array.isArray(rootManifest.workspaces)
    ? rootManifest.workspaces
    : rootManifest.workspaces?.packages ?? [];
  const packagesDir = join(root, 'packages');
  if (existsSync(packagesDir)) {
    for (const name of readdirSync(packagesDir)) {
      const manifest = join(packagesDir, name, 'package.json');
      if (existsSync(manifest)) manifests.push(manifest);
    }
  }
  void patterns;
  const external: string[] = [];
  for (const path of manifests) {
    const manifest = readJson<Manifest>(path);
    for (const [name, range] of Object.entries(manifest.dependencies ?? {})) {
      external.push(`${name}@${range} (${basename(dirname(path)) === 'packages' ? 'root' : path})`);
    }
  }
  if (external.length > 0) {
    throw new Error(
      `external dependencies declared without a lockfile (undetectable tree): ${external.join(', ')}; ` +
      'run `npm install` to generate package-lock.json',
    );
  }
  return [];
}

export function renderNotices(components: Component[]): string {
  const sorted = [...components].sort((a, b) => `${a.name}@${a.version}`.localeCompare(`${b.name}@${b.version}`));
  const lines: string[] = [
    '# Third-party notices',
    '',
    'Every bundled component appears exactly once with its name, version, licence, source and bundled flag.',
    '',
    '| Name | Version | Licence | Source | Bundled |',
    '| --- | --- | --- | --- | --- |',
  ];
  for (const c of sorted) {
    lines.push(`| ${c.name} | ${c.version} | ${c.license} | ${c.source} | ${c.bundled ? 'true' : 'false'} |`);
  }
  lines.push('');
  if (sorted.length === 0) {
    lines.push('No third-party components are bundled.');
    lines.push('');
  }
  for (const c of sorted) {
    if (!c.notice) continue;
    lines.push(`## ${c.name}`);
    lines.push('');
    lines.push(c.notice);
    lines.push('');
  }
  return `${lines.join('\n')}\n`;
}

export function parseNotices(text: string): Component[] {
  const out: Component[] = [];
  const byKey = new Map<string, Component>();
  let current: Component | undefined;
  let noticeLines: string[] | undefined;
  const flushNotice = (): void => {
    if (current && noticeLines) {
      // Verbatim NOTICE text: the section body between its heading and the
      // next heading; the blank line after the heading and the trailing
      // blank line renderNotices adds are framing, not body.
      const body = noticeLines.join('\n').replace(/^\n+/, '').replace(/\n+$/, '');
      if (body !== '') current.notice = body;
    }
    noticeLines = undefined;
  };
  for (const line of text.split('\n')) {
    const m = line.match(/^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]*?)\s*\|\s*(true|false)\s*\|$/);
    if (m) {
      flushNotice();
      const name = (m[1] as string).trim();
      if (name === 'Name' || /^---/.test(name)) { current = undefined; continue; }
      current = {
        name,
        version: (m[2] as string).trim(),
        license: (m[3] as string).trim(),
        source: (m[4] as string).trim(),
        bundled: m[5] === 'true',
      };
      out.push(current);
      byKey.set(`${current.name}@${current.version}`, current);
      continue;
    }
    const heading = line.match(/^##\s+(.+?)\s*$/);
    if (heading && byKey.size > 0) {
      flushNotice();
      const headingName = (heading[1] as string).trim();
      // The heading names the component; its table-bearing entry receives
      // the NOTICE body that follows (renderNotices emits one per entry).
      current = [...byKey.values()].filter((c) => c.name === headingName).pop();
      noticeLines = [];
      continue;
    }
    if (noticeLines) noticeLines.push(line);
  }
  flushNotice();
  return out;
}

/** Differences between the notices entries and the SBOM entries, as `name@version`. */
export function compare(notices: Component[], sbom: SbomComponent[]): string[] {
  const key = (c: { name: string; version: string }): string => `${c.name}@${c.version}`;
  const noticesSet = new Set(notices.map(key));
  const sbomSet = new Set(sbom.map(key));
  const problems: string[] = [];
  for (const k of [...sbomSet].sort()) {
    if (!noticesSet.has(k)) problems.push(`SBOM component ${k} is absent from THIRD-PARTY-NOTICES.md`);
  }
  for (const k of [...noticesSet].sort()) {
    if (!sbomSet.has(k)) problems.push(`notices component ${k} is absent from the SBOM`);
  }
  return problems;
}

export function checksums(files: Array<{ name: string; content: string | Buffer }>): string {
  const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name));
  const lines = sorted.map((f) => `${createHash('sha256').update(f.content).digest('hex')}  ${f.name}`);
  return lines.length > 0 ? `${lines.join('\n')}\n` : '';
}

/** ADR-028 allowlist: MIT, Apache-2.0, BSD, ISC, MPL-2.0 pass; anything else needs owner review. */
export const ALLOWED_LICENCES: ReadonlySet<string> = new Set([
  'MIT',
  'Apache-2.0',
  'BSD',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'ISC',
  'MPL-2.0',
]);

/**
 * A recorded owner-reviewed licence exception (living spec, "Owner-reviewed
 * licence exception"): `docs/licensing/EXCEPTIONS.json`. Only the local
 * owner records one; no agent does. An exception passes exactly the named
 * package, version and licence — a new version fails again until
 * re-reviewed.
 */
export interface LicenceException {
  package: string;
  version: string;
  licence: string;
  reason: string;
  date: string;
}

const UNDetectable = new Set(['', 'NOASSERTION', 'UNLICENSED']);

/** Parse and validate an exceptions document; throws naming the problem (fail-closed). */
export function parseExceptions(text: string): LicenceException[] {
  let doc: unknown;
  try {
    doc = JSON.parse(text) as unknown;
  } catch {
    throw new Error('docs/licensing/EXCEPTIONS.json is not valid JSON');
  }
  if (typeof doc !== 'object' || doc === null || !Array.isArray((doc as { exceptions?: unknown }).exceptions)) {
    throw new Error('docs/licensing/EXCEPTIONS.json must hold an "exceptions" array');
  }
  const exceptions: LicenceException[] = [];
  const entries = (doc as { exceptions: unknown[] }).exceptions;
  for (let i = 0; i < entries.length; i += 1) {
    const raw = entries[i] as Record<string, unknown>;
    const label = `exceptions[${i}]`;
    if (typeof raw !== 'object' || raw === null) throw new Error(`${label} in EXCEPTIONS.json is not an object`);
    const fields = ['package', 'version', 'licence', 'reason', 'date'] as const;
    for (const field of fields) {
      const value = raw[field];
      if (typeof value !== 'string' || value.trim() === '') {
        throw new Error(`${label} in EXCEPTIONS.json: "${field}" must be a non-empty string`);
      }
    }
    const date = raw.date as string;
    if (!/^\d{4}-\d{2}-\d{2}/.test(date) || Number.isNaN(Date.parse(date))) {
      throw new Error(`${label} in EXCEPTIONS.json: "date" must be an ISO date, got "${date}"`);
    }
    exceptions.push({
      package: raw.package as string,
      version: raw.version as string,
      licence: raw.licence as string,
      reason: raw.reason as string,
      date,
    });
  }
  return exceptions;
}

/** Read the owner exceptions under `root` (`docs/licensing/EXCEPTIONS.json`); absent means none recorded. */
export function loadExceptions(root: string): LicenceException[] {
  const path = join(root, 'docs', 'licensing', 'EXCEPTIONS.json');
  if (!existsSync(path)) return [];
  return parseExceptions(readFileSync(path, 'utf8'));
}

function exceptionMatches(exceptions: readonly LicenceException[], c: Component): boolean {
  return exceptions.some(
    (e) => e.package === c.name && e.version === c.version && e.licence === c.license,
  );
}

/**
 * The ADR-028 licence gate over a bundled tree: a component passes when every
 * atom of its licence expression is on the allowlist, or a recorded owner
 * exception names exactly that package, version and licence. Undetectable
 * licences (empty, `NOASSERTION`, `UNLICENSED`) and unknown ids fail. Returns
 * problem strings naming each refusing component; empty when green.
 */
export function checkLicences(components: Component[], exceptions: readonly LicenceException[] = []): string[] {
  const problems: string[] = [];
  for (const c of components) {
    const key = `${c.name}@${c.version}`;
    const license = (c.license ?? '').trim();
    if (UNDetectable.has(license)) {
      problems.push(`${key}: licence is undetectable ("${license || 'missing'}") — the ADR-028 licence check refuses it`);
      continue;
    }
    if (exceptionMatches(exceptions, c)) continue;
    const atoms = license.split(/\s+(?:OR|AND)\s+/).map((s) => s.trim()).filter(Boolean);
    if (atoms.length === 0) {
      problems.push(`${key}: licence is undetectable ("${license}") — the ADR-028 licence check refuses it`);
      continue;
    }
    const disallowed = atoms.filter((a) => !ALLOWED_LICENCES.has(a));
    if (disallowed.length === 0) continue;
    if (atoms.some((a) => !SIMPLE_SPDX.test(a))) {
      problems.push(`${key}: licence "${license}" is undetectable (not a recognised SPDX id) — the ADR-028 licence check refuses it`);
      continue;
    }
    problems.push(`${key}: licence "${license}" is not on the ADR-028 allowlist (MIT, Apache-2.0, BSD, ISC, MPL-2.0); record an owner exception in docs/licensing/EXCEPTIONS.json to pass`);
  }
  return problems;
}

/**
 * Gate check for a repository root: the committed notices file must match
 * the generated one, the SBOM must agree with it, and every bundled licence
 * must pass the ADR-028 allowlist (or a recorded owner exception). Returns
 * problem strings naming each unmatched or refused component; empty when
 * green. `exceptions` defaults to `docs/licensing/EXCEPTIONS.json` under
 * `root`; a malformed exceptions file fails closed.
 */
export function checkRelease(root: string, exceptions?: readonly LicenceException[]): string[] {
  let components: Component[];
  try {
    components = collect(root);
  } catch (err) {
    return [err instanceof Error ? err.message : String(err)];
  }
  let recorded: readonly LicenceException[];
  try {
    recorded = exceptions ?? loadExceptions(root);
  } catch (err) {
    return [err instanceof Error ? err.message : String(err)];
  }
  const problems: string[] = [...checkLicences(components, recorded)];
  const noticesPath = join(root, 'THIRD-PARTY-NOTICES.md');
  if (!existsSync(noticesPath)) {
    return [
      ...problems,
      `THIRD-PARTY-NOTICES.md is missing; run \`node scripts/release.ts build <out>\` or generate it with the release gate`,
    ];
  }
  const committed = readFileSync(noticesPath, 'utf8');
  const expected = renderNotices(components);
  if (committed !== expected) {
    const committedComponents = parseNotices(committed);
    const committedKeys = new Set(committedComponents.map((c) => `${c.name}@${c.version}`));
    const expectedKeys = new Set(components.map((c) => `${c.name}@${c.version}`));
    for (const k of [...expectedKeys].sort()) {
      if (!committedKeys.has(k)) problems.push(`component ${k} is missing from THIRD-PARTY-NOTICES.md (stale notices file)`);
    }
    for (const k of [...committedKeys].sort()) {
      if (!expectedKeys.has(k)) problems.push(`component ${k} is in THIRD-PARTY-NOTICES.md but is not bundled (stale notices file)`);
    }
    // A stale NOTICE section names its component (ADR-030; ADR-019).
    const committedByKey = new Map(committedComponents.map((c) => [`${c.name}@${c.version}`, c]));
    for (const c of components) {
      const key = `${c.name}@${c.version}`;
      const committedEntry = committedByKey.get(key);
      if (committedEntry && (c.notice ?? '') !== (committedEntry.notice ?? '')) {
        problems.push(`component ${key} NOTICE text is stale in THIRD-PARTY-NOTICES.md (regenerate it with the release gate)`);
      }
    }
    if (problems.length === 0) {
      problems.push('THIRD-PARTY-NOTICES.md is stale (regenerate it with the release gate)');
    }
  }
  const sbomText = renderSbom(components, rootComponentFor(root));
  problems.push(...compare(parseNotices(committed), parseSbom(sbomText)));
  return problems;
}

interface PackInfo {
  filename: string;
}

/**
 * The SBOM root component is the product package (`packages/devweft`),
 * not the private workspace root manifest: the design specifies
 * `metadata.component` as devweft and its version.
 */
function rootComponentFor(root: string): { name: string; version: string } {
  const pkgPath = join(root, 'packages', 'devweft', 'package.json');
  if (existsSync(pkgPath)) {
    const pkg = readJson<Manifest>(pkgPath);
    return { name: pkg.name ?? 'devweft', version: pkg.version ?? '0.0.0' };
  }
  const rootManifest = readJson<Manifest>(join(root, 'package.json'));
  return { name: rootManifest.name ?? 'devweft', version: rootManifest.version ?? '0.0.0' };
}

function packPackage(root: string, outDir: string): string {
  const pkgDir = join(root, 'packages', 'devweft');
  // The `files` whitelist names THIRD-PARTY-NOTICES.md inside the package;
  // the committed canonical copy lives at the repository root and is
  // copied in for the pack, then removed (never left as a second copy).
  const noticesPath = join(pkgDir, 'THIRD-PARTY-NOTICES.md');
  const rootNotices = join(root, 'THIRD-PARTY-NOTICES.md');
  const wrote = !existsSync(noticesPath);
  try {
    if (wrote) {
      if (!existsSync(rootNotices)) throw new Error('THIRD-PARTY-NOTICES.md is missing at the repository root');
      writeFileSync(noticesPath, readFileSync(rootNotices, 'utf8'));
    }
    const output = execFileSync('npm', ['pack', '--pack-destination', outDir, '--json'], {
      cwd: pkgDir,
      encoding: 'utf8',
    });
    const parsed = JSON.parse(output) as PackInfo[];
    const filename = parsed[0]?.filename;
    if (!filename) throw new Error('npm pack produced no tarball');
    return filename;
  } finally {
    if (wrote && existsSync(noticesPath)) rmSync(noticesPath);
  }
}

export function buildRelease(root: string, outDir: string): { files: string[]; sha256sums: string } {
  const problems = checkRelease(root);
  if (problems.length > 0) {
    throw new Error(`release gate failed:\n${problems.join('\n')}`);
  }
  mkdirSync(outDir, { recursive: true });
  const components = collect(root);
  const sbom = renderSbom(components, rootComponentFor(root));
  const sbomName = 'sbom.cdx.json';
  writeFileSync(join(outDir, sbomName), sbom);
  // `npm pack` runs in packages/devweft and reads its `files` whitelist;
  // the notices file is copied there for the pack and removed afterwards
  // (the `files` entry is the package's own notice — see 1.3).
  const tarball = packPackage(root, outDir);
  const artefactNames = [basename(tarball), sbomName].sort();
  const payload = artefactNames.map((name) => ({
    name,
    content: name === sbomName ? sbom : readFileSync(join(outDir, name)),
  }));
  const sha256sums = checksums(payload);
  writeFileSync(join(outDir, 'SHA256SUMS'), sha256sums);
  return { files: [...artefactNames, 'SHA256SUMS'].sort(), sha256sums };
}

function usage(): string {
  return [
    'Usage: node scripts/release.ts check [--root <dir>]',
    '       node scripts/release.ts build <out> [--root <dir>]',
    '',
    '  check   notices file is fresh and the SBOM matches it (exits 1 naming each mismatch)',
    '  build   npm pack packages/devweft, write the SBOM and SHA256SUMS into <out>',
    '',
  ].join('\n');
}

function main(argv: string[]): number {
  const command = argv[0] ?? '';
  let root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const rest: string[] = [];
  for (let i = 1; i < argv.length; i += 1) {
    const tok = argv[i] as string;
    if (tok === '--root') {
      const value = argv[i + 1];
      if (value === undefined) { process.stderr.write('--root requires a value\n'); return 2; }
      root = resolve(value);
      i += 1;
      continue;
    }
    if (tok.startsWith('--root=')) { root = resolve(tok.slice('--root='.length)); continue; }
    rest.push(tok);
  }
  if (command === 'check') {
    if (rest.length > 0) { process.stderr.write(usage()); return 2; }
    const problems = checkRelease(root);
    if (problems.length > 0) {
      for (const p of problems) process.stderr.write(`${p}\n`);
      return 1;
    }
    const components = collect(root);
    process.stdout.write(
      `release check: ok (${components.length} bundled component(s), THIRD-PARTY-NOTICES.md fresh, SBOM matches)\n`,
    );
    return 0;
  }
  if (command === 'build') {
    const out = rest[0];
    if (!out || rest.length > 1) {
      process.stderr.write(usage());
      return 2;
    }
    const outDir = resolve(out);
    const problems = checkRelease(root);
    if (problems.length > 0) {
      for (const p of problems) process.stderr.write(`${p}\n`);
      return 1;
    }
    const { files } = buildRelease(root, outDir);
    for (const f of files) process.stdout.write(`${f}\n`);
    process.stdout.write(readFileSync(join(outDir, 'SHA256SUMS'), 'utf8'));
    return 0;
  }
  process.stderr.write(usage());
  return command === '' ? 2 : 2;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
