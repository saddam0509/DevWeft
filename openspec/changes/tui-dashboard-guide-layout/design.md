# Design

The dashboard seam is built from the loopback client by `dashboardSourceFrom` (`tui/dashboard.ts`): ok resolves the body, a "not found" envelope resolves `null` (older controller), anything else throws. The app treats `null` as fixtures-only mode, a throw as no-op, and a body as authoritative. Pure setters and renderers (`setDashboard`, `nextActionLine`, `providerStatusText`, `architectHeaderText`, `lastUpdateLabel`) live in `model.ts` and are unit tested. Unknown values render as an em dash.
