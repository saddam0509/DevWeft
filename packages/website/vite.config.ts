import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// M13 website (ADR-019, ADR-029 amended): private marketing site.
// Static build only — output in dist/ is for free static hosting and
// is NEVER copied into the SEA (see scripts/release.ts fence).
export default defineConfig({
  plugins: [react()],
  base: '/',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
  },
});
