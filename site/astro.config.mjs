// DevWeft website: Astro + Starlight, static output.
// SITE_URL and BASE_PATH let one source build for any free host:
//   GitHub Pages project site: SITE_URL=https://<user>.github.io BASE_PATH=/DevWeft
//   Cloudflare Pages or a custom domain: SITE_URL=https://<domain> BASE_PATH=/
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// Cloudflare Pages sets CF_PAGES=1: serve from the root of devweft.pages.dev
// even when SITE_URL/BASE_PATH are not configured in the dashboard.
const onCloudflare = process.env.CF_PAGES === '1';
const site = process.env.SITE_URL ?? (onCloudflare ? 'https://devweft.pages.dev' : 'https://saddam0509.github.io');
const base = process.env.BASE_PATH ?? (onCloudflare ? '/' : '/DevWeft');
const repo = 'https://github.com/saddam0509/DevWeft';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  integrations: [
    starlight({
      title: 'DevWeft',
      description:
        'Run several AI coding agents as one team on your own computer. Free models first, every change reviewed, nothing merged without you.',
      logo: {
        dark: './src/assets/lockup-on-dark.svg',
        light: './src/assets/lockup-on-light.svg',
        replacesTitle: true,
      },
      favicon: '/favicon.svg',
      social: [{ icon: 'github', label: 'DevWeft on GitHub', href: repo }],
      editLink: { baseUrl: `${repo}/edit/main/site/` },
      lastUpdated: false,
      customCss: ['./src/styles/brand.css'],
      components: {
        Header: './src/components/DocsHeader.astro',
        Footer: './src/components/DocsFooter.astro',
      },
      head: [
        { tag: 'meta', attrs: { property: 'og:image', content: `${site}${base.replace(/\/$/, '')}/app-icon-512.png` } },
        { tag: 'meta', attrs: { name: 'theme-color', content: '#090E1C' } },
      ],
      sidebar: [
        {
          label: 'Start here',
          items: [
            { label: 'What is DevWeft?', slug: 'docs' },
            { label: 'Install', slug: 'docs/install' },
            { label: 'Your first 10 minutes', slug: 'docs/first-10-minutes' },
            { label: 'Run a real agent', slug: 'docs/first-real-agent' },
            { label: 'Your first project, step by step', slug: 'docs/first-project-step-by-step' },
            { label: 'Chat & spec explained', slug: 'docs/chat-spec-explained' },
            { label: 'Automatic checks before review', slug: 'docs/automatic-checks' },
            { label: 'Connect a Git repository', slug: 'docs/git-and-github' },
            { label: 'Troubleshooting', slug: 'docs/troubleshooting' },
            { label: 'Updating DevWeft', slug: 'docs/updating' },
          ],
        },
        {
          label: 'Understand it',
          items: [
            { label: 'How it works', slug: 'docs/how-it-works' },
            { label: 'Roles, models and fallback', slug: 'docs/roles-and-fallback' },
            { label: 'Safety and spending', slug: 'docs/safety' },
            { label: 'Web UI and terminal UI', slug: 'docs/interfaces' },
            { label: 'Learn missions', slug: 'docs/learn' },
          ],
        },
        {
          label: 'Reference',
          items: [
            { label: 'Command reference', slug: 'docs/commands' },
            { label: 'Status and known limits', slug: 'docs/status' },
            { label: 'FAQ', slug: 'docs/faq' },
            { label: 'Contribute', slug: 'docs/contribute' },
            { label: 'Credits and licences', slug: 'docs/credits' },
          ],
        },
      ],
    }),
  ],
});
