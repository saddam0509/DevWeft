import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
const shim = fileURLToPath(new URL('./yoga-shim.mjs', import.meta.url));
// Same single-file bundle as CommonJS (Node 24 SEA entry format), with yoga-layout aliased to the shim.
export default defineConfig({
  plugins: [react()],
  define: { 'process.env.NODE_ENV': '"production"' },
  resolve: { alias: [{ find: /^yoga-layout$/, replacement: shim }] },
  ssr: { noExternal: true, target: 'node' },
  build: { ssr: 'tui-cjs-entry.mjs', outDir: 'dist-cjs', emptyOutDir: true, minify: true, rollupOptions: { output: { format: 'cjs', inlineDynamicImports: true, entryFileNames: 'tui.cjs' } } },
});
