// task-acceptance-gate 3.1: the advisory AI review, with a fake model call.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiReview, REVIEW_DIFF_MAX } from './review.ts';
import type { ReviewCall } from './review.ts';

const base = { title: 'T', objective: 'o', acceptance: 'a', diff: 'diff --git a/x b/x\n+1\n' };
const never: ReviewCall = async () => { throw new Error('must not be called'); };

test('free-only: no eligible reviewer model skips with the preview reason and calls nothing', async () => {
  const r = await aiReview({ ...base, model: null, skipReason: 'free-only policy: no free reviewer model', call: never });
  assert.deepEqual(r, { status: 'skipped', model: null, reason: 'free-only policy: no free reviewer model' });
});

test('empty diff is skipped', async () => {
  assert.equal((await aiReview({ ...base, diff: '  ', model: 'devweft/coding', skipReason: '', call: never })).status, 'skipped');
});

test('done: model text is kept; a large diff is capped and says so', async () => {
  let seen = '';
  const call: ReviewCall = async (model, _s, user) => { seen = user; assert.equal(model, 'devweft/coding'); return { ok: true, content: ' Looks good \n' }; };
  const r = await aiReview({ ...base, diff: 'x'.repeat(REVIEW_DIFF_MAX + 10), model: 'devweft/coding', skipReason: '', call });
  assert.deepEqual(r, { status: 'done', model: 'devweft/coding', text: 'Looks good' });
  assert.match(seen, /first 60000 characters of a larger diff/);
  assert.ok(seen.length < REVIEW_DIFF_MAX + 500);
});

test('failed call is recorded, not thrown', async () => {
  const r = await aiReview({ ...base, model: 'devweft/coding', skipReason: '', call: async () => ({ ok: false, message: 'router is not running' }) });
  assert.deepEqual(r, { status: 'failed', model: 'devweft/coding', reason: 'router is not running' });
});
