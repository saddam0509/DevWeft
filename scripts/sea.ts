// SEA single-executable build (M6-06; ADR-016, ADR-020, ADR-023, ADR-028).
//
// Deterministic build of the `devweft` CLI as a Node SEA binary:
//   1. bundle `packages/devweft/src/main.ts` to one self-contained ES module
//      with the already-approved Vite (`ssr`/node target, dependencies
//      inlined; the optional Playwright adapter stays external because it is
//      loaded dynamically and ships its own browser binaries);
//   2. generate the SEA preparation blob with
//      `node --experimental-sea-config` (current Node SEA flag);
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
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SEA_ENTRY_REL = 'packages/devweft/src/main.ts';
export const SEA_BUNDLE_NAME = 'devweft.mjs';
export const SEA_CONFIG_NAME = 'sea-config.json';
export const SEA_SHA256SUMS_NAME = 'SHA256SUMS';
export const SEA_OUT_DIR_REL = 'dist';
export const SEA_MIN_NODE_MAJOR = 26;

export interface SeaPlatformInfo {
  platform: string;
  arch: string;
}

export interface SeaConfig {
  main: string;
  output: string;
  mainFormat: 'module';
  disableExperimentalSEAWarning: true;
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
export function buildSeaConfig(main: string, output: string): SeaConfig {
  return { main, output, mainFormat: 'module', disableExperimentalSEAWarning: true };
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
export function buildSea(root: string, outDir: string, nodeBin: string, viteBin: string, info: SeaPlatformInfo): SeaBuildResult {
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
  const entryAbs = join(root, SEA_ENTRY_REL);
  if (!existsSync(entryAbs)) {
    return { status: 2, output: `sea: CLI entry not found at ${SEA_ENTRY_REL}\n` };
  }
  mkdirSync(outDir, { recursive: true });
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
    writeFileSync(configPath, `${JSON.stringify(buildSeaConfig(bundlePath, binPath), null, 2)}\n`);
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
