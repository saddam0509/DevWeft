import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// M5-01 (ADR-019): strict-CSP build — external hashed assets only, no
// inline script/style, no eval. Served same-origin by the controller.
export default defineConfig({
  plugins: [react()],
  base: '/',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 600,
  },
});
