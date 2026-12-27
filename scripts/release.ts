// Release 0.1 gate (ADR-028): notices file, CycloneDX SBOM and checksums,
// generated from the bundled component tree with no timestamp and no random
// serial number, so the same tree yields identical bytes. Node standard
// library only; `npm pack` runs with an argument array, never a shell
// string; nothing here tags, publishes or touches the network.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSbom, renderSbom } from './sbom.ts';
import type { SbomComponent } from './sbom.ts';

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
  name?: string;
  version?: string;
  license?: string;
  resolved?: string;
  dev?: boolean;
  link?: boolean;
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

interface Lockfile {
  lockfileVersion?: number;
  packages?: Record<string, LockPackage>;
}

/**
 * Reader for a component's own NOTICE text, given its lockfile path
 * (`node_modules/<name>`); injected so tests need no real packages. The
 * default reader detects NOTICE files in the installed package directory
 * (ADR-030; ADR-019): npm lockfiles never name one, so detection is by
 * directory contents, confined to the workspace root.
 */
export type NoticeReader = (componentPath: string) => string | undefined;

/** NOTICE file basenames (case-insensitive) a package may carry at its root. */
const NOTICE_BASENAMES = new Set(['notice', 'notice.md', 'notice.txt']);

/**
 * Default NOTICE reader: lists `<root>/<componentPath>` for a NOTICE,
 * NOTICE.md or NOTICE.txt file (case-insensitive) and returns its text
 * verbatim. Containment is by realpath: both the package directory and the
 * NOTICE file must resolve inside the workspace root, so a lockfile path or
 * symlink escaping the tree is refused.
 */
/** True when `target` is `base` or below it, using the platform path rules. */
function isWithin(base: string, target: string): boolean {
  const rel = relative(base, target);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
}

function defaultNoticeReader(root: string): NoticeReader {
  const rootReal = realpathSync(root);
  return (componentPath) => {
    const dir = resolve(root, componentPath);
    if (!isWithin(root, dir)) return undefined;
    let realDir: string;
    try {
      realDir = realpathSync(dir);
    } catch {
      return undefined;
    }
    if (!isWithin(rootReal, realDir)) return undefined;
    const entries = readdirSync(realDir);
    // Deterministic choice when several variants exist: plain NOTICE first.
    const found = entries
      .filter((e) => NOTICE_BASENAMES.has(e.toLowerCase()))
      .sort((a, b) => a.localeCompare(b))
      .at(0);
    if (!found) return undefined;
    const target = resolve(realDir, found);
    let realTarget: string;
    try {
      realTarget = realpathSync(target);
    } catch {
      return undefined;
    }
    if (!isWithin(rootReal, realTarget)) return undefined;
    if (!statSync(realTarget).isFile()) return undefined;
    return readFileSync(realTarget, 'utf8');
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

/** Workspace whose components ship via the Vite build (ADR-019): bundled only as listed by the build. */
export const WEB_WORKSPACE_REL_PATH = 'packages/web';

/**
 * Marketing site (`site/`, Astro; replaced packages/website). Its `dist/` output
 * is for free static hosting only and is NEVER selected as SEA/release
 * assets — only `packages/web` ships in the binary.
 */
export const WEBSITE_WORKSPACE_REL_PATH = 'site';

/** The Vite bundled-packages manifest, written by `packages/web/vite.config.ts` at build. */
export const WEB_BUNDLED_PACKAGES_REL_PATH = 'packages/web/dist/.vite/bundled-packages.json';

export interface BundledPackageEntry {
  name: string;
  version: string;
}

/** Parse and validate a Vite bundled-packages manifest; throws naming the problem (fail-closed). */
export function parseBundledPackagesManifest(text: string): BundledPackageEntry[] {
  let doc: unknown;
  try {
    doc = JSON.parse(text) as unknown;
  } catch {
    throw new Error(`${WEB_BUNDLED_PACKAGES_REL_PATH} is not valid JSON`);
  }
  if (typeof doc !== 'object' || doc === null || !Array.isArray((doc as { packages?: unknown }).packages)) {
    throw new Error(`${WEB_BUNDLED_PACKAGES_REL_PATH} must hold a "packages" array`);
  }
  const entries: BundledPackageEntry[] = [];
  const raw = (doc as { packages: unknown[] }).packages;
  for (let i = 0; i < raw.length; i += 1) {
    const entry = raw[i] as Record<string, unknown>;
    const label = `packages[${i}]`;
    if (typeof entry !== 'object' || entry === null) {
      throw new Error(`${label} in ${WEB_BUNDLED_PACKAGES_REL_PATH} is not an object`);
    }
    const fields = ['name', 'version'] as const;
    for (const field of fields) {
      const value = entry[field];
      if (typeof value !== 'string' || value.trim() === '') {
        throw new Error(`${label} in ${WEB_BUNDLED_PACKAGES_REL_PATH}: "${field}" must be a non-empty string`);
      }
    }
    entries.push({ name: entry.name as string, version: entry.version as string });
  }
  return entries;
}

interface LabeledPackage {
  path: string;
  pkg: LockPackage;
  pkgName: string;
}

/**
 * Every non-dev, non-link lockfile package under `node_modules/`, labeled
 * with its bare package name (nested paths name the inner package). Dev-only
 * and workspace-link entries are not third-party components.
 */
function labeledLockPackages(lock: Lockfile): Array<LabeledPackage & { nameAt: string }> {
  const out: Array<LabeledPackage & { nameAt: string }> = [];
  for (const [path, pkg] of Object.entries(lock.packages ?? {})) {
    // `link` entries are workspace symlinks to first-party packages, never bundled third-party code.
    if (!path.startsWith('node_modules/') || pkg.dev === true || pkg.link === true) continue;
    const name = path.slice('node_modules/'.length);
    // Nested node_modules paths (a/node_modules/b) name the inner package.
    const inner = name.lastIndexOf('node_modules/');
    const pkgName = inner >= 0 ? name.slice(inner + 'node_modules/'.length) : name;
    out.push({ path, pkg, pkgName, nameAt: `${pkgName}@${pkg.version ?? ''}` });
  }
  out.sort((a, b) => a.nameAt.localeCompare(b.nameAt));
  return out;
}

/**
 * Read the `packages/web` Vite bundled-packages manifest under `root`. A
 * missing manifest fails clearly: the web build has not run, so which web
 * components ship is undetectable.
 */
function loadBundledPackagesManifest(root: string): BundledPackageEntry[] {
  const path = join(root, WEB_BUNDLED_PACKAGES_REL_PATH);
  if (!existsSync(path)) {
    throw new Error(
      `${WEB_BUNDLED_PACKAGES_REL_PATH} is missing — run \`npm run web:build\` first so the web components that ship are detectable`,
    );
  }
  return parseBundledPackagesManifest(readFileSync(path, 'utf8'));
}

/**
 * Fail when any non-dev lockfile package is absent from `node_modules`:
 * collecting without the installed tree would silently produce different
 * notices (no NOTICE text), so the gate refuses instead. `root` is the
 * workspace root; `componentPath` is the lockfile path.
 */
function assertInstalled(root: string, labeled: Array<LabeledPackage & { nameAt: string }>): void {
  const missing: string[] = [];
  for (const { path, nameAt } of labeled) {
    if (!existsSync(join(root, path))) missing.push(nameAt);
  }
  if (missing.length > 0) {
    missing.sort();
    throw new Error(
      `install dependencies first: npm ci (${missing.length} non-dev lockfile package(s) missing from node_modules: ${missing.join(', ')})`,
    );
  }
}

/**
 * The `packages/web` workspace membership test over a lockfile: the
 * workspace's direct `dependencies` plus their in-lockfile transitive
 * closure (dependencies/optionalDependencies/peerDependencies edges, both
 * top-level and nested installs). Packages of `packages/devweft` (e.g.
 * playwright) are outside this set and keep the lockfile rule.
 */
export function webWorkspacePackageNames(lock: Lockfile): Set<string> {
  const packages = lock.packages ?? {};
  const web = packages[WEB_WORKSPACE_REL_PATH];
  if (!web) return new Set();
  const depsOf = (pkg: LockPackage): string[] => [
    ...Object.keys(pkg.dependencies ?? {}),
    ...Object.keys(pkg.optionalDependencies ?? {}),
    ...Object.keys(pkg.peerDependencies ?? {}),
  ];
  const installed = new Map<string, LockPackage>();
  for (const [path, pkg] of Object.entries(packages)) {
    if (!path.startsWith('node_modules/')) continue;
    const name = path.slice('node_modules/'.length);
    const inner = name.lastIndexOf('node_modules/');
    const pkgName = inner >= 0 ? name.slice(inner + 'node_modules/'.length) : name;
    installed.set(pkgName, pkg);
  }
  const seen = new Set<string>();
  const queue: string[] = Object.keys(web.dependencies ?? {});
  while (queue.length > 0) {
    const name = queue.shift() as string;
    if (seen.has(name)) continue;
    seen.add(name);
    const pkg = installed.get(name);
    if (!pkg) continue;
    for (const dep of depsOf(pkg)) {
      if (!seen.has(dep)) queue.push(dep);
    }
  }
  return seen;
}

/**
 * Bundled components from a lockfile: `node_modules/*` entries that are not
 * dev-only. The injected reader supplies each component's NOTICE text
 * verbatim from its installed directory when it carries one (ADR-030;
 * ADR-019); components without one carry no notice. When `webBundled` is
 * given it is the Vite build's bundled-packages list: `packages/web`
 * workspace components (see `webWorkspacePackageNames`) count as bundled
 * only when listed there — installed but not shipped is not bundled.
 */
export function collectFromLockfile(
  lock: Lockfile,
  readNotice?: NoticeReader,
  webBundled?: readonly BundledPackageEntry[],
): Component[] {
  const labeled = labeledLockPackages(lock);
  const webNames = webBundled !== undefined ? webWorkspacePackageNames(lock) : new Set<string>();
  const webKeys = new Set((webBundled ?? []).map((e) => `${e.name}@${e.version}`));
  const out: Component[] = [];
  for (const { path, pkg, pkgName } of labeled) {
    if (webBundled !== undefined && webNames.has(pkgName)) {
      if (!webKeys.has(`${pkgName}@${pkg.version ?? ''}`)) continue;
    }
    const component: Component = {
      name: pkgName,
      version: pkg.version ?? '',
      license: pkg.license ?? 'NOASSERTION',
      source: pkg.resolved ?? '',
      bundled: true,
    };
    if (readNotice) {
      const notice = readNotice(path);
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
 * components are its non-dev `node_modules/*` entries, filtered by the
 * `packages/web` Vite bundled-packages manifest when that workspace is in
 * the lockfile. Every non-dev lockfile package must be installed first
 * (`npm ci`): a partial install refuses rather than producing different
 * notices. Without a lockfile, a workspace declaring external dependencies
 * fails the gate (an undetectable tree); a workspace with none bundles
 * nothing.
 */
/** Third-party text copied into the source tree (not an npm package). */
function vendoredComponents(root: string): Component[] {
  return [...ponytailComponent(root), ...arenaSnapshotComponent(root)];
}

/** Bundled LMArena leaderboard snapshot (free-model-router 9.1, OA-51): listed once it holds data; version = snapshot date, so a new snapshot is re-reviewed. */
function arenaSnapshotComponent(root: string): Component[] {
  const path = join(root, 'packages', 'devweft', 'src', 'router', 'signals.snapshot.json');
  if (!existsSync(path)) return [];
  const snap = readJson<{ date?: string; models?: Record<string, unknown> }>(path);
  if (typeof snap.date !== 'string' || Object.keys(snap.models ?? {}).length === 0) return [];
  return [{
    name: 'lmarena-leaderboard-dataset',
    version: snap.date,
    license: 'CC-BY-4.0',
    source: 'https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset',
    bundled: true,
    notice: `LMArena text leaderboard, overall category, published ${snap.date}. © LMArena, licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changed: ratings rescaled to 0..1 and model names normalised, in packages/devweft/src/router/signals.snapshot.json.`,
  }];
}

function ponytailComponent(root: string): Component[] {
  if (!existsSync(join(root, 'packages', 'devweft', 'src', 'execution', 'ponytail.ts'))) return [];
  return [{
    name: 'ponytail',
    version: '5.3.3',
    license: 'MIT',
    source: 'https://github.com/dietrichgebert/ponytail',
    bundled: true,
    notice: 'MIT License. Copyright (c) 2026 DietrichGebert. Rule text condensed into packages/devweft/src/execution/ponytail.ts.',
  }];
}

export function collect(root: string): Component[] {
  const lockPath = join(root, 'package-lock.json');
  if (existsSync(lockPath)) {
    const lock = readJson<Lockfile>(lockPath);
    const labeled = labeledLockPackages(lock);
    assertInstalled(root, labeled);
    const webBundled = lock.packages?.[WEB_WORKSPACE_REL_PATH]
      ? loadBundledPackagesManifest(root)
      : undefined;
    return [...collectFromLockfile(lock, defaultNoticeReader(root), webBundled), ...vendoredComponents(root)];
  }
  const manifests = [join(root, 'package.json')];
  const packagesDir = join(root, 'packages');
  if (existsSync(packagesDir)) {
    for (const name of readdirSync(packagesDir)) {
      const manifest = join(packagesDir, name, 'package.json');
      if (existsSync(manifest)) manifests.push(manifest);
    }
  }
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
      if (name === 'Name' || name.startsWith('---')) { current = undefined; continue; }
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
  const license = (c.license ?? '').trim();
  return exceptions.some(
    (e) => e.package === c.name && e.version === c.version && e.licence === license,
  );
}

type SpdxVerdict = 'allowed' | 'disallowed' | 'undetectable';

/**
 * Evaluate an SPDX licence expression against the ADR-028 allowlist
 * (owner decision 2026-12-10): `OR` passes when any option is allowed,
 * `AND` only when every part is, brackets group. Unknown ids, `WITH` and
 * malformed expressions are undetectable (fail closed).
 */
export function evaluateSpdx(expression: string): SpdxVerdict {
  const tokens = expression.match(/\(|\)|[^\s()]+/g) ?? [];
  let i = 0;
  const atom = (): SpdxVerdict => {
    const t = tokens[i++];
    if (t === '(') {
      const v = or();
      if (tokens[i++] !== ')') return 'undetectable';
      return v;
    }
    if (t === undefined || t === ')' || t === 'OR' || t === 'AND' || t === 'WITH') return 'undetectable';
    if (ALLOWED_LICENCES.has(t)) return 'allowed';
    return SIMPLE_SPDX.test(t) ? 'disallowed' : 'undetectable';
  };
  const and = (): SpdxVerdict => {
    const parts = [atom()];
    while (tokens[i] === 'AND') { i++; parts.push(atom()); }
    if (parts.includes('undetectable')) return 'undetectable';
    return parts.every((p) => p === 'allowed') ? 'allowed' : 'disallowed';
  };
  const or = (): SpdxVerdict => {
    const parts = [and()];
    while (tokens[i] === 'OR') { i++; parts.push(and()); }
    if (parts.includes('allowed')) return 'allowed';
    return parts.includes('undetectable') ? 'undetectable' : 'disallowed';
  };
  if (tokens.length === 0) return 'undetectable';
  const v = or();
  return i === tokens.length ? v : 'undetectable';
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
    // A recorded owner exception passes before the undetectable check: the
    // khroma exception (OA-19) records licence `NOASSERTION` because the
    // package ships an MIT licence file but no `license` field — refusing
    // it despite the exception would make the exception unpassable.
    if (exceptionMatches(exceptions, c)) continue;
    if (UNDetectable.has(license)) {
      problems.push(`${key}: licence is undetectable ("${license || 'missing'}") — the ADR-028 licence check refuses it`);
      continue;
    }
    const verdict = evaluateSpdx(license);
    if (verdict === 'allowed') continue;
    if (verdict === 'undetectable') {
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
