// Mentor/persona wiring on the settled learning-paths contract
// (learning-primitives-and-progress task 3.2, DW-026; ADR-021/041; design
// D6): inference runs only on a model `eligible()` approves under the
// caller's spend policy; with none eligible (or the chosen provider
// rejecting generation) the learner gets the labelled scripted fallback and
// no second candidate is ever tried — no paid fallback, ever. Personas are
// persona *primitives*: authored scripted dialogue, or the shared mentor
// inference under a persona brief. There is no per-persona model routing and
// no persistent persona agent; every output is advisory (`proposalOnly`)
// with no execution or approval authority (worker procedure / ADR-021).
//
// Quota pause (spec AC-20, "Quota exhaustion pauses only the AI step"):
// `mentorPausedAtCheckpoint` snapshots the instance's recovery checkpoint
// (next eligible primitive + derived state, from the instance store's own
// derivation) and returns it with the labelled scripted fallback and a
// deterministic continuation (the same next eligible primitive, computed
// from evidence rows). It writes nothing: the checkpoint row is left
// byte-identical, so deterministic primitives keep verifying and the AI
// step simply resumes later at the same primitive.
//
// The generate seam is injected (serve supplies a real caller gated by
// `eligible()`); tests use the counting fake below — zero real provider
// calls, deterministic output.
import { eligible, type Candidate, type EligibilityContext, type Reason } from '../models/index.ts';
import { createMentor, type MentorModel, type MentorOutputLabel } from './mentor.ts';
import type { LearningInstances } from './instances.ts';
import type { ScriptedAnswer } from './learning.ts';

/** Closed output-label set for wiring outputs: the settled mentor labels
 *  plus `scripted-persona` (design D6). */
export const MENTOR_WIRING_LABELS = [
  'ai-suggestion',
  'verified',
  'learner',
  'tool-result',
  'scripted-persona',
] as const;

export type MentorWiringLabel = (typeof MENTOR_WIRING_LABELS)[number];

/** The injected generate seam: one call to one already-eligible model. */
export type MentorWiringGenerate = (input: {
  provider: string;
  model: string;
  prompt: string;
}) => Promise<string>;

export interface MentorWiringOptions {
  generate: MentorWiringGenerate;
  /** Injectable clock (epoch ms); default `Date.now`. */
  now?: () => number;
}

/** A persona primitive brief: authored scripted dialogue plus the brief the
 *  shared mentor works under when a model is eligible. No model id, no
 *  routing, no agent state lives here. */
export interface PersonaBrief {
  /** Stable persona primitive id. */
  id: string;
  /** Display name used in the shared-mentor prompt. */
  name: string;
  /** The persona brief handed to the shared mentor under inference. */
  personaBrief: string;
  /** Authored scripted answers, shown on the fallback path. */
  scriptedAnswers: readonly ScriptedAnswer[];
}

/** One scripted persona output: authored content, labelled, advisory. */
export interface ScriptedPersonaOutput {
  label: 'scripted-persona';
  kind: 'persona';
  personaId: string;
  text: string;
  /** Always `true`: persona output never executes or approves anything. */
  proposalOnly: true;
}

/** One AI-generated persona output (shared mentor under a persona brief). */
export interface GeneratedPersonaOutput {
  label: 'ai-suggestion';
  kind: 'persona';
  personaId: string;
  model: string;
  generatedAt: number;
  text: string;
  proposalOnly: true;
}

export type PersonaScriptedOutcome =
  | { status: 'ok'; output: ScriptedPersonaOutput }
  | { status: 'refused'; reason: 'no-scripted-answer'; detail: string };

export type PersonaGenerateOutcome =
  | { status: 'generated'; output: GeneratedPersonaOutput }
  | { status: 'scripted'; personaId: string; kind: 'persona'; label: 'scripted-persona'; proposalOnly: true; answers: ScriptedAnswer[] }
  | { status: 'paused'; reason: 'quota-exhausted'; detail: string; scripted: { label: 'scripted-persona'; kind: 'persona'; answers: ScriptedAnswer[] } };

export interface PersonaWiring {
  /** Authored dialogue: the scripted answer matching `question` (normalised
   *  topic match), labelled `scripted-persona`. Never calls a model. */
  scriptedDialogue(brief: PersonaBrief, question: string): PersonaScriptedOutcome;
  /** Shared mentor under the persona brief, eligible-only. No eligible
   *  candidate → labelled scripted fallback, zero calls. Provider rejection
   *  → quota pause with the scripted fallback, no retry on any route. */
  generatePersona(input: {
    brief: PersonaBrief;
    question: string;
    candidates: readonly Candidate[];
    eligibility: EligibilityContext;
  }): Promise<PersonaGenerateOutcome>;
}

export interface MentorFieldOutput {
  label: MentorOutputLabel;
  kind: 'hint' | 'direct-help' | 'rewrite';
  level?: import('./mentor.ts').HintLevel | undefined;
  chapterId: string;
  text: string;
  proposalOnly: true;
  /** `model` = eligible-only inference; `scripted-fallback` = labelled
   *  authored hint-set served with zero provider calls. */
  servedBy: 'model' | 'scripted-fallback';
}

export type MentorFieldOutcome =
  | { status: 'ok'; output: MentorFieldOutput }
  | { status: 'refused'; reason: 'model-unavailable' | 'hint-level-skipped' | 'rewrite-already-offered'; detail: string };

export interface MentorWiring {
  hint(
    chapterId: string,
    input: {
      candidates: readonly Candidate[];
      eligibility: EligibilityContext;
      level?: import('./mentor.ts').HintLevel;
      /** Authored hint-set text served (labelled) when no model is eligible. */
      scriptedHint?: { text: string; source: string };
    },
  ): Promise<MentorFieldOutcome>;
  directHelp(
    chapterId: string,
    input: { candidates: readonly Candidate[]; eligibility: EligibilityContext; scriptedHint?: { text: string; source: string } },
  ): Promise<MentorFieldOutcome>;
}

/** The AC-20 quota-pause snapshot: the instance checkpoint the AI step
 *  paused at, exactly as derived by the instance store. */
export interface QuotaPauseCheckpoint {
  instanceId: string;
  primitiveId: string;
  nextEligiblePrimitiveId: string | null;
  state: string;
  verifiedRequired: number;
  totalRequired: number;
}

/** Deterministic continuation after a quota pause: the same next eligible
 *  activity, computed from evidence rows only (never model output). */
export interface QuotaContinuation {
  nextEligiblePrimitiveId: string | null;
  state: string;
  verifiedRequired: number;
  totalRequired: number;
  /** Verified primitive ids in pack order — evidence-derived, unchanged by
   *  the pause. */
  verifiedPrimitiveIds: string[];
}

export type QuotaPauseOutcome =
  | {
      status: 'paused';
      reason: 'quota-exhausted';
      detail: string;
      checkpoint: QuotaPauseCheckpoint;
      scripted: { label: 'scripted-persona'; kind: 'persona'; answers: ScriptedAnswer[] };
      continuation: QuotaContinuation;
    }
  | { status: 'generated'; output: GeneratedPersonaOutput; checkpoint: QuotaPauseCheckpoint }
  | { status: 'refused'; reason: 'no-instance' | 'invalid-input'; detail: string };

function requireBrief(brief: PersonaBrief): void {
  if (!brief || typeof brief.id !== 'string' || brief.id.trim() === '' || typeof brief.name !== 'string' || brief.name.trim() === '') {
    throw new Error('personas need a persona id and name');
  }
}

function copyAnswers(answers: readonly ScriptedAnswer[]): ScriptedAnswer[] {
  return answers.map((a) => ({ question: a.question, answer: a.answer }));
}

function normalise(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Pick the first eligible candidate; classify the refusal set when none is.
 *  `quotaOnly` = at least one otherwise-usable candidate's sole ineligibility
 *  is `limit-paused` (the AC-20 shape: capacity ran out mid-instance). */
function pickEligible(
  candidates: readonly Candidate[],
  eligibility: EligibilityContext,
): { chosen: Candidate } | { chosen: null; quotaOnly: boolean; reasons: Reason[] } {
  let quotaOnly = false;
  const reasons: Reason[] = [];
  for (const c of candidates) {
    const r = eligible(c, eligibility);
    if (r.eligible) return { chosen: c };
    reasons.push(...r.reasons);
    if (r.reasons.length === 1 && r.reasons[0] === 'limit-paused') quotaOnly = true;
  }
  return { chosen: null, quotaOnly, reasons };
}

function quotaDetail(context: string, detail: string): string {
  return `${context} paused at its checkpoint: ${detail}`;
}

/** The no-inference counting fake behind the tests: records every call,
 *  returns canned text (or rejects), never touches a network. */
export function createCountingGenerateFake(options: { reply?: string; failWith?: unknown } = {}): {
  generate: MentorWiringGenerate;
  calls: Array<{ provider: string; model: string }>;
  prompts: string[];
} {
  const calls: Array<{ provider: string; model: string }> = [];
  const prompts: string[] = [];
  const reply = options.reply ?? 'generated text';
  const generate: MentorWiringGenerate = async (input) => {
    calls.push({ provider: input.provider, model: input.model });
    prompts.push(input.prompt);
    if (options.failWith !== undefined) throw options.failWith;
    return reply;
  };
  return { generate, calls, prompts };
}

export interface MentorPersonaWiring {
  persona: PersonaWiring;
  mentor: MentorWiring;
  /** AC-20 entry point: run the persona AI step for one instance primitive;
   *  on quota exhaustion pause at the instance checkpoint (read-only
   *  snapshot) with the labelled scripted fallback and a deterministic
   *  continuation. Writes nothing to the instance store. */
  mentorPausedAtCheckpoint(input: {
    instances: Pick<LearningInstances, 'getInstance'>;
    instanceId: string;
    primitiveId: string;
    brief: PersonaBrief;
    question: string;
    candidates: readonly Candidate[];
    eligibility: EligibilityContext;
  }): Promise<QuotaPauseOutcome>;
}

/** Build the mentor/persona wiring over one injected generate seam. The
 *  mentor field reuses the settled ladder in `createMentor` (per-chapter
 *  state held there); persona inference is the shared mentor under a brief
 *  — one seam, first eligible candidate, never a second route. */
export function createPersonaWiring(options: MentorWiringOptions): MentorPersonaWiring {
  const now = options.now ?? Date.now;
  const generate = options.generate;

  const persona: PersonaWiring = {
    scriptedDialogue(brief, question) {
      requireBrief(brief);
      if (typeof question !== 'string' || question.trim() === '') {
        return { status: 'refused', reason: 'no-scripted-answer', detail: 'scripted dialogue needs a question' };
      }
      const wanted = normalise(question);
      const hit = brief.scriptedAnswers.find((a) => normalise(a.question) === wanted);
      if (!hit) {
        return {
          status: 'refused',
          reason: 'no-scripted-answer',
          detail: `persona "${brief.id}" has no scripted answer for that question`,
        };
      }
      return {
        status: 'ok',
        output: {
          label: 'scripted-persona',
          kind: 'persona',
          personaId: brief.id,
          text: hit.answer,
          proposalOnly: true,
        },
      };
    },

    async generatePersona(input) {
      requireBrief(input.brief);
      const answers = copyAnswers(input.brief.scriptedAnswers);
      const pick = pickEligible(input.candidates, input.eligibility);
      if (!pick.chosen) {
        // No eligible model (paid-only, limit-paused, empty, …): labelled
        // scripted fallback with zero provider calls — never a paid retry.
        return { status: 'scripted', personaId: input.brief.id, kind: 'persona', label: 'scripted-persona', proposalOnly: true, answers };
      }
      const prompt = [
        `You are ${input.brief.name} (persona ${input.brief.id}).`,
        `Persona brief: ${input.brief.personaBrief}`,
        `Learner question: ${input.question}`,
        'Answer in character, briefly and concretely. Advisory only: propose, never act.',
      ].join('\n');
      let text: string;
      try {
        text = await generate({ provider: pick.chosen.provider, model: pick.chosen.model, prompt });
      } catch (err) {
        // Provider rejection (quota): pause fail-closed with the labelled
        // scripted fallback; the already-tried eligible model is the only
        // call ever made — no retry on another (paid) route.
        const message = err instanceof Error ? err.message : String(err);
        return {
          status: 'paused',
          reason: 'quota-exhausted',
          detail: quotaDetail('persona inference', `model generation failed (${message}); scripted fallback applies`),
          scripted: { label: 'scripted-persona', kind: 'persona', answers },
        };
      }
      return {
        status: 'generated',
        output: {
          label: 'ai-suggestion',
          kind: 'persona',
          personaId: input.brief.id,
          model: `${pick.chosen.provider}/${pick.chosen.model}`,
          generatedAt: now(),
          text,
          proposalOnly: true,
        },
      };
    },
  };

  // Mentor field: a MentorModel over the same seam, created fresh per
  // eligible run so the settled ladder's per-chapter state never leaks
  // across eligibility regimes; a scripted hint-set text is served labelled
  // when no candidate is eligible (zero calls).
  const mentorModelFor = (chosen: Candidate): MentorModel => ({
    async hint(hintInput) {
      return generate({
        provider: chosen.provider,
        model: chosen.model,
        prompt: `Mentor hint for chapter ${hintInput.chapterId} at ${hintInput.level}. Advisory only.`,
      });
    },
    async rewrite(rewriteInput) {
      const text = await generate({
        provider: chosen.provider,
        model: chosen.model,
        prompt: `Suggest one clearer rewrite of this learner instruction for chapter ${rewriteInput.chapterId}:\n${rewriteInput.text}`,
      });
      return { text, reason: 'mentor suggestion' };
    },
  });

  async function serveMentor(
    chapterId: string,
    kind: 'hint' | 'direct-help',
    input: { candidates: readonly Candidate[]; eligibility: EligibilityContext; scriptedHint?: { text: string; source: string } },
  ): Promise<MentorFieldOutcome> {
    const pick = pickEligible(input.candidates, input.eligibility);
    if (!pick.chosen) {
      if (input.scriptedHint) {
        return {
          status: 'ok',
          output: {
            label: 'ai-suggestion',
            kind,
            level: kind === 'direct-help' ? 'walkthrough' : undefined,
            chapterId,
            text: input.scriptedHint.text,
            proposalOnly: true,
            servedBy: 'scripted-fallback',
          },
        };
      }
      return {
        status: 'refused',
        reason: 'model-unavailable',
        detail: pick.quotaOnly
          ? quotaDetail('mentor hint', 'model quota exhausted (limit-paused); scripted fallback applies')
          : 'no model is eligible under the effective spend policy (scripted fallback applies)',
      };
    }
    const mentor = createMentor({ model: mentorModelFor(pick.chosen) });
    const outcome = kind === 'direct-help' ? await mentor.directHelp(chapterId) : await mentor.hint(chapterId);
    if (outcome.status !== 'ok') return outcome;
    return {
      status: 'ok',
      output: { ...outcome.output, servedBy: 'model' },
    };
  }

  const mentor: MentorWiring = {
    hint: (chapterId, input) => serveMentor(chapterId, 'hint', input),
    directHelp: (chapterId, input) => serveMentor(chapterId, 'direct-help', input),
  };

  async function mentorPausedAtCheckpoint(input: {
    instances: Pick<LearningInstances, 'getInstance'>;
    instanceId: string;
    primitiveId: string;
    brief: PersonaBrief;
    question: string;
    candidates: readonly Candidate[];
    eligibility: EligibilityContext;
  }): Promise<QuotaPauseOutcome> {
    if (
      typeof input.instanceId !== 'string' || input.instanceId.trim() === '' ||
      typeof input.primitiveId !== 'string' || input.primitiveId.trim() === ''
    ) {
      return { status: 'refused', reason: 'invalid-input', detail: 'mentorPausedAtCheckpoint needs an instance id and a primitive id' };
    }
    const snapshotOutcome = input.instances.getInstance(input.instanceId);
    if (snapshotOutcome.status !== 'ok') {
      return { status: 'refused', reason: 'no-instance', detail: snapshotOutcome.detail };
    }
    const snapshot = snapshotOutcome.value;
    const checkpoint: QuotaPauseCheckpoint = {
      instanceId: input.instanceId,
      primitiveId: input.primitiveId,
      nextEligiblePrimitiveId: snapshot.derived.nextEligiblePrimitiveId,
      state: snapshot.derived.state,
      verifiedRequired: snapshot.derived.progress.verifiedRequired,
      totalRequired: snapshot.derived.progress.totalRequired,
    };
    const continuation: QuotaContinuation = {
      nextEligiblePrimitiveId: checkpoint.nextEligiblePrimitiveId,
      state: checkpoint.state,
      verifiedRequired: checkpoint.verifiedRequired,
      totalRequired: checkpoint.totalRequired,
      verifiedPrimitiveIds: snapshot.evidence.filter((e) => e.verified).map((e) => e.primitiveId),
    };

    const outcome = await persona.generatePersona({
      brief: input.brief,
      question: input.question,
      candidates: input.candidates,
      eligibility: input.eligibility,
    });
    if (outcome.status === 'generated') {
      return { status: 'generated', output: outcome.output, checkpoint };
    }
    if (outcome.status === 'paused') {
      // AC-20: the instance checkpoint is preserved (this function wrote
      // nothing), deterministic primitives continue from `continuation`,
      // and no paid fallback was attempted (single eligible call or none).
      return {
        status: 'paused',
        reason: 'quota-exhausted',
        detail: outcome.detail,
        checkpoint,
        scripted: outcome.scripted,
        continuation,
      };
    }
    // No eligible candidate at all: the same pause shape, labelled scripted.
    const pick = pickEligible(input.candidates, input.eligibility);
    const quotaOnly = !pick.chosen && pick.quotaOnly;
    return {
      status: 'paused',
      reason: 'quota-exhausted',
      detail: quotaOnly
        ? quotaDetail('persona inference', 'model quota exhausted (limit-paused); scripted fallback applies')
        : quotaDetail('persona inference', 'no model is eligible under the effective spend policy; scripted fallback applies'),
      checkpoint,
      scripted: { label: 'scripted-persona', kind: 'persona', answers: outcome.answers },
      continuation,
    };
  }

  return { persona, mentor, mentorPausedAtCheckpoint };
}
