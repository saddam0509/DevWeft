// Shared chrome shell (M14 task 1.3): skip link, header/nav, the
// single <main id="main-content"> landmark, and footer. App wires
// the active route page into `children`.
import type { ReactNode } from 'react';
import { useMotionGate } from '../motion.ts';
import { Footer } from './Footer.tsx';
import { Nav } from './Nav.tsx';
import { SkipLink } from './SkipLink.tsx';
import type { RouteDef } from '../router.tsx';

interface ShellProps {
  routes: readonly RouteDef[];
  currentPath: string;
  children: ReactNode;
}

export function Shell({ routes, currentPath, children }: ShellProps) {
  const { ref } = useMotionGate<HTMLDivElement>();
  return (
    <div className="site" ref={ref} data-motion-gate="playing">
      <SkipLink />
      <header className="site-header">
        <Nav routes={routes} currentPath={currentPath} />
      </header>
      <main className="site-main" id="main-content">
        {children}
      </main>
      <Footer routes={routes} />
    </div>
  );
}
