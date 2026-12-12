// Primary navigation (M14 task 1.3; DESIGN.md layout deal).
// Labelled hash destinations in DOM order; on small screens they
// collapse behind a 44px toggle button (CSS hides the list by
// default under 48rem and shows it when data-open="true").
import { useState } from 'react';
import type { RouteDef } from '../router.tsx';

interface NavProps {
  routes: readonly RouteDef[];
  currentPath: string;
}

export function Nav({ routes, currentPath }: NavProps) {
  const [open, setOpen] = useState(false);
  const toggleLabel = open ? 'Close navigation menu' : 'Open navigation menu';

  return (
    <nav className="nav-bar wrap" aria-label="Primary">
      <a className="brand-link" href="#/" aria-label="DevWeft home">
        <img
          className="brand-mark"
          src="/brand/devweft-mark.svg"
          alt=""
          role="img"
          aria-label="DevWeft brand mark: three threads woven into one band"
        />
        <span className="brand-name">DevWeft</span>
      </a>

      <button
        type="button"
        className="nav-toggle"
        aria-expanded={open}
        aria-controls="primary-nav-links"
        aria-label={toggleLabel}
        onClick={() => setOpen((value) => !value)}
      >
        Menu
      </button>

      <ul className="nav-links" id="primary-nav-links" data-open={open}>
        {routes.map((route) => (
          <li key={route.id}>
            <a
              href={`#${route.path}`}
              aria-current={route.path === currentPath ? 'page' : undefined}
              onClick={() => setOpen(false)}
            >
              {route.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
