// Accounts port (ADR-021; DW-006, DW-011): account identity reference and
// sign-in state, limit pauses stored once in `limit_pauses`, and the
// human-principal boundary gate. Other modules import only this file.
// No credentials are accepted, stored or returned; no network calls.
export {
  AccountsError,
  addAccount,
  recordSignIn,
  recordSignOut,
  recordLimitPause,
  clearLimitPause,
  accountStatus,
  accountStateFor,
  requireHumanPrincipal,
  requireOperator,
} from './accounts.ts';
export type { AccountStatus, AccountState } from './accounts.ts';
export { buildQuotaView } from './quota.ts';
export type {
  QuotaReader,
  QuotaReaderFigure,
  QuotaRemaining,
  QuotaAvailability,
  QuotaViewRow,
  BuildQuotaViewOptions,
} from './quota.ts';
