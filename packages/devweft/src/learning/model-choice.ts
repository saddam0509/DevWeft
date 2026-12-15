// Model-choice surface (learning-ai-engineering task 3.2, DW-025/DW-023;
// EDU-09; AC-40; ADR-013/021/026; design D3): candidates rendered with
// their `models.eligible()` verdicts and canonical reasons — verbatim from
// the settled seam, never a raw model list and never a second eligibility
// implementation. Unknown price under free-only is ineligible
// (`spend-unknown`, AC-40); the exercise teaches *why* the unknown is out
// rather than silently filtering it. Nothing is shown about a provider
// beyond what the catalogue already carries (price class, access class,
// listed status, context limit, training-consent need): no pricing pages,
// no marketing claims, no invented figures. Choosing an ineligible model
// is refused naming its reasons and makes no call — proven in tests with a
// counting fake. The surface is free-only by construction: a `budget`
// spend policy is refused at construction, and `approvedUnknown` can never
// admit an unknown-price model here. Pure aside from the injected provider
// call seam; no store, no network of its own.
import { eligible, priceClass } from '../models/index.ts';
import type { Candidate, EligibilityContext, Reason } from '../models/index.ts';

/** Visible label carried by every model-choice view. */
export const MODEL_CHOICE_LABEL = 'catalogue-explained-model-choice' as const;

/** Training-consent fact shown for a candidate before any call (design D3). */
export type TrainingConsentFact = 'not-required' | 'consent-required' | 'consent-granted';

/**
 * One candidate row: the `models.eligible()` verdict and canonical reasons
 * verbatim, plus only catalogue facts (price class, access, listed, context
 * limit) and the consent fact. No other provider fact exists in this shape.
 */
export interface ModelChoiceCandidate {
  key: string;
  provider: string;
  model: string;
  priceClass: 'free' | 'paid' | 'unknown';
  access: string;
  listed: boolean;
  contextLimit: number;
  eligible: boolean;
  reasons: Reason[];
  /** Always `true`: the context a call would receive is shown before any call. */
  contextShown: true;
  trainingConsent: TrainingConsentFact;
}

/** The rendered choice surface: every candidate with its verdict explained. */
export interface ModelChoiceView {
  label: typeof MODEL_CHOICE_LABEL;
  spendPolicy: 'free-only';
  candidates: ModelChoiceCandidate[];
}

export type ModelChoiceRefusalReason = 'ineligible' | 'unknown-candidate' | 'no-provider-call-seam' | 'invalid-input';

export type ModelChoiceOutcome =
  | {
      status: 'chosen';
      key: string;
      provider: string;
      model: string;
      text: string;
      /** The context the model received was shown to the learner first. */
      contextShownBeforeCall: true;
      trainingConsent: TrainingConsentFact;
    }
  | { status: 'refused'; reason: ModelChoiceRefusalReason; detail: string; reasons?: Reason[] };

/** Injected provider call: the only path from a choice to a model. */
export type ModelChoiceProviderCall = (input: {
  provider: string;
  model: string;
  prompt: string;
}) => Promise<string>;

export interface ModelChoiceOptions {
  candidates: readonly Candidate[];
  eligibility: EligibilityContext;
  /** Absent ⇒ choosing an eligible model refuses honestly (no invented reply). */
  providerCall?: ModelChoiceProviderCall | undefined;
}

/** The model-choice port: explain eligibility, then choose by key only. */
export interface ModelChoice {
  listCandidates(): ModelChoiceView;
  choose(key: string, input: { prompt: string }): Promise<ModelChoiceOutcome>;
}

function consentFact(candidate: Candidate, ctx: EligibilityContext): TrainingConsentFact {
  const access = candidate.overlay?.access;
  const mayTrain = candidate.overlay?.trainsOnPrompts ?? access === 'free-tier';
  if (!mayTrain) return 'not-required';
  return ctx.project.trainingConsent ? 'consent-granted' : 'consent-required';
}

function rowFor(candidate: Candidate, ctx: EligibilityContext): ModelChoiceCandidate {
  const verdict = eligible(candidate, ctx);
  return {
    key: `${candidate.provider}/${candidate.model}`,
    provider: candidate.provider,
    model: candidate.model,
    priceClass: priceClass(candidate.entry, candidate.overlay?.access),
    access: candidate.overlay?.access ?? 'unverified',
    listed: candidate.listed,
    contextLimit: candidate.entry?.limit?.context ?? 0,
    eligible: verdict.eligible,
    reasons: [...verdict.reasons],
    contextShown: true,
    trainingConsent: consentFact(candidate, ctx),
  };
}

/**
 * Create the model-choice surface over injected catalogue candidates. The
 * verdict for every row comes from `models.eligible()` under the caller's
 * context, forced to free-only spend policy: this surface teaches
 * free-only choice (AC-40), so a `budget` policy — the only door through
 * which `approvedUnknown` could admit an unknown-price model — is refused
 * at construction rather than silently honoured. Duplicate keys refuse
 * fail-closed: a choice by key must be unambiguous.
 */
export function createModelChoice(options: ModelChoiceOptions): ModelChoice {
  const ctx = options.eligibility;
  if (ctx?.policy?.spend !== 'free-only') {
    throw new Error(
      'model-choice surface is free-only by construction: refusing a non-free-only spend policy (unknown price must fail closed, AC-40)',
    );
  }
  const byKey = new Map<string, Candidate>();
  for (const candidate of options.candidates) {
    const key = `${candidate.provider}/${candidate.model}`;
    if (byKey.has(key)) {
      throw new Error(`duplicate model-choice candidate "${key}"; refusing fail-closed`);
    }
    byKey.set(key, candidate);
  }
  const rows = options.candidates.map((c) => rowFor(c, ctx));

  return {
    listCandidates(): ModelChoiceView {
      return {
        label: MODEL_CHOICE_LABEL,
        spendPolicy: 'free-only',
        candidates: rows.map((r) => ({ ...r, reasons: [...r.reasons] })),
      };
    },

    async choose(key: string, input: { prompt: string }): Promise<ModelChoiceOutcome> {
      if (typeof key !== 'string' || key.trim() === '' || typeof input?.prompt !== 'string' || input.prompt.trim() === '') {
        return {
          status: 'refused',
          reason: 'invalid-input',
          detail: 'model choice needs a candidate key and a non-empty prompt; no call was made',
        };
      }
      const candidateRow = rows.find((r) => r.key === key);
      if (!candidateRow) {
        return {
          status: 'refused',
          reason: 'unknown-candidate',
          detail: `no catalogue candidate "${key}" is listed for this exercise; no call was made`,
        };
      }
      const candidate = byKey.get(key);
      // Re-check eligibility at choice time through the settled seam: the
      // row's verdict is the teaching surface, this is the gate. Either way
      // an ineligible choice names its reasons and makes no call.
      const verdict = candidate ? eligible(candidate, ctx) : { eligible: false, reasons: candidateRow.reasons };
      if (!verdict.eligible) {
        return {
          status: 'refused',
          reason: 'ineligible',
          detail: `${key} is not eligible under free-only policy: ${verdict.reasons.join(', ')}; choosing it makes no call`,
          reasons: [...verdict.reasons],
        };
      }
      if (!options.providerCall) {
        return {
          status: 'refused',
          reason: 'no-provider-call-seam',
          detail: `${key} is eligible but no provider call seam is configured; nothing was called and no reply is invented`,
        };
      }
      const text = await options.providerCall({
        provider: candidateRow.provider,
        model: candidateRow.model,
        prompt: input.prompt,
      });
      return {
        status: 'chosen',
        key,
        provider: candidateRow.provider,
        model: candidateRow.model,
        text,
        contextShownBeforeCall: true,
        trainingConsent: candidateRow.trainingConsent,
      };
    },
  };
}

/**
 * Plain presentation of a choice view: one line per candidate with its
 * verdict and reasons in catalogue terms. Invents no provider fact — no
 * prices, latencies, rankings or recommendations appear here.
 */
export function presentModelChoice(view: ModelChoiceView): string[] {
  const lines: string[] = [
    `Model choice (${view.label}, ${view.spendPolicy}): eligibility verdicts from the catalogue, reasons verbatim.`,
  ];
  for (const c of view.candidates) {
    const verdict = c.eligible ? 'eligible' : `ineligible: ${c.reasons.join(', ')}`;
    lines.push(
      `- ${c.key} — ${verdict}; price ${c.priceClass}, access ${c.access}, ` +
        `${c.listed ? 'listed' : 'not listed'}, context ${c.contextLimit}; ` +
        `training consent ${c.trainingConsent}; context shown before any call`,
    );
  }
  return lines;
}

// --- Counting fake for tests (the settled no-real-provider path) ---

export interface CountingProviderFake {
  generate: ModelChoiceProviderCall;
  calls: Array<{ provider: string; model: string }>;
  prompts: string[];
}

/**
 * The counting provider fake tests use in place of a real provider: every
 * call is recorded so refusal scenarios can prove zero calls were made.
 * Mirrors `createCountingGenerateFake` in `mentor-wiring.ts`.
 */
export function createCountingProviderFake(options: { reply?: string } = {}): CountingProviderFake {
  const calls: CountingProviderFake['calls'] = [];
  const prompts: string[] = [];
  const reply = options.reply ?? 'fake provider reply';
  const generate: ModelChoiceProviderCall = async (input) => {
    calls.push({ provider: input.provider, model: input.model });
    prompts.push(input.prompt);
    return reply;
  };
  return { generate, calls, prompts };
}
