# TUI gate (ADR-020)

Ink 8 TUI and a plain `logs -f`-shaped follower, driven in a pseudo-terminal against [`../ipc_gate.mjs`](../ipc_gate.mjs).

- Setup (scratch folder): `npm install react@19.3.1 ink@8.0.0 vite@8.4.1 @vitejs/plugin-react@6.3.1`, copy these files in.
- Bundle (ES module, single file): `FORMAT=es npx vite build -c vite.tui.config.mjs`; bounded variant: `ENTRY=tui-bounded.tsx OUT=tui-bounded.mjs FORMAT=es npx vite build -c vite.tui.config.mjs`.
- CommonJS attempt (expected to fail on Ink's top-level await): `npx vite build -c vite.tui-cjs.config.mjs`.
- Run: `N=10000 python3 -I harness.py node plain.mjs`, `N=10000 python3 -I harness.py node dist-es/tui-bounded.mjs` (Linux/macOS; uses `pty`).
- SEA (Node 26.14.0): `node --build-sea sea-config.json`, then `python3 -I harness.py ./dw-tui`.
