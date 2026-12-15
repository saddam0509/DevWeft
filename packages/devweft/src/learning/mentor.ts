// Mentor contract (DW-026/DW-021; ADR-021/029; learning-paths design D5,
// task 2.3): the mentor guides but never takes over. Hints step up a fixed
// ladder — question → concept → targeted hint → partial example →
// walkthrough — and a "show me" (direct help) jumps straight to the
// walkthrough. The mentor offers at most one suggested rewrite of the
// learner's instruction, with its reason; the learner's own text is what
// reaches the worker unless they explicitly pick the rewrite. Every output
// is labelled `ai-suggestion`, `verified`, `learner` or `tool-result`, and
// the mentor's output is a proposal only: it has no execution or approval
// authority (permission and cost checks stay with the controller).
//
// The model behind the mentor is an injected seam (`MentorModel`): serve
// supplies a real caller gated by `eligible()`; tests supply the
// no-inference fake below (or any hand-written stub), so the contract is
// proven with no real model, no network and deterministic output.

/** Hint ladder levels in stepping-up order (design D5). */
export const HINT_LEVELS = [
  'question',
  'concept',
  'targeted-hint',
  'partial-example',
  'walkthrough',
] as const;

export type HintLevel = (typeof HINT_LEVELS)[number];

const HINT_SET: ReadonlySet<string> = new Set<string>(HINT_LEVELS);

/** Closed output-label set (design D5; spec contract). */
export const MENTOR_OUTPUT_LABELS = ['ai-suggestion', 'verified', 'learner', 'tool-result'] as const;

export type MentorOutputLabel = (typeof MENTOR_OUTPUT_LABELS)[number];

/** One model-generated mentor output (a hint, direct help, or a rewrite). */
export interface MentorOutput {
  label: 'ai-suggestion';
  kind: 'hint' | 'direct-help' | 'rewrite';
  /** Present on the hint kinds; the ladder rung this output sits at. */
  level?: HintLevel;
  chapterId: string;
  text: string;
  /** Always `true`: the mentor proposes, never executes or approves. */
  proposalOnly: true;
}

/** The single suggested rewrite of a learner instruction, with its reason. */
export interface RewriteSuggestion {
  label: 'ai-suggestion';
  kind: 'rewrite';
  chapterId: string;
  /** The learner text the suggestion was made for. */
  original: string;
  suggested: string;
  reason: string;
  proposalOnly: true;
}

/** A verified fact (a check result the learner can re-run). */
export interface VerifiedFact {
  label: 'verified';
  kind: 'verified-fact';
  text: string;
  source: string;
}

/** The learner's own input, labelled as such when echoed back. */
export interface LearnerInput {
  label: 'learner';
  kind: 'learner-input';
  text: string;
}

/** A tool result, labelled with the tool that produced it. */
export interface ToolResult {
  label: 'tool-result';
  kind: 'tool-result';
  text: string;
  tool: string;
}

/** Why a mentor action was refused — closed set, stable for callers. */
export type MentorRefusalReason =
  | 'hint-level-skipped'
  | 'rewrite-already-offered'
  | 'model-unavailable';

export type MentorHintOutcome =
  | { status: 'ok'; output: MentorOutput }
  | { status: 'refused'; reason: MentorRefusalReason; detail: string };

export type MentorRewriteOutcome =
  | { status: 'ok'; suggestion: RewriteSuggestion | null }
  | { status: 'refused'; reason: MentorRefusalReason; detail: string };

/** The model seam behind the mentor. A real caller is eligibility-gated by
 *  serve (ADR-021); tests inject the fake or a stub. Returns generated text
 *  for a hint rung, or `{ text, reason }` / `null` for a rewrite. */
export interface MentorModel {
  hint(input: { chapterId: string; level: HintLevel }): Promise<string>;
  rewrite(input: { chapterId: string; text: string }): Promise<{ text: string; reason: string } | null>;
}

/** One recorded fake-model call, for test inspection. */
export type FakeMentorCall =
  | { type: 'hint'; chapterId: string; level: HintLevel }
  | { type: 'rewrite'; chapterId: string; text: string };

export interface FakeMentorModel extends MentorModel {
  readonly calls: FakeMentorCall[];
}

export interface FakeMentorOptions {
  /** Fail the next N calls (the calls are still recorded), to prove the
   *  mentor refuses fail-closed and consumes no ladder rung on failure. */
  failNextCalls?: number;
}

export interface Mentor {
  /** The next hint, one rung up the ladder from the last one served for
   *  this chapter. An explicit `level` above the next rung is refused
   *  (`hint-level-skipped`) — use `directHelp` to jump. */
  hint(chapterId: string, options?: { level?: HintLevel }): Promise<MentorHintOutcome>;
  /** Direct help on request: the walkthrough immediately, without stepping
   *  through the other levels (spec scenario). */
  directHelp(chapterId: string): Promise<MentorHintOutcome>;
  /** Offer the chapter's single rewrite suggestion, or `null` when the
   *  learner text needs none. A `null` does not consume the one rewrite. */
  suggestRewrite(chapterId: string, text: string): Promise<MentorRewriteOutcome>;
  /** The text that reaches the worker: the learner's own unless they pick
   *  the rewrite — and only a rewrite suggested for exactly that text. */
  resolveInstruction(input: {
    original: string;
    suggestion: RewriteSuggestion | null;
    choice: 'original' | 'rewrite';
  }): string;
  /** Restart a chapter's ladder and rewrite (e.g. on reopen). */
  resetChapter(chapterId: string): void;
}

const LEVEL_PHRASE: Record<HintLevel, string> = {
  question: 'ask yourself',
  concept: 'recall',
  'targeted-hint': 'check',
  'partial-example': 'try this shape',
  walkthrough: 'follow these steps',
};

function requireChapterId(chapterId: unknown): string {
  if (typeof chapterId !== 'string' || chapterId.trim() === '') {
    throw new Error('mentor actions need a chapter id');
  }
  return chapterId;
}

function requireInstructionText(text: unknown): string {
  if (typeof text !== 'string' || text.trim() === '') {
    throw new Error('mentor actions need instruction text');
  }
  return text;
}

function isHintLevel(value: unknown): value is HintLevel {
  return typeof value === 'string' && HINT_SET.has(value);
}

function modelRefusal(err: unknown): { status: 'refused'; reason: 'model-unavailable'; detail: string } {
  const message = err instanceof Error ? err.message : String(err);
  return {
    status: 'refused',
    reason: 'model-unavailable',
    detail: `the mentor model is unavailable (${message}); try again or use the scripted lesson text`,
  };
}

/** The no-inference fake mentor model: deterministic canned answers, every
 *  call recorded, no network and no inference. A rewrite collapses runs of
 *  whitespace (and suggests nothing when the text is already clean), so
 *  tests can assert the single-rewrite rule without a real model. */
export function createFakeMentorModel(options: FakeMentorOptions = {}): FakeMentorModel {
  const calls: FakeMentorCall[] = [];
  let failuresLeft = options.failNextCalls ?? 0;

  const record = (call: FakeMentorCall): void => {
    calls.push(call);
    if (failuresLeft > 0) {
      failuresLeft -= 1;
      throw new Error('fake mentor model unavailable');
    }
  };

  return {
    calls,
    async hint(input) {
      record({ type: 'hint', chapterId: input.chapterId, level: input.level });
      return `${LEVEL_PHRASE[input.level]} for ${input.chapterId} (${input.level})`;
    },
    async rewrite(input) {
      record({ type: 'rewrite', chapterId: input.chapterId, text: input.text });
      const suggested = input.text.replace(/\s+/g, ' ').trim();
      return suggested === input.text.trim()
        ? null
        : { text: suggested, reason: 'Collapse repeated whitespace for a clearer instruction' };
    },
  };
}

/** Build the mentor over an injected model seam. Per-chapter state (ladder
 *  rung, whether the one rewrite was offered) lives only in this object —
 *  nothing is stored, executed or approved here. */
export function createMentor(options: { model: MentorModel }): Mentor {
  const model = options.model;
  /** Next ladder index per chapter (0-based); absent = first hint. */
  const nextRung = new Map<string, number>();
  const rewriteOffered = new Set<string>();

  const rungTextOf = (chapterId: string): number => nextRung.get(chapterId) ?? 0;

  async function serveHint(chapterId: string, level: HintLevel, kind: 'hint' | 'direct-help'): Promise<MentorHintOutcome> {
    let text: string;
    try {
      text = await model.hint({ chapterId, level });
    } catch (err) {
      return modelRefusal(err);
    }
    nextRung.set(chapterId, Math.min(HINT_LEVELS.indexOf(level) + 1, HINT_LEVELS.length - 1));
    return {
      status: 'ok',
      output: {
        label: 'ai-suggestion',
        kind,
        level,
        chapterId,
        text,
        proposalOnly: true,
      },
    };
  }

  return {
    async hint(chapterId, hintOptions) {
      const id = requireChapterId(chapterId);
      const rung = rungTextOf(id);
      const nextLevel = HINT_LEVELS[rung] as HintLevel;
      if (hintOptions?.level !== undefined) {
        if (!isHintLevel(hintOptions.level)) {
          throw new Error(`unknown hint level "${String(hintOptions.level)}"`);
        }
        if (HINT_LEVELS.indexOf(hintOptions.level) > rung) {
          return {
            status: 'refused',
            reason: 'hint-level-skipped',
            detail: `hint levels step up one at a time; use direct help to jump to the walkthrough`,
          };
        }
        return serveHint(id, hintOptions.level, 'hint');
      }
      return serveHint(id, nextLevel, 'hint');
    },

    async directHelp(chapterId) {
      const id = requireChapterId(chapterId);
      return serveHint(id, 'walkthrough', 'direct-help');
    },

    async suggestRewrite(chapterId, text) {
      const id = requireChapterId(chapterId);
      const instruction = requireInstructionText(text);
      if (rewriteOffered.has(id)) {
        return {
          status: 'refused',
          reason: 'rewrite-already-offered',
          detail: `chapter "${id}" already has its one suggested rewrite; the learner's own text applies`,
        };
      }
      let result: { text: string; reason: string } | null;
      try {
        result = await model.rewrite({ chapterId: id, text: instruction });
      } catch (err) {
        return modelRefusal(err);
      }
      if (result === null || result.text.trim() === '') {
        return { status: 'ok', suggestion: null };
      }
      rewriteOffered.add(id);
      return {
        status: 'ok',
        suggestion: {
          label: 'ai-suggestion',
          kind: 'rewrite',
          chapterId: id,
          original: instruction,
          suggested: result.text,
          reason: result.reason,
          proposalOnly: true,
        },
      };
    },

    resolveInstruction(input) {
      const original = requireInstructionText(input.original);
      if (input.choice === 'rewrite' && input.suggestion !== null && input.suggestion.original === original) {
        return input.suggestion.suggested;
      }
      return original;
    },

    resetChapter(chapterId) {
      const id = requireChapterId(chapterId);
      nextRung.delete(id);
      rewriteOffered.delete(id);
    },
  };
}

/** Label a verified fact (design D5): a check outcome, never a suggestion. */
export function labelAsVerified(text: string, source: string): VerifiedFact {
  return { label: 'verified', kind: 'verified-fact', text, source };
}

/** Label the learner's own input when it is shown back. */
export function labelAsLearnerInput(text: string): LearnerInput {
  return { label: 'learner', kind: 'learner-input', text };
}

/** Label a tool result with the tool that produced it. */
export function labelAsToolResult(text: string, tool: string): ToolResult {
  return { label: 'tool-result', kind: 'tool-result', text, tool };
}
