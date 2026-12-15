// Variation serving for spaced revision (learning-retention-and-knowledge
// task 3.2, EDU-19; DW-026/DW-025; ADR-026/041; design D3): a revision prompt
// offers a *variation* of an earlier challenge — same objective and comparable
// difficulty, different surface (names, data, ordering, context) so the
// earlier answer cannot simply be replayed, and answering records an
// ordinary attempt under the instance's assistance level.
//
// Authored variation primitives come first: a pack may ship
// `challenge`/`question` primitives whose body names `variationOf` the base
// primitive; those are host-reviewed authored content, served labelled
// `authored` with zero provider calls at any assistance level (including
// `independent` — scripted content still works there, assistance.ts D5).
//
// A model-generated variation is offered only when the pack provides no
// authored variation, runs only through the settled `models.eligible()` seam
// (ADR-021, first eligible candidate, no paid fallback, exactly one call),
// is labelled `model-generated`, and is host-reviewed policy before it can
// be answered: `serveVariation` returns a `VariationProposal` in
// `pending-host-review`; `approveGeneratedVariation` records the host review.
// At assistance level `independent` generation is refused *before* any model
// candidate is touched — zero provider calls, proven in tests with the
// counting fake.
//
// A surface identical to the base (same title+text, normalised) is refused
// as `replays-base` on both paths: a variation that changes nothing would
// let the earlier answer pass unchanged (spec scenario "Variation cannot
// replay the old answer").
import { eligible, type Candidate, type EligibilityContext } from '../models/index.ts';
import type { LearningInstanceOutcome } from './instances.ts';
import type { Assistance, AssistanceSubmitAttemptInput } from './assistance.ts';
import type { LearningInstances } from './instances.ts';
import type { LearningAssistance } from './instances.ts';
import type { Primitive, PrimitivePack } from './primitives.ts';
import type { MentorWiringGenerate } from './mentor-wiring.ts';

/** Closed origin set: an authored pack primitive, or model-generated. */
export const VARIATION_ORIGINS = ['authored', 'model-generated'] as const;

export type VariationOrigin = (typeof VARIATION_ORIGINS)[number];

/** Why variation serving refused — closed set, stable for callers/tests. */
export type VariationServingRefusalReason =
  | 'invalid-input'
  | 'no-instance'
  | 'unknown-primitive'
  | 'independent-mode'
  | 'model-unavailable'
  | 'replays-base'
  | 'awaiting-host-review';

export interface VariationSurface {
  /** The variation primitive id (authored) or a stable generated id. */
  primitiveId: string;
  /** The base primitive this variation varies. */
  variationOf: string;
  /** Comparable-difficulty surface text the learner answers against. */
  surface: string;
}

export interface AuthoredVariation extends VariationSurface {
  origin: 'authored';
  label: 'authored';
  kind: 'challenge' | 'question';
}

export interface VariationProposal extends VariationSurface {
  origin: 'model-generated';
  label: 'model-generated';
  /** `<provider>/<model>` of the single eligible candidate that generated it. */
  model: string;
  reviewState: 'pending-host-review' | 'host-reviewed';
  reviewedBy: string | null;
}

export type ServedVariation = AuthoredVariation | VariationProposal;

export type VariationServingOutcome =
  | { status: 'served'; variation: AuthoredVariation; level: LearningAssistance }
  | { status: 'proposed'; proposal: VariationProposal; level: LearningAssistance }
  | {
      status: 'refused';
      reason: VariationServingRefusalReason;
      detail: string;
      level: LearningAssistance | null;
    };

export type VariationAnswerOutcome =
  | {
      status: 'ok';
      attempt: LearningInstanceOutcome<unknown> extends never ? never : Record<string, unknown>;
      level: LearningAssistance;
    }
  | { status: 'refused'; reason: VariationServingRefusalReason | 'invalid-input'; detail: string };

export interface VariationServingDeps {
  instances: Pick<LearningInstances, 'getInstance'>;
  assistance: Pick<Assistance, 'effectiveLevel' | 'submitAttempt'>;
  /** One call to one already-eligible model (serve supplies the real seam;
   *  tests use the counting fake). Absent means no generation configured. */
  generate?: MentorWiringGenerate;
}

export interface ServeVariationInput {
  instanceId: string;
  basePrimitiveId: string;
  pack: PrimitivePack;
  candidates: readonly Candidate[];
  eligibility: EligibilityContext;
}

export interface AnswerVariationInput {
  instanceId: string;
  variation: ServedVariation;
  answer: string;
  outcome: AssistanceSubmitAttemptInput['outcome'];
  evidenceRefs?: readonly string[];
  detail?: string | null;
}

export interface VariationServing {
  /** Serve an authored variation if the pack provides one; otherwise offer
   *  an eligible-only, labelled model-generated proposal for host review.
   *  Never generates at `independent` (zero provider calls there). */
  serveVariation(input: ServeVariationInput): Promise<VariationServingOutcome>;
  /** Record the host review of a generated proposal; only then is it
   *  answerable. Authored variations need no review. */
  approveGeneratedVariation(
    proposal: VariationProposal,
    review: { reviewer: string },
  ): LearningInstanceOutcome<VariationProposal>;
  /** Answer a served variation: an ordinary attempt through the settled
   *  assistance path at the instance's effective level. */
  answerVariation(input: AnswerVariationInput): VariationAnswerOutcome;
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Normalised surface text of a primitive body (title + text/prompt). */
function primitiveSurface(primitive: Primitive): string {
  const body = primitive.body as Record<string, unknown>;
  const parts = [body['title'], body['text'], body['prompt']]
    .filter((v): v is string => typeof v === 'string' && v.trim() !== '');
  return parts.join('\n');
}

function normaliseSurface(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** The authored variation primitive for `baseId`, if the pack ships one:
 *  a `challenge`/`question` whose body declares `variationOf: <baseId>`. */
function authoredVariationFor(pack: PrimitivePack, baseId: string): Primitive | null {
  for (const primitive of pack.primitives) {
    if (primitive.kind !== 'challenge' && primitive.kind !== 'question') continue;
    const body = primitive.body as Record<string, unknown>;
    if (body['variationOf'] === baseId && primitive.id !== baseId) return primitive;
  }
  return null;
}

/** Create the variation-serving port over the settled instance/assistance seams. */
export function createVariationServing(deps: VariationServingDeps): VariationServing {
  function refused(
    reason: VariationServingRefusalReason,
    detail: string,
    level: LearningAssistance | null,
  ): VariationServingOutcome {
    return { status: 'refused', reason, detail, level };
  }

  async function serveVariation(input: ServeVariationInput): Promise<VariationServingOutcome> {
    if (!input || !nonEmpty(input.instanceId) || !nonEmpty(input.basePrimitiveId) || !input.pack || !Array.isArray(input.pack.primitives)) {
      return refused('invalid-input', 'serveVariation needs an instance id, a base primitive id and a pack', null);
    }
    const snapOutcome = deps.instances.getInstance(input.instanceId);
    if (snapOutcome.status !== 'ok') {
      return refused('no-instance', `no learning instance "${input.instanceId}"`, null);
    }
    const snap = snapOutcome.value;
    if (!snap.primitives.some((p) => p.primitiveId === input.basePrimitiveId)) {
      return refused(
        'unknown-primitive',
        `primitive "${input.basePrimitiveId}" is not pinned in instance "${input.instanceId}"`,
        null,
      );
    }
    const base = snap.primitives.find((p) => p.primitiveId === input.basePrimitiveId);
    const level: LearningAssistance = deps.assistance.effectiveLevel(input.instanceId);

    const basePrimitive = input.pack.primitives.find((p) => p.id === input.basePrimitiveId) ?? null;
    const baseSurface = basePrimitive !== null ? normaliseSurface(primitiveSurface(basePrimitive)) : '';
    void base;

    // 1. Authored variations first — host-reviewed pack content, zero calls.
    const authored = authoredVariationFor(input.pack, input.basePrimitiveId);
    if (authored !== null) {
      const surface = primitiveSurface(authored);
      if (baseSurface !== '' && normaliseSurface(surface) === baseSurface) {
        return refused(
          'replays-base',
          `authored variation "${authored.id}" has the same surface as "${input.basePrimitiveId}"; the earlier answer would pass unchanged, so it cannot serve as a revision variation`,
          level,
        );
      }
      return {
        status: 'served',
        variation: {
          primitiveId: authored.id,
          variationOf: input.basePrimitiveId,
          surface,
          origin: 'authored',
          label: 'authored',
          kind: authored.kind as 'challenge' | 'question',
        },
        level,
      };
    }

    // 2. Model-generated: refused at `independent` before any candidate is
    //    touched (zero provider calls), then eligible-only via the settled
    //    seam — first eligible candidate, exactly one call, no paid retry.
    if (level === 'independent') {
      return refused(
        'independent-mode',
        'independent mode disables generative assistance inside DevWeft only; no model-generated variation is generated here (authored variations still serve)',
        level,
      );
    }
    if (!deps.generate) {
      return refused('model-unavailable', 'no variation generator is configured for this host (scripted fallback applies)', level);
    }
    let chosen: Candidate | null = null;
    for (const candidate of input.candidates ?? []) {
      if (eligible(candidate, input.eligibility).eligible) { chosen = candidate; break; }
    }
    if (chosen === null) {
      return refused('model-unavailable', 'no model is eligible under the effective spend policy (scripted fallback applies)', level);
    }
    let text: string;
    try {
      const prompt = [
        `Create a variation of this learning challenge at comparable difficulty, with a different surface (names, data, ordering or context) so the earlier answer cannot simply be replayed.`,
        `Base challenge ${input.basePrimitiveId}:`,
        basePrimitive !== null ? primitiveSurface(basePrimitive) : '(see instance)',
        'Reply with the variation surface only.',
      ].join('\n');
      text = await deps.generate({ provider: chosen.provider, model: chosen.model, prompt });
    } catch (err) {
      return refused('model-unavailable', `model generation failed (${errText(err)}); no second route is tried`, level);
    }
    if (typeof text !== 'string' || text.trim() === '') {
      return refused('model-unavailable', 'the eligible model returned an empty variation; none is served', level);
    }
    if (baseSurface !== '' && normaliseSurface(text) === baseSurface) {
      return refused(
        'replays-base',
        `generated variation has the same surface as "${input.basePrimitiveId}"; the earlier answer would pass unchanged, so it is not served`,
        level,
      );
    }
    return {
      status: 'proposed',
      proposal: {
        primitiveId: `${input.basePrimitiveId}.variation-generated`,
        variationOf: input.basePrimitiveId,
        surface: text,
        origin: 'model-generated',
        label: 'model-generated',
        model: `${chosen.provider}/${chosen.model}`,
        reviewState: 'pending-host-review',
        reviewedBy: null,
      },
      level,
    };
  }

  function approveGeneratedVariation(
    proposal: VariationProposal,
    review: { reviewer: string },
  ): LearningInstanceOutcome<VariationProposal> {
    if (!proposal || proposal.origin !== 'model-generated' || !nonEmpty(proposal.primitiveId)) {
      return { status: 'refused', reason: 'invalid-input', detail: 'approveGeneratedVariation needs a model-generated variation proposal' };
    }
    if (!nonEmpty(review?.reviewer)) {
      return { status: 'refused', reason: 'invalid-input', detail: 'approveGeneratedVariation needs the host reviewer name' };
    }
    if (proposal.reviewState === 'host-reviewed') {
      return { status: 'ok', value: proposal };
    }
    return {
      status: 'ok',
      value: { ...proposal, reviewState: 'host-reviewed', reviewedBy: review.reviewer },
    };
  }

  function answerVariation(input: AnswerVariationInput): VariationAnswerOutcome {
    if (!input || !nonEmpty(input.instanceId) || !input.variation || !nonEmpty(input.variation.primitiveId)) {
      return { status: 'refused', reason: 'invalid-input', detail: 'answerVariation needs an instance id and a served variation' };
    }
    if (typeof input.answer !== 'string' || input.answer.trim() === '') {
      return { status: 'refused', reason: 'invalid-input', detail: 'an empty answer cannot record an attempt; write an answer to the variation first' };
    }
    if (input.outcome !== 'attempted' && input.outcome !== 'passed' && input.outcome !== 'failed') {
      return { status: 'refused', reason: 'invalid-input', detail: `answerVariation: unknown outcome "${String(input.outcome)}"` };
    }
    const variation = input.variation;
    if (variation.origin === 'model-generated' && variation.reviewState !== 'host-reviewed') {
      return {
        status: 'refused',
        reason: 'awaiting-host-review',
        detail: `model-generated variation "${variation.primitiveId}" is labelled and pending host review; approve it before answering`,
      };
    }
    const snapOutcome = deps.instances.getInstance(input.instanceId);
    if (snapOutcome.status !== 'ok') {
      return { status: 'refused', reason: 'no-instance', detail: `no learning instance "${input.instanceId}"` };
    }
    // Answering is an ordinary attempt under the instance's assistance
    // level: for an authored variation the attempt lands on its pinned
    // primitive; a generated proposal (not a pinned pack primitive, and
    // `submitAttempt` requires a known primitive) records against its
    // base primitive with the variation id in the evidence refs.
    const snap = snapOutcome.value;
    const targetPrimitiveId = snap.primitives.some((p) => p.primitiveId === variation.primitiveId)
      ? variation.primitiveId
      : variation.variationOf;
    const evidenceRefs = [...(input.evidenceRefs ?? []), `variation:${variation.primitiveId}`];
    const recorded = deps.assistance.submitAttempt({
      instanceId: input.instanceId,
      primitiveId: targetPrimitiveId,
      outcome: input.outcome,
      evidenceRefs,
      detail: input.detail ?? input.answer,
    });
    if (recorded.status !== 'ok') {
      return {
        status: 'refused',
        reason: recorded.reason === 'no-instance' ? 'no-instance'
          : recorded.reason === 'unknown-primitive' ? 'unknown-primitive'
          : 'invalid-input',
        detail: recorded.detail,
      };
    }
    const attempt = recorded.value.attempt as unknown as Record<string, unknown>;
    return { status: 'ok', attempt, level: attempt['assistanceMode'] as LearningAssistance };
  }

  return { serveVariation, approveGeneratedVariation, answerVariation };
}
