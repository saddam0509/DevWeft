import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Single-file Node bundle: every dependency inlined. FORMAT=es|cjs.
export default defineConfig({
  plugins: [react()],
  define: { 'process.env.NODE_ENV': '"production"' },
  ssr: { noExternal: true, target: 'node' },
  build: { ssr: process.env.ENTRY ?? 'tui.tsx', outDir: `dist-${process.env.FORMAT}`, emptyOutDir: false, minify: true, rollupOptions: { output: { format: process.env.FORMAT, inlineDynamicImports: true, entryFileNames: process.env.FORMAT === 'cjs' ? 'tui.cjs' : (process.env.OUT ?? 'tui.mjs') } } },
});
