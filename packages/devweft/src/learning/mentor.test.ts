import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  HINT_LEVELS,
  MENTOR_OUTPUT_LABELS,
  createFakeMentorModel,
  createMentor,
  labelAsLearnerInput,
  labelAsToolResult,
  labelAsVerified,
  type MentorModel,
} from './index.ts';

// Task 2.3 (DW-026; ADR-021/029; design D5): the mentor contract with a
// no-inference fake — graduated hints in order, direct help on request, at
// most one suggested rewrite (the learner's own text is sent unless they
// pick the rewrite), and a closed label on every output. The mentor has no
// execution or approval authority: its output is a proposal only. No real
// model, no network, deterministic throughout.

test('hint ladder steps up one level at a time in the design order', async () => {
  const fake = createFakeMentorModel();
  const mentor = createMentor({ model: fake });

  const seen: string[] = [];
  for (let i = 0; i < HINT_LEVELS.length; i += 1) {
    const outcome = await mentor.hint('planning');
    assert.equal(outcome.status, 'ok');
    if (outcome.status === 'ok') {
      seen.push(outcome.output.level as string);
      assert.equal(outcome.output.label, 'ai-suggestion');
      assert.equal(outcome.output.kind, 'hint');
      assert.equal(outcome.output.chapterId, 'planning');
      assert.equal(outcome.output.proposalOnly, true);
      assert.ok(outcome.output.text.includes('planning'));
    }
  }
  assert.deepEqual(seen, [...HINT_LEVELS]);
  assert.deepEqual(
    fake.calls.map((c) => (c.type === 'hint' ? c.level : c.type)),
    [...HINT_LEVELS],
    'the fake answered each level exactly once, in order',
  );

  // The ladder holds at the top: further hints stay at walkthrough.
  const extra = await mentor.hint('planning');
  assert.equal(extra.status, 'ok');
  if (extra.status === 'ok') assert.equal(extra.output.level, 'walkthrough');
});

test('hint levels cannot be skipped except through direct help', async () => {
  const fake = createFakeMentorModel();
  const mentor = createMentor({ model: fake });

  const skipped = await mentor.hint('planning', { level: 'walkthrough' });
  assert.equal(skipped.status, 'refused');
  if (skipped.status === 'refused') {
    assert.equal(skipped.reason, 'hint-level-skipped');
    assert.match(skipped.detail, /direct help/i);
  }
  assert.equal(fake.calls.length, 0, 'a refused skip never reaches the model');

  // The refusal did not advance the ladder.
  const first = await mentor.hint('planning');
  assert.equal(first.status, 'ok');
  if (first.status === 'ok') assert.equal(first.output.level, 'question');

  // An explicit level at or below the current rung is a review, not a skip,
  // and does not move the ladder backwards.
  const review = await mentor.hint('planning', { level: 'question' });
  assert.equal(review.status, 'ok');
  const next = await mentor.hint('planning');
  assert.equal(next.status, 'ok');
  if (next.status === 'ok') assert.equal(next.output.level, 'concept');
});

test('direct help on request jumps straight to the walkthrough (spec scenario)', async () => {
  const fake = createFakeMentorModel();
  const mentor = createMentor({ model: fake });

  const outcome = await mentor.directHelp('planning');
  assert.equal(outcome.status, 'ok');
  if (outcome.status === 'ok') {
    assert.equal(outcome.output.kind, 'direct-help');
    assert.equal(outcome.output.level, 'walkthrough');
    assert.equal(outcome.output.label, 'ai-suggestion');
    assert.match(outcome.output.text, /walkthrough/i);
    assert.match(outcome.output.text, /planning/);
  }
  assert.equal(fake.calls.length, 1, 'direct help asks the model once, at the top rung');
  assert.deepEqual(fake.calls[0], { type: 'hint', chapterId: 'planning', level: 'walkthrough' });

  // The ladder is now at the top and stays there.
  const after = await mentor.hint('planning');
  assert.equal(after.status, 'ok');
  if (after.status === 'ok') assert.equal(after.output.level, 'walkthrough');
});

test('at most one rewrite is suggested, with its reason', async () => {
  const fake = createFakeMentorModel();
  const mentor = createMentor({ model: fake });

  const first = await mentor.suggestRewrite('planning', 'write  the   plan');
  assert.equal(first.status, 'ok');
  if (first.status === 'ok') {
    assert.ok(first.suggestion, 'a rewrite is suggested');
    assert.equal(first.suggestion.label, 'ai-suggestion');
    assert.equal(first.suggestion.kind, 'rewrite');
    assert.equal(first.suggestion.original, 'write  the   plan');
    assert.equal(first.suggestion.suggested, 'write the plan');
    assert.ok(first.suggestion.reason.length > 0, 'the suggestion carries its reason');
    assert.equal(first.suggestion.proposalOnly, true);
  }

  const second = await mentor.suggestRewrite('planning', 'also  fix   the tests');
  assert.equal(second.status, 'refused');
  if (second.status === 'refused') assert.equal(second.reason, 'rewrite-already-offered');
  assert.equal(
    fake.calls.filter((c) => c.type === 'rewrite').length,
    1,
    'the second offer never reaches the model',
  );

  // A different chapter has its own single rewrite.
  const other = await mentor.suggestRewrite('discovery', 'list  the   pains');
  assert.equal(other.status, 'ok');
  if (other.status === 'ok') assert.ok(other.suggestion);
});

test('a null rewrite suggestion does not consume the single rewrite', async () => {
  const fake = createFakeMentorModel();
  const mentor = createMentor({ model: fake });

  // Already-clean text: the fake suggests nothing.
  const none = await mentor.suggestRewrite('planning', 'write the plan');
  assert.equal(none.status, 'ok');
  if (none.status === 'ok') assert.equal(none.suggestion, null);

  const later = await mentor.suggestRewrite('planning', 'write  the   plan');
  assert.equal(later.status, 'ok');
  if (later.status === 'ok') assert.ok(later.suggestion, 'the one rewrite is still available');
});

test('the learner keeps their own wording unless they pick the rewrite (spec scenario)', async () => {
  const fake = createFakeMentorModel();
  const mentor = createMentor({ model: fake });

  const offered = await mentor.suggestRewrite('planning', 'write  the   plan');
  assert.equal(offered.status, 'ok');
  const suggestion = offered.status === 'ok' ? offered.suggestion : null;
  assert.ok(suggestion);

  assert.equal(
    mentor.resolveInstruction({ original: 'write  the   plan', suggestion, choice: 'original' }),
    'write  the   plan',
    'the original text is what reaches the worker',
  );
  assert.equal(
    mentor.resolveInstruction({ original: 'write  the   plan', suggestion, choice: 'rewrite' }),
    'write the plan',
    'only an explicit pick sends the rewrite',
  );
  assert.equal(
    mentor.resolveInstruction({ original: 'write  the   plan', suggestion: null, choice: 'rewrite' }),
    'write  the   plan',
    'picking a rewrite that does not exist falls back to the learner text, never invents',
  );
  assert.equal(
    mentor.resolveInstruction({
      original: 'write  the   plan',
      suggestion: { ...suggestion, original: 'someone else’s text' },
      choice: 'rewrite',
    }),
    'write  the   plan',
    'a suggestion for different text is never substituted',
  );
});

test('every output carries one of the four closed labels', async () => {
  const fake = createFakeMentorModel();
  const mentor = createMentor({ model: fake });

  const hint = await mentor.hint('planning');
  const help = await mentor.directHelp('planning');
  const rewrite = await mentor.suggestRewrite('planning', 'write  the   plan');
  const outputs = [
    hint.status === 'ok' ? hint.output : null,
    help.status === 'ok' ? help.output : null,
    rewrite.status === 'ok' ? rewrite.suggestion : null,
    labelAsVerified('openspec-valid passed', 'checks'),
    labelAsLearnerInput('write the plan'),
    labelAsToolResult('tests-pass: 12 passed', 'tests-pass'),
  ];
  for (const output of outputs) {
    assert.ok(output, 'output exists');
    assert.ok(
      (MENTOR_OUTPUT_LABELS as readonly string[]).includes(output.label),
      `label "${output.label}" is in the closed set`,
    );
  }
  assert.deepEqual(labelAsVerified('openspec-valid passed', 'checks'), {
    label: 'verified',
    kind: 'verified-fact',
    text: 'openspec-valid passed',
    source: 'checks',
  });
  assert.deepEqual(labelAsLearnerInput('write the plan'), {
    label: 'learner',
    kind: 'learner-input',
    text: 'write the plan',
  });
  assert.deepEqual(labelAsToolResult('tests-pass: 12 passed', 'tests-pass'), {
    label: 'tool-result',
    kind: 'tool-result',
    text: 'tests-pass: 12 passed',
    tool: 'tests-pass',
  });
});

test('the mentor has no execution or approval authority', async () => {
  const mentor = createMentor({ model: createFakeMentorModel() });
  for (const forbidden of ['execute', 'run', 'approve', 'dispatch', 'send']) {
    assert.equal(forbidden in mentor, false, `mentor exposes no ${forbidden}()`);
  }
  const outcome = await mentor.directHelp('planning');
  assert.equal(outcome.status, 'ok');
  if (outcome.status === 'ok') assert.equal(outcome.output.proposalOnly, true);
});

test('a model failure refuses fail-closed and does not advance the ladder', async () => {
  const fake = createFakeMentorModel({ failNextCalls: 1 });
  const mentor = createMentor({ model: fake });

  const failed = await mentor.hint('planning');
  assert.equal(failed.status, 'refused');
  if (failed.status === 'refused') assert.equal(failed.reason, 'model-unavailable');

  const retry = await mentor.hint('planning');
  assert.equal(retry.status, 'ok');
  if (retry.status === 'ok') {
    assert.equal(retry.output.level, 'question', 'the failed call consumed no rung');
  }
});

test('the fake is deterministic: identical inputs give identical outputs', async () => {
  const run = async () => {
    const mentor = createMentor({ model: createFakeMentorModel() });
    const hint = await mentor.hint('planning');
    const rewrite = await mentor.suggestRewrite('planning', 'write  the   plan');
    return { hint, rewrite };
  };
  assert.deepEqual(await run(), await run());
});

test('invalid inputs are refused, never coerced', async () => {
  const mentor = createMentor({ model: createFakeMentorModel() });
  await assert.rejects(() => mentor.hint(''), /chapter id/);
  await assert.rejects(() => mentor.hint('planning', { level: 'teleport' as never }), /unknown hint level/);
  await assert.rejects(() => mentor.suggestRewrite('planning', '   '), /instruction text/);
  assert.throws(
    () => mentor.resolveInstruction({ original: '  ', suggestion: null, choice: 'original' }),
    /instruction text/,
  );
});

test('resetting a chapter restarts its ladder and rewrite', async () => {
  const mentor = createMentor({ model: createFakeMentorModel() });
  assert.equal((await mentor.hint('planning')).status, 'ok');
  assert.equal((await mentor.suggestRewrite('planning', 'write  the   plan')).status, 'ok');

  mentor.resetChapter('planning');

  const hint = await mentor.hint('planning');
  assert.equal(hint.status, 'ok');
  if (hint.status === 'ok') assert.equal(hint.output.level, 'question');
  const rewrite = await mentor.suggestRewrite('planning', 'write  the   plan');
  assert.equal(rewrite.status, 'ok');
  if (rewrite.status === 'ok') assert.ok(rewrite.suggestion);
});

test('the mentor module makes no network calls and imports no network stack', () => {
  const source = readFileSync(join(process.cwd(), 'packages/devweft/src/learning/mentor.ts'), 'utf8');
  assert.doesNotMatch(source, /node:https?/, 'no HTTP client import');
  assert.doesNotMatch(source, /\bfetch\s*\(/, 'no fetch call');
  assert.doesNotMatch(source, /node:net/, 'no socket import');
});

// The seam itself: a hand-written stub model (not the shipped fake) drives
// the mentor identically, proving tests never need a real model.
test('any MentorModel stub drives the contract (no real model needed)', async () => {
  const calls: string[] = [];
  const stub: MentorModel = {
    async hint(input) {
      calls.push(`hint:${input.level}`);
      return `stub hint at ${input.level}`;
    },
    async rewrite(input) {
      calls.push('rewrite');
      return { text: input.text.trim(), reason: 'stub reason' };
    },
  };
  const mentor = createMentor({ model: stub });
  const outcome = await mentor.hint('planning');
  assert.equal(outcome.status, 'ok');
  if (outcome.status === 'ok') assert.equal(outcome.output.text, 'stub hint at question');
  assert.deepEqual(calls, ['hint:question']);
});
