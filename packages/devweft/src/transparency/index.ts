// Transparency port (DW-001, DW-023; ADR-017, ADR-018, ADR-026, ADR-028,
// ADR-029): optional-install terms shown before any install and acceptance
// recorded as a store event with the version. Other modules import only
// this file.
export {
  DECLINE_DECISION,
  TERMS_ACCEPTED_KIND,
  TransparencyError,
  decline,
  formatSize,
  hasAcceptance,
  recordAcceptance,
  termsOffer,
} from './transparency.ts';
export type {
  DeclineDecision,
  OptionalItem,
  TermsAcceptanceRecord,
  TermsOffer,
} from './transparency.ts';
