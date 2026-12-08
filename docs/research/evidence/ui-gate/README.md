# UI gate (ADR-019)

Ordewell's `TaskLogApp` (unmodified, Apache-2.0) on React 19 behind a DevWeft SSE bridge, served by [`../ipc_gate.mjs`](../ipc_gate.mjs).

Run: in a scratch folder, `npm install react@19.3.1 react-dom@19.3.1 vite@8.4.1 @vitejs/plugin-react@6.3.1`, copy these files in (`main.tsx` under `src/`), clone Ordewell (with its `node_modules`, for `markdown-it` and `uuid`), then `ORDEWELL_PACKAGES=<ordewell>/packages npx vite build`. Serve `dist/` with `STATIC_DIR=dist node ipc_gate.mjs serve <db> <port> <token> <one-time-token>`, post events with the bearer token and open `http://127.0.0.1:<port>/ui?t=<one-time-token>`.
