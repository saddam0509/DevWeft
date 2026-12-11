// Contract fixtures for the wave-9 sections (M9-01, ADR-041): shapes
// from UX-API-CONTRACTS.md so Providers/Roles/Vault/Recipes/Settings
// render a truthful "coming next" summary until the backend routes
// land. Inert data only; the placeholder view never calls these
// routes and never presents a fixture as live.

import type { SectionId } from './sections.ts';

export interface SectionFixture {
  section: SectionId;
  route: string;
  summary: string;
  /** One-line example of the shape the route will return (inert text). */
  example: string;
}

export const SECTION_FIXTURES: Partial<Record<SectionId, SectionFixture>> = {
  providers: {
    section: 'providers',
    route: 'GET /v1/setup/discovery · POST /v1/providers/:id/test',
    summary: 'Discovered gateways, local servers and connection health will appear here.',
    example: 'omniroute — reachable · magpie — not detected · ollama — 2 local models',
  },
  roles: {
    section: 'roles',
    route: 'GET /v1/roles · GET /v1/roles/preview',
    summary: 'Architect, Planner, Coder, Reviewer, Tester and Docs assignments with fallback chains will be designed here.',
    example: 'coder → omniroute/coding-free-fallback (free-only) → local/llama3.1',
  },
  vault: {
    section: 'vault',
    route: 'GET /v1/vault/status · GET /v1/vault/keys',
    summary: 'API keys stay in the operating system keychain; only metadata is shown here.',
    example: 'backend: secret-service · 2 keys registered · never returned by the API',
  },
  recipes: {
    section: 'recipes',
    route: 'GET /v1/recipes · POST /v1/recipes/:id/plan',
    summary: 'Starter recipes (free student, offline, gateway, power user) will be previewable and applicable here.',
    example: 'free-student — re-verifies every free claim at apply time',
  },
  settings: {
    section: 'settings',
    route: 'project + device settings',
    summary: 'Project switching, theme and device profile defaults will live here.',
    example: 'device: 8 cores · 16 GB · recommended workers 4',
  },
};

export function sectionFixture(section: SectionId): SectionFixture | undefined {
  return SECTION_FIXTURES[section];
}
