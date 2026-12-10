// Onboarding port (DW-015; ADR-028, ADR-017, ADR-018, ADR-021, ADR-025):
// explicit per-project onboarding choices — analyse (knowledge index sync
// only), import (OpenSpec/Markdown specs, or GitHub issues only with the
// `read-issues` remote scope), manual definition, skip, defer. Imported
// items become idempotent `draft` tasks; nothing here ever moves a task to
// `ready`. Imported text is stored as task content only, never executed.
// Other modules import only this file (ADR-029).
export { createOnboardingService, OnboardingError } from './onboarding.ts';
export type {
  OnboardingService,
  OnboardingServiceOptions,
  OnboardingChoice,
  OnboardingInput,
  OnboardingOutcome,
  ImportSource,
  ImportedItem,
  ManualDef,
} from './onboarding.ts';
