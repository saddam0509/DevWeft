import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
// Path to an Ordewell checkout's packages directory (Apache-2.0), e.g. ordewell/packages.
const ORDEWELL = process.env.ORDEWELL_PACKAGES;
if (!ORDEWELL) throw new Error('Set ORDEWELL_PACKAGES to <ordewell checkout>/packages');
// Ordewell sources are used unmodified; React is forced to this app's 19.x copy.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: '@ordewell/core/plan-utils', replacement: ORDEWELL + '/core/src/plan-utils.ts' },
      { find: '@core-src', replacement: ORDEWELL + '/core/src' },
      { find: '@ordewell-ui', replacement: ORDEWELL + '/ui/src' },
      { find: /^react-dom(\/.*)?$/, replacement: here('./node_modules/react-dom') + '$1' },
      { find: /^react(\/.*)?$/, replacement: here('./node_modules/react') + '$1' },
    ],
  },
  build: { outDir: 'dist', emptyOutDir: true, reportCompressedSize: true },
});
