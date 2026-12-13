// DevWeft marketing site (M14; DW-001/DW-003/DW-024; ADR-019/028/035).
// Hash-routed multi-page explainer shell: App wires the router to
// the shared chrome (Shell/Nav/Footer/SkipLink) and swaps the page
// slot per hash route without a full reload. Claims stay within
// VISION.md/README.md — no analytics or telemetry (ADR-035).
import { Shell } from './components/Shell.tsx';
import { Architecture } from './pages/Architecture.tsx';
import { Audiences } from './pages/Audiences.tsx';
import { GetStarted } from './pages/GetStarted.tsx';
import { Home } from './pages/Home.tsx';
import { HowItWorks } from './pages/HowItWorks.tsx';
import { OpenSource } from './pages/OpenSource.tsx';
import { Platforms } from './pages/Platforms.tsx';
import { Providers } from './pages/Providers.tsx';
import { useHashRoute } from './router.tsx';
import type { RouteDef } from './router.tsx';

const ROUTES: readonly RouteDef[] = [
  { id: 'home', path: '/', label: 'Home', title: 'DevWeft — One workflow. Many agents. You stay in control.', component: Home },
  { id: 'how-it-works', path: '/how-it-works', label: 'How it works', title: 'DevWeft — How it works', component: HowItWorks },
  { id: 'audiences', path: '/audiences', label: 'Audiences', title: 'DevWeft — Who it is for', component: Audiences },
  { id: 'architecture', path: '/architecture', label: 'Architecture', title: 'DevWeft — Architecture', component: Architecture },
  { id: 'providers', path: '/providers', label: 'Providers', title: 'DevWeft — Providers', component: Providers },
  { id: 'platforms', path: '/platforms', label: 'Platforms', title: 'DevWeft — Platforms', component: Platforms },
  { id: 'open-source', path: '/open-source', label: 'Open source', title: 'DevWeft — Open source', component: OpenSource },
  { id: 'get-started', path: '/get-started', label: 'Get started', title: 'DevWeft — Get started', component: GetStarted },
];

export function App() {
  const route = useHashRoute(ROUTES);
  const Page = route.component;

  return (
    <Shell routes={ROUTES} currentPath={route.path}>
      <Page />
    </Shell>
  );
}
