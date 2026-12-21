import { useState } from 'react';
import type { RouteDef } from '../router.tsx';
import { BrandIcon, Wordmark } from './brand.tsx';
import { useTheme } from '../theme.ts';

interface NavProps {
  routes: readonly RouteDef[];
  currentPath: string;
}

export function Nav({ routes, currentPath }: NavProps) {
  const [open, setOpen] = useState(false);
  const { theme, toggle } = useTheme();
  const toggleLabel = open ? 'Close navigation menu' : 'Open navigation menu';

  return (
    <nav className="nav-bar wrap" aria-label="Primary">
      <a className="brand-link" href="#/" aria-label="DevWeft home">
        <BrandIcon size={28} />
        <Wordmark />
      </a>

      <div className="nav-controls">
        <button
          type="button"
          className="theme-toggle"
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-pressed={theme === 'light'}
          onClick={toggle}
        >
          {theme === 'dark' ? '☀️' : '🌙'}
        </button>

        <button
          type="button"
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="primary-nav-links"
          aria-label={toggleLabel}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? 'Close' : 'Menu'}
        </button>
      </div>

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
