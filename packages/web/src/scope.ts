// Approval scope gate (M5-01, DW-024/DW-022; ADR-018/027): the UI offers
// an approval control only when the session holds `local` or `approve`
// scope. The server stays authoritative — this gate is presentation.

export function canApprove(scopes: readonly string[]): boolean {
  return scopes.includes('local') || scopes.includes('approve');
}
