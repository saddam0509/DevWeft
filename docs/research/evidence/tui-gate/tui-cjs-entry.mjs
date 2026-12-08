// CJS entry: initialise yoga, then load the TUI.
import { initYoga } from './yoga-shim.mjs';
initYoga().then(() => import('./tui.tsx'));
