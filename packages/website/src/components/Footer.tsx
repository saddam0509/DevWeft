// Site footer (M14 task 1.3; DESIGN.md footer-columns deal).
// Product links stay on the marketing origin; GitHub/licence links
// are absolute. No tracking claim is part of the locked copy.
import type { RouteDef } from '../router.tsx';

interface FooterProps {
  routes: readonly RouteDef[];
}

export function Footer({ routes }: FooterProps) {
  return (
    <footer className="site-footer">
      <div className="wrap footer-bar">
        <p>
          <span className="footer-wordmark-text">DevWeft</span>
          Apache-2.0 · Open source · No tracking on this site
        </p>
        <ul className="footer-links" aria-label="Footer">
          {routes.map((route) => (
            <li key={route.id}>
              <a href={`#${route.path}`}>{route.label}</a>
            </li>
          ))}
          <li>
            <a href="https://github.com/saddam0509/DevWeft">GitHub repository</a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
