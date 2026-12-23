// SEA single-executable build (M6-06; ADR-016, ADR-020, ADR-023, ADR-028).
//
// Deterministic build of the `devweft` CLI as a Node SEA binary:
//   0. build the web UI with the existing approved Vite build
//      (`packages/web`), so the packaged binary serves the SPA from its
//      own embedded assets (sea-embed-web-ui-assets; ADR-019/020);
//   1. bundle `packages/devweft/src/main.ts` to one self-contained ES module
//      with the already-approved Vite (`ssr`/node target, dependencies
//      inlined; the optional Playwright adapter stays external because it is
//      loaded dynamically and ships its own browser binaries);
//   2. generate the SEA preparation blob with
//      `node --experimental-sea-config` (current Node SEA flag), carrying
//      every walked web-dist file in the sea-config `assets` dictionary;
//   3. inject the blob into a copy of the Node binary with the Node 26
//      built-in `node --build-sea` flag — `postject` is not an approved
//      dependency anywhere in this repository, and Node 25+'s flag performs
//      the injection itself (verified on Node v26.15.0; see design.md);
//   4. write SHA-256 checksums beside the artefact.
//
// The output is unsigned-only (code signing is owner-held, OA-9) and is
// never uploaded by this script. Where Node does not support SEA — macOS
// x64 is the standing case (ADR-016) — the build refuses and names the npm
// package as the fallback; the npm path stays first-class.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SEA_ENTRY_REL = 'packages/devweft/src/main.ts';
export const SEA_BUNDLE_NAME = 'devweft.mjs';
export const SEA_CONFIG_NAME = 'sea-config.json';
export const SEA_SHA256SUMS_NAME = 'SHA256SUMS';
export const SEA_OUT_DIR_REL = 'dist';
export const SEA_MIN_NODE_MAJOR = 26;
/** Web UI build output embedded into the SEA (sea-embed-web-ui-assets). */
export const SEA_WEB_DIST_REL = 'packages/web/dist';
/** Shipped notices file at the build root, embedded alongside the web assets
 * (app-e2e-sea-licences-notices-embed; ADR-019/020/023). */
export const SEA_NOTICES_REL = 'THIRD-PARTY-NOTICES.md';
/** Stable SEA asset key for the embedded notices file. */
export const SEA_NOTICES_ASSET_KEY = 'THIRD-PARTY-NOTICES.md';
/** Bundled learning packs, embedded under `packs/<packId>/…` (learn-mission-picker). */
export const SEA_PACKS_REL = 'packages/devweft/packs';
/** Stable SEA asset key for the embedded build-time commit stamp. */
export const SEA_COMMIT_ASSET_KEY = 'devweft.commit.json';

export interface SeaPlatformInfo {
  platform: string;
  arch: string;
}

export interface SeaConfig {
  main: string;
  output: string;
  mainFormat: 'module';
  disableExperimentalSEAWarning: true;
  /** Dist-relative POSIX key → absolute path, sorted; present only when embedding. */
  assets?: Record<string, string>;
}

/** ADR-023 platform support: SEA on Linux, Windows and macOS arm64 only. */
export function isSeaSupported(info: SeaPlatformInfo): boolean {
  if (info.platform === 'linux' || info.platform === 'win32') return true;
  return info.platform === 'darwin' && info.arch === 'arm64';
}

/** Short platform label used in artefact names and messages. */
export function seaPlatformName(info: SeaPlatformInfo): string {
  const os = info.platform === 'darwin' ? 'macos' : info.platform === 'win32' ? 'windows' : info.platform;
  return `${os}-${info.arch}`;
}

/** Why SEA is unavailable here, naming the npm fallback that stays usable. */
export function seaUnsupportedReason(info: SeaPlatformInfo): string {
  if (info.platform === 'darwin' && info.arch === 'x64') {
    return 'SEA is not supported on macOS x64 (ADR-016); install the npm package instead';
  }
  return `SEA is not supported on ${info.platform}/${info.arch} (ADR-023); install the npm package instead`;
}

/**
 * SEA config (ADR-020): an ES module entry, because Node SEA with
 * `"mainFormat": "module"` is required for Ink 8, which uses top-level
 * `await` and cannot be bundled as CommonJS.
 */
export function buildSeaConfig(main: string, output: string, assets?: Record<string, string>): SeaConfig {
  const config: SeaConfig = { main, output, mainFormat: 'module', disableExperimentalSEAWarning: true };
  if (assets !== undefined && Object.keys(assets).length > 0) {
    const sorted: Record<string, string> = {};
    for (const key of Object.keys(assets).sort()) sorted[key] = assets[key] as string;
    config.assets = sorted;
  }
  return config;
}

/**
 * Enumerate the built web UI output as a sea-config asset map:
 * dist-relative POSIX keys (`index.html`, `assets/index-<hash>.js`, …)
 * mapped to absolute paths, in sorted key order. Dot-directories at any
 * level (e.g. `dist/.vite/` build metadata) are excluded — the embedded
 * set is exactly the browser-servable files. A missing or empty dist
 * yields `{}` (the caller then refuses to build, naming the failure).
 */
export function collectWebDistAssets(distDir: string): Record<string, string> {
  const root = resolve(distDir);
  const out: Record<string, string> = {};
  if (!existsSync(root)) return out;
  const walk = (dir: string, prefix: string): void => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const key = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(path, key);
      } else if (entry.isFile()) {
        out[key] = path;
      }
    }
  };
  walk(root, '');
  const sorted: Record<string, string> = {};
  for (const key of Object.keys(out).sort()) sorted[key] = out[key] as string;
  return sorted;
}

/**
 * The notices asset for the sea-config map: the shipped repo-root
 * `THIRD-PARTY-NOTICES.md` under its stable key, or `{}` when the file is
 * absent (the caller then refuses to build, naming the missing input —
 * the artefact-alone licence views can never silently degrade).
 */
export function noticesAssetFor(root: string): Record<string, string> {
  const noticesPath = join(root, SEA_NOTICES_REL);
  if (!existsSync(noticesPath)) return {};
  return { [SEA_NOTICES_ASSET_KEY]: noticesPath };
}

/** The bundled learning packs as SEA assets keyed `packs/<packId>/…`. */
export function packAssetsFor(root: string): Record<string, string> {
  return Object.fromEntries(
    Object.entries(collectWebDistAssets(join(root, SEA_PACKS_REL))).map(([key, path]) => [`packs/${key}`, path]),
  );
}

/** Short HEAD commit of the checkout at `root` (worktrees and packed refs
 * included), or null when git cannot answer. */
export function readShortCommit(root: string): string | null {
  try {
    return execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

/** One `<sha256>  <name>` line, the format the release gate writes (ADR-028). */
export function checksumLine(name: string, content: Buffer): string {
  return `${createHash('sha256').update(content).digest('hex')}  ${name}\n`;
}

/** Major version of a `node --version` line, or NaN when unparseable. */
export function majorVersion(versionOutput: string): number {
  return Number.parseInt(versionOutput.trim().replace(/^v/, '').split('.')[0] ?? '', 10);
}

function runBin(bin: string, args: string[], cwd: string): { status: number; output: string } {
  const res = spawnSync(bin, args, { cwd, encoding: 'utf8' });
  const output = `${res.stdout ?? ''}${res.stderr ?? ''}`;
  if (res.error) return { status: 2, output: `${output}failed to run ${basename(bin)}: ${res.error.message}\n` };
  return { status: res.status ?? 2, output };
}

/** Vite config for the single-file ES module bundle, written into `dir`. */
export function seaViteConfig(entryAbs: string, viteAbs: string): string {
  return `import { defineConfig } from ${JSON.stringify(viteAbs)};
export default defineConfig({
  define: { 'process.env.NODE_ENV': '"production"' },
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: ${JSON.stringify(entryAbs)},
    outDir: 'dist',
    emptyOutDir: true,
    minify: false,
    rollupOptions: {
      external: [/^playwright(?:-core)?(?:\\/.*)?$/],
      output: { format: 'es', inlineDynamicImports: true, entryFileNames: 'devweft.mjs' },
    },
  },
});
`;
}

export interface SeaBuildResult {
  status: number;
  output: string;
  binary?: string;
  checksums?: string;
}

/**
 * Build the SEA under `root` into `outDir` using the Node binary at
 * `nodeBin` (must be Node 26+ for `--build-sea`). Refuses, without writing
 * an artefact, on unsupported platforms and when the prerequisites (Vite,
 * Node 26) are missing — installing them is a separate, approved step.
 */
export function buildSea(
  root: string,
  outDir: string,
  nodeBin: string,
  viteBin: string,
  info: SeaPlatformInfo,
  webBuild?: { webDir: string; webViteBin: string } | undefined,
): SeaBuildResult {
  if (!isSeaSupported(info)) {
    return { status: 2, output: `sea: ${seaUnsupportedReason(info)}\n` };
  }
  const probe = runBin(nodeBin, ['--version'], root);
  const version = probe.output.trim();
  if (probe.status !== 0 || !(majorVersion(version) >= SEA_MIN_NODE_MAJOR)) {
    return {
      status: 2,
      output: `sea: --build-sea needs Node ${SEA_MIN_NODE_MAJOR}+ (found ${version || 'none'}); install Node 26 LTS and re-run (the npm package needs only Node 24)\n`,
    };
  }
  if (!existsSync(viteBin)) {
    return { status: 2, output: 'sea: vite is not installed; run `npm ci` first (no new dependency is added by this script)\n' };
  }
  const web = webBuild ?? { webDir: join(root, 'packages', 'web'), webViteBin: viteBin };
  if (!existsSync(web.webViteBin)) {
    return {
      status: 2,
      output: `sea: web UI build tooling (vite) is not installed at ${web.webViteBin}; run \`npm ci\` first — the SEA build embeds the built web UI and writes no artefact without it\n`,
    };
  }
  const entryAbs = join(root, SEA_ENTRY_REL);
  if (!existsSync(entryAbs)) {
    return { status: 2, output: `sea: CLI entry not found at ${SEA_ENTRY_REL}\n` };
  }
  // app-e2e-sea-licences-notices-embed: the shipped notices file joins the
  // embedded set. Checked fail-fast here — before the web build spawns —
  // so a missing file refuses the build naming the input, with no artefact.
  const noticesAsset = noticesAssetFor(root);
  if (Object.keys(noticesAsset).length === 0) {
    return { status: 2, output: `sea: ${SEA_NOTICES_REL} not found at the build root; no artefact written\n` };
  }
  const packAssets = packAssetsFor(root);
  if (Object.keys(packAssets).length === 0) {
    return { status: 2, output: `sea: no bundled learning packs under ${SEA_PACKS_REL}; no artefact written\n` };
  }
  // Step 0 (sea-embed-web-ui-assets): the transparent web build. Runs
  // before any artefact is written; a failure exits non-zero here and
  // names the web-build output — never a partial or asset-less binary.
  const webBuilt = runBin(process.execPath, [web.webViteBin, 'build'], web.webDir);
  if (webBuilt.status !== 0) {
    return { status: webBuilt.status, output: `sea: web UI build failed; no artefact written\n${webBuilt.output}` };
  }
  const webDist = join(web.webDir, 'dist');
  if (!existsSync(join(webDist, 'index.html'))) {
    return { status: 2, output: `sea: web UI build did not produce ${SEA_WEB_DIST_REL}/index.html; no artefact written\n` };
  }
  const webAssets = collectWebDistAssets(webDist);
  if (Object.keys(webAssets).length === 0) {
    return { status: 2, output: `sea: ${SEA_WEB_DIST_REL} contains no files to embed; no artefact written\n` };
  }
  const assets: Record<string, string> = { ...webAssets, ...noticesAsset, ...packAssets };
  mkdirSync(outDir, { recursive: true });
  // The stamp lives in the build output, so the checkout stays clean.
  const commit = readShortCommit(root);
  if (commit !== null) {
    const stampPath = join(outDir, SEA_COMMIT_ASSET_KEY);
    writeFileSync(stampPath, JSON.stringify({ commit }));
    assets[SEA_COMMIT_ASSET_KEY] = stampPath;
  }
  const bundlePath = join(outDir, SEA_BUNDLE_NAME);
  const configPath = join(outDir, SEA_CONFIG_NAME);
  const binPath = join(outDir, info.platform === 'win32' ? 'devweft.exe' : 'devweft');
  const work = join(outDir, '.sea-work');
  mkdirSync(work, { recursive: true });
  try {
    writeFileSync(join(work, 'vite.config.mjs'), seaViteConfig(entryAbs, join(root, 'node_modules', 'vite', 'dist', 'node', 'index.js')));
    const bundled = runBin(process.execPath, [viteBin, 'build', '-c', join(work, 'vite.config.mjs')], work);
    if (bundled.status !== 0) return { status: bundled.status, output: `sea: bundling failed\n${bundled.output}` };
    const staged = join(work, 'dist', SEA_BUNDLE_NAME);
    if (!existsSync(staged)) return { status: 2, output: `sea: bundle not produced (expected ${SEA_BUNDLE_NAME})\n` };
    writeFileSync(bundlePath, readFileSync(staged));
    writeFileSync(configPath, `${JSON.stringify(buildSeaConfig(bundlePath, binPath, assets), null, 2)}\n`);
    const blobbed = runBin(nodeBin, ['--experimental-sea-config', configPath], root);
    if (blobbed.status !== 0) return { status: blobbed.status, output: `sea: SEA blob generation failed\n${blobbed.output}` };
    const injected = runBin(nodeBin, ['--build-sea', configPath], root);
    if (injected.status !== 0) return { status: injected.status, output: `sea: --build-sea injection failed\n${injected.output}` };
    if (!existsSync(binPath)) return { status: 2, output: `sea: artefact not produced (expected ${basename(binPath)})\n` };
    const content = readFileSync(binPath);
    const checksums = checksumLine(basename(binPath), content);
    writeFileSync(join(outDir, SEA_SHA256SUMS_NAME), checksums);
    return {
      status: 0,
      output: `sea: built ${basename(binPath)} (${content.length} bytes, unsigned) with Node ${version}\nsea: checksums in ${SEA_SHA256SUMS_NAME}\n`,
      binary: binPath,
      checksums,
    };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

function parseArgs(argv: string[]): { outDir: string; nodeBin: string } | number {
  let outDir = '';
  let nodeBin = process.execPath;
  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i] as string;
    if (tok === '--out') {
      const value = argv[i + 1];
      if (value === undefined) {
        process.stderr.write('--out requires a value\n');
        return 2;
      }
      outDir = value;
      i += 1;
      continue;
    }
    if (tok.startsWith('--out=')) {
      outDir = tok.slice('--out='.length);
      continue;
    }
    if (tok === '--node') {
      const value = argv[i + 1];
      if (value === undefined) {
        process.stderr.write('--node requires a value\n');
        return 2;
      }
      nodeBin = value;
      i += 1;
      continue;
    }
    if (tok.startsWith('--node=')) {
      nodeBin = tok.slice('--node='.length);
      continue;
    }
    process.stderr.write('Usage: node scripts/sea.ts [--out <dir>] [--node <node-binary>]\n');
    return 2;
  }
  return { outDir, nodeBin };
}

function main(argv: string[]): number {
  const root = resolve(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
  const parsed = parseArgs(argv);
  if (typeof parsed === 'number') return parsed;
  const outDir = parsed.outDir === '' ? join(root, SEA_OUT_DIR_REL) : resolve(parsed.outDir);
  const viteBin = join(root, 'node_modules', 'vite', 'bin', 'vite.js');
  const result = buildSea(root, outDir, parsed.nodeBin, viteBin, { platform: process.platform, arch: process.arch });
  process.stdout.write(result.output);
  return result.status;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
