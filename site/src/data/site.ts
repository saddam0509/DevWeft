// Shared links for the header and footer on every page.
export const repo = 'https://github.com/saddam0509/DevWeft';

/** Join the site's base path and a path inside the site. */
export const href = (path = '') => {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  return base + path.replace(/^\//, '');
};

export const mainNav = [
  { label: 'The method', path: '#method' },
  { label: 'How it works', path: '#how' },
  { label: 'Limits', path: '#limits' },
  { label: 'Learn', path: '#learn' },
  { label: 'Docs', path: 'docs/' },
];

export const footerColumns = [
  {
    title: 'Product',
    links: [
      { label: 'How it works', path: 'docs/how-it-works/' },
      { label: 'Roles, models and fallback', path: 'docs/roles-and-fallback/' },
      { label: 'Safety and privacy', path: 'docs/safety/' },
      { label: 'Status and limits', path: 'docs/status/' },
    ],
  },
  {
    title: 'Docs',
    links: [
      { label: 'Install', path: 'docs/install/' },
      { label: 'Your first 10 minutes', path: 'docs/first-10-minutes/' },
      { label: 'Command cheat sheet', path: 'docs/commands/' },
      { label: 'FAQ', path: 'docs/faq/' },
    ],
  },
  {
    title: 'Community',
    links: [
      { label: 'GitHub', url: repo },
      { label: 'Report an issue', url: `${repo}/issues` },
      { label: 'Contribute', path: 'docs/contribute/' },
      { label: 'Credits and licences', path: 'docs/credits/' },
      { label: 'Security policy', url: `${repo}/security/policy` },
    ],
  },
];
