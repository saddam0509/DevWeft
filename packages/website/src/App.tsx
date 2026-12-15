// DevWeft marketing site (M14; DW-001/DW-003/DW-024; ADR-019/028/035;
// website-v2-story task 1.1: v2 IA — audiences/architecture/
// providers/platforms retired and redirecting via router-core).
// Hash-routed multi-page explainer shell: App wires the router to
// the shared chrome (Shell/Nav/Footer/SkipLink) and swaps the page
// slot per hash route without a full reload. Claims stay within
// VISION.md/README.md — no analytics or telemetry (ADR-035).
import { Shell } from './components/Shell.tsx';
import { ForProfessionals } from './pages/ForProfessionals.tsx';
import { ForStudents } from './pages/ForStudents.tsx';
import { GetStarted } from './pages/GetStarted.tsx';
import { Home } from './pages/Home.tsx';
import { HowItWorks } from './pages/HowItWorks.tsx';
import { Learn } from './pages/Learn.tsx';
import { OpenSource } from './pages/OpenSource.tsx';
import { ProductTour } from './pages/ProductTour.tsx';
import { SecurityAndHonesty } from './pages/SecurityAndHonesty.tsx';
import { useHashRoute } from './router.tsx';
import type { RouteDef } from './router.tsx';

const ROUTES: readonly RouteDef[] = [
  { id: 'home', path: '/', label: 'Home', title: 'DevWeft — One workflow. Many agents. You stay in control.', component: Home },
  { id: 'product-tour', path: '/product-tour', label: 'Product tour', title: 'DevWeft — Product tour', component: ProductTour },
  { id: 'how-it-works', path: '/how-it-works', label: 'How it works', title: 'DevWeft — How it works', component: HowItWorks },
  { id: 'for-students', path: '/for-students', label: 'For students', title: 'DevWeft — For students', component: ForStudents },
  { id: 'for-professionals', path: '/for-professionals', label: 'For professionals', title: 'DevWeft — For professionals', component: ForProfessionals },
  { id: 'learn', path: '/learn', label: 'Learn', title: 'DevWeft — Learn by solving', component: Learn },
  { id: 'security-and-honesty', path: '/security-and-honesty', label: 'Security &amp; honesty', title: 'DevWeft — Security & honesty', component: SecurityAndHonesty },
  { id: 'get-started', path: '/get-started', label: 'Get started', title: 'DevWeft — Get started', component: GetStarted },
  { id: 'open-source', path: '/open-source', label: 'Open source', title: 'DevWeft — Open source', component: OpenSource },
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
