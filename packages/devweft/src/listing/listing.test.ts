import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOpenCodeListing, parseModelLines } from './index.ts';
import type { ListingRunResult, ListingRunner } from './index.ts';

// M2-08a task 1.2: listing port plus OpenCode adapter with an injected
// runner. Tests never run the real `opencode` binary.

function runnerReturning(result: ListingRunResult): ListingRunner {
  return async () => result;
}

test('lines are parsed: one provider/model per line, other lines ignored', async () => {
  const listing = createOpenCodeListing({
    runner: runnerReturning({
      status: 0,
      stdout: 'acme/model-a\nacme/model-b\n\nsome banner text\nglobex/tier-model\nacme/model-a\n',
      stderr: '',
    }),
  });
  const result = await listing();
  assert.deepEqual(result, {
    models: ['acme/model-a', 'acme/model-b', 'globex/tier-model'],
    source: 'runner',
  });
});

test('parseModelLines keeps only provider/model lines', () => {
  assert.deepEqual(parseModelLines('/leading\ntrailing/\nno-slash\na b/c\n spaced/model \n'), ['spaced/model']);
});

test('timeout gives an error result (scenario: Listing source failure lists nothing)', async () => {
  const listing = createOpenCodeListing({
    runner: runnerReturning({ status: 124, stdout: '', stderr: 'timeout after 10000ms' }),
  });
  const result = await listing();
  assert.ok('error' in result);
  assert.match(result.error, /failed|timeout/);
});

test('non-zero exit gives an error result (scenario: Listing source failure lists nothing)', async () => {
  const listing = createOpenCodeListing({
    runner: runnerReturning({ status: 2, stdout: '', stderr: 'boom' }),
  });
  const result = await listing();
  assert.deepEqual(result, { error: 'opencode listing failed (exit 2)' });
});

test('malformed output gives an error result (scenario: Listing source failure lists nothing)', async () => {
  const listing = createOpenCodeListing({
    runner: runnerReturning({ status: 0, stdout: 'not a model line at all\nanother prose line\n', stderr: '' }),
  });
  const result = await listing();
  assert.ok('error' in result);
  assert.match(result.error, /malformed/);
});

test('default runner timeout allows a slow first listing (30 s, not 10 s)', async () => {
  let seen: number | undefined;
  const listing = createOpenCodeListing({
    runner: async (_binary, _args, options) => {
      seen = options?.timeoutMs;
      return { status: 0, stdout: 'acme/model-a\n', stderr: '' };
    },
  });
  const result = await listing();
  assert.equal(seen, 30_000);
  assert.deepEqual(result, { models: ['acme/model-a'], source: 'runner' });
});

test('runner throwing gives an error result, not a rejection', async () => {
  const listing = createOpenCodeListing({
    runner: async () => {
      throw new Error('spawn ENOENT');
    },
  });
  const result = await listing();
  assert.ok('error' in result);
});
