// Local-model recommendations filtered through eligibility (DW-018, ADR-021):
// a recommendation is made only when the model fits this device AND the
// existing eligible() admits it for the role. Fit never bypasses eligibility;
// a does-not-fit model is shown with its requiredMb and never recommended
// for local execution on this device.
import { eligible } from '../models/index.ts';
import type { EligibilityContext, Reason } from '../models/index.ts';
import { estimateFit, profileFromProbe, UNKNOWN_DEVICE_PROBE } from './fit.ts';
import type { DeviceProbe, FitEstimate } from './fit.ts';
import { downloadOffer } from './catalogue.ts';
import type { LocalCandidateView } from './catalogue.ts';

/** One candidate with its fit, its eligibility verdict, and the recommendation. */
export interface LocalRecommendation {
  candidate: LocalCandidateView;
  fit: FitEstimate;
  eligible: boolean;
  /** Every applicable ineligibility reason from eligible(), in canonical order. */
  reasons: Reason[];
  /**
   * True only when the fit is not does-not-fit AND eligible() admits the
   * candidate for the role. A does-not-fit model is never recommended locally.
   */
  recommendedForRole: boolean;
  /** Download offer data (size, licence) for this candidate. */
  offer: ReturnType<typeof downloadOffer>;
}

export interface RecommendLocalModelsOptions {
  /** Injectable device probe; defaults to the unknown-VRAM probe. */
  probe?: DeviceProbe;
  role: EligibilityContext['role'];
  /** Eligibility context overrides; role from `role` always wins. */
  context?: Omit<EligibilityContext, 'role'>;
}

/**
 * Recommend local models for a role on this device. Every candidate is shown
 * with its fit and its eligibility reasons; `recommendedForRole` is true only
 * for candidates that both fit and are eligible. This function never downloads
 * anything and never opens the store.
 */
export async function recommendLocalModels(
  candidates: readonly LocalCandidateView[],
  options: RecommendLocalModelsOptions,
): Promise<LocalRecommendation[]> {
  const probe = options.probe ?? UNKNOWN_DEVICE_PROBE;
  const profile = await profileFromProbe(probe);
  const now = options.context?.now ?? Date.now();
  const ctx: EligibilityContext = {
    ...(options.context ?? defaultContext(options.role, now)),
    role: options.role,
    now,
  };
  return candidates.map((view) => {
    const fit = estimateFit(view.fitInput, profile);
    const candidate = view.candidate ?? viewToCandidate(view);
    const verdict = eligible(candidate, ctx);
    const recommendedForRole = verdict.eligible && fit.fit !== 'does-not-fit';
    return {
      candidate: view,
      fit,
      eligible: verdict.eligible,
      reasons: verdict.reasons,
      recommendedForRole,
      offer: downloadOffer(view),
    };
  });
}

function defaultContext(role: EligibilityContext['role'], now: number): Omit<EligibilityContext, 'role'> {
  return {
    minContext: role === 'worker' ? 32000 : 8000,
    now,
    policy: { spend: 'free-only', approvedUnknown: new Set() },
    project: { trainingConsent: false },
  };
}

/** Build an eligibility Candidate from a view when the caller supplied none. */
function viewToCandidate(view: LocalCandidateView): import('../models/index.ts').Candidate {
  const entry: import('../models/index.ts').ModelEntry = {};
  if (view.toolSupport === 'supported') entry.tool_call = true;
  else if (view.toolSupport === 'unsupported') entry.tool_call = false;
  if (view.contextTokens !== undefined) entry.limit = { context: view.contextTokens };
  return {
    provider: view.provider,
    model: view.model,
    entry,
    listed: true,
    overlay: { access: 'local' },
  };
}
