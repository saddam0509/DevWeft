// Plugin decision scope gate (M8-03 review, DW-012/DW-024; ADR-034/018):
// the plugin decision endpoint is `local`-scope only and invokes
// `requireHumanPrincipal` (a remote principal, or one without `local`,
// is refused before any write). The browser session is admitted as
// `ui` + `local` (admit.ts), so a real browser session always qualifies;
// an `approve`-only session would be offered controls the endpoint
// cannot admit. This gate is stricter than the task-approval
// `canApprove` (which also accepts `approve` for the approve-scoped
// task routes) and is presentation only — the server stays the
// authority. Task/Skills views keep using `canApprove` unchanged.

/** True when the session may be offered plugin approve/reject/revoke. */
export function canDecidePlugins(scopes: readonly string[]): boolean {
  return scopes.includes('local');
}
