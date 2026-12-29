import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { swSource } from './src/sw-policy.ts';

// M5-01 (ADR-019): strict-CSP build — external hashed assets only, no
// inline script/style, no eval. Served same-origin by the controller.

// Release transparency (ADR-030, M6-03 correction): the licence gate counts
// a packages/web component as bundled only when the Vite build actually
// shipped it. This plugin records the bundled node_modules packages (name +
// version, from the package.json found above each bundled module) to
// dist/.vite/bundled-packages.json so scripts/release.ts can apply the rule
// deterministically. Installed but not shipped (e.g. markdown-it's argparse
// CLI dependency) is not bundled.
function bundledPackages(): import('vite').Plugin {
  // Keyed by name@version: two copies of one package (nested node_modules) are both bundled.
  const bundled = new Map<string, { name: string; version: string }>();
  const versionByDir = new Map<string, string>();
  function versionFor(dir: string): string | undefined {
    if (versionByDir.has(dir)) return versionByDir.get(dir);
    let found: string | undefined;
    let current = dir;
    for (;;) {
      const manifest = join(current, 'package.json');
      if (existsSync(manifest)) {
        try {
          const pkg = JSON.parse(readFileSync(manifest, 'utf8')) as { name?: string; version?: string };
          if (pkg.name && pkg.version) {
            found = pkg.version;
            bundled.set(`${pkg.name}@${pkg.version}`, { name: pkg.name, version: pkg.version });
            break;
          }
        } catch {
          // A malformed manifest above the module: keep walking up.
        }
      }
      const parent = dirname(current);
      if (parent === current) break;
      current = parent;
    }
    versionByDir.set(dir, found ?? '');
    return found;
  }
  return {
    name: 'devweft-bundled-packages',
    transform(_code: string, id: string) {
      const query = id.indexOf('?');
      const clean = query >= 0 ? id.slice(0, query) : id;
      const marker = '/node_modules/';
      const at = clean.lastIndexOf(marker);
      if (at < 0) return null;
      const rest = clean.slice(at + marker.length);
      const segments = rest.split('/');
      const name =
        segments[0]?.startsWith('@') && segments[1] ? `${segments[0]}/${segments[1]}` : segments[0];
      if (!name) return null;
      const packageDir = clean.slice(0, at + marker.length + name.length);
      const version = versionFor(packageDir);
      if (version) bundled.set(`${name}@${version}`, { name, version });
      return null;
    },
    generateBundle() {
      const packages = [...bundled.values()]
        .sort((a, b) => `${a.name}@${a.version}`.localeCompare(`${b.name}@${b.version}`));
      const outDir = resolve(process.cwd(), 'dist', '.vite');
      mkdirSync(outDir, { recursive: true });
      writeFileSync(join(outDir, 'bundled-packages.json'), `${JSON.stringify({ packages }, null, 2)}\n`);
    },
  };
}

// ADR-046: sw.js precaches exactly this build's assets; its cache name
// changes with them, so a new build replaces the old shell.
function serviceWorker(): import('vite').Plugin {
  return {
    name: 'devweft-service-worker',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const assets = Object.keys(bundle).filter((f) => f.startsWith('assets/') && !f.endsWith('.map')).sort();
        const hash = createHash('sha256').update(assets.join('\n'));
        const index = bundle['index.html'];
        if (index?.type === 'asset') hash.update(index.source);
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: swSource(hash.digest('hex').slice(0, 16), assets.map((f) => `/${f}`)),
        });
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), bundledPackages(), serviceWorker()],
  base: '/',
  server: process.env.DEVWEFT_CONTROLLER_URL
    ? {
        proxy: {
          '/v1': {
            target: process.env.DEVWEFT_CONTROLLER_URL,
            changeOrigin: false,
            ws: true,
          },
        },
      }
    : undefined,
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 600,
  },
});
