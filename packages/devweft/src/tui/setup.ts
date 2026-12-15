// Terminal setup wizard model (M9-06, ADR-041 decision 7): a pure
// projection of the discovery/vault/recipes routes in
// docs/architecture/UX-API-CONTRACTS.md onto terminal steps. A route that
// answers 404 becomes "available after update" — the wizard never fails on
// a missing step, and secrets are never read or shown here.

export interface TuiSetupStep {
  id: string;
  label: string;
  status: 'ok' | 'missing' | 'unavailable' | 'pending';
  detail: string;
}

/** Plain-language route availability: 404 means the backend has not landed. */
export function setupStepStatus(ok: boolean, notFound: boolean): TuiSetupStep['status'] {
  if (ok) return 'ok';
  if (notFound) return 'unavailable';
  return 'missing';
}

/** Map one discovery response (or its absence) to the first wizard step. */
export function discoveryStep(body: unknown, notFound: boolean): TuiSetupStep {
  if (notFound) return { id: 'discovery', label: 'Discovery', status: 'unavailable', detail: 'available after update' };
  const report = isRecord(body) ? body : {};
  const agents = Array.isArray(report.agents) ? report.agents : [];
  const installed = agents.filter((a) => isRecord(a) && a.installed === true).length;
  const gateways = Array.isArray(report.gateways) ? report.gateways.length : 0;
  const local = Array.isArray(report.localServers) ? report.localServers.length : 0;
  return {
    id: 'discovery',
    label: 'Discovery',
    status: 'ok',
    detail: `${installed} agent(s) installed · ${gateways} gateway(s) · ${local} local server(s)`,
  };
}

/** Map a vault status response (or absence) to the vault step. */
export function vaultStep(body: unknown, notFound: boolean): TuiSetupStep {
  if (notFound) return { id: 'vault', label: 'Key vault', status: 'unavailable', detail: 'available after update' };
  const status = isRecord(body) ? body : {};
  const backend = typeof status.backend === 'string' ? status.backend : 'unknown';
  const locked = status.locked === true ? ' · locked' : '';
  return { id: 'vault', label: 'Key vault', status: 'ok', detail: `${backend}${locked}` };
}

/** Map a recipes list response (or absence) to the recipes step. */
export function recipesStep(body: unknown, notFound: boolean): TuiSetupStep {
  if (notFound) return { id: 'recipes', label: 'Recipes', status: 'unavailable', detail: 'available after update' };
  const recipes = isRecord(body) && Array.isArray(body.rows) ? body.rows : isRecord(body) && Array.isArray(body.recipes) ? body.recipes : [];
  return { id: 'recipes', label: 'Recipes', status: 'ok', detail: `${recipes.length} recipe(s) available` };
}

/** Map the roles config/preview (or absence) to the roles step. */
export function rolesStep(config: unknown, notFound: boolean): TuiSetupStep {
  if (notFound) return { id: 'roles', label: 'Roles', status: 'unavailable', detail: 'available after update' };
  const assignments = isRecord(config) && Array.isArray(config.assignments) ? config.assignments : [];
  const enabled = assignments.filter((a) => isRecord(a) && a.enabled === true).length;
  return { id: 'roles', label: 'Roles', status: 'ok', detail: `${enabled} role(s) enabled` };
}

/** The full step list for the given route outcomes (M9-06 wizard). */
export function wizardStepsToTuiState(input: {
  discovery: unknown;
  discoveryNotFound: boolean;
  vault: unknown;
  vaultNotFound: boolean;
  recipes: unknown;
  recipesNotFound: boolean;
  roles: unknown;
  rolesNotFound: boolean;
}): TuiSetupStep[] {
  return [
    discoveryStep(input.discovery, input.discoveryNotFound),
    vaultStep(input.vault, input.vaultNotFound),
    recipesStep(input.recipes, input.recipesNotFound),
    rolesStep(input.roles, input.rolesNotFound),
  ];
}

/** One-line wizard progress text (M9-06). */
export function wizardLine(steps: readonly TuiSetupStep[]): string {
  return steps.map((s) => `${s.label}: ${s.detail}`).join(' · ');
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object';
}
