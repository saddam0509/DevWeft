import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  REGISTERED_CHECKS,
  runRegisteredCheck,
  runRegisteredChecks,
  type CheckRunContext,
  type RegisteredCheckParams,
} from './index.ts';
// Task 1.2 (DW-026; ADR-028): the registered check engines. Every check runs
// only through injected seams — stubbed command runner (git/openspec/tests),
// stubbed fs probe and stubbed HTTP fetcher — so no test here touches real
// git, the real filesystem or the network. Unknown checks and bad params
// fail closed with the reason; a result always says what was checked and
// why it failed.

const PROJECT = '/learner/project';
const SHA = '0123456789abcdef0123456789abcdef01234567';

interface RecordedCall { file: string; args: string[]; cwd: string; timeoutMs: number }

/** A context whose seams all say "pass"; tests override one seam at a time. */
function passingContext(overrides: Partial<CheckRunContext> = {}): { ctx: CheckRunContext; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const ctx: CheckRunContext = {
    projectDir: PROJECT,
    runCommand: (file, args, options) => {
      calls.push({ file, args, cwd: options.cwd, timeoutMs: options.timeoutMs });
      return { status: 0, stdout: `${SHA}\n`, stderr: '' };
    },
    exists: () => true,
    fetchUrl: async () => ({ status: 200 }),
    ...overrides,
  };
  return { ctx, calls };
}

const ALL_PARAMS: RegisteredCheckParams = {
  change: 'add-complaints',
  path: 'docs/plan.md',
  url: 'http://localhost:5173/',
  testCommand: ['npm', 'test'],
  confirmed: true,
};

test('every registered check passes when its stubbed seam says so', async () => {
  for (const check of REGISTERED_CHECKS) {
    const { ctx } = passingContext();
    const result = await runRegisteredCheck(check, ALL_PARAMS, ctx);
    assert.equal(result.check, check);
    assert.equal(result.passed, true, `${check}: ${result.detail}`);
    assert.equal(result.reason, null);
  }
});

test('unknown check id fails closed and never reaches a seam', async () => {
  const { ctx, calls } = passingContext();
  const result = await runRegisteredCheck('run-shell', ALL_PARAMS, ctx);
  assert.equal(result.passed, false);
  assert.equal(result.reason, 'unknown-check');
  assert.equal(calls.length, 0, 'no command ran for an unregistered check');
});

test('aggregate over an empty check list fails closed', async () => {
  const { ctx } = passingContext();
  const outcome = await runRegisteredChecks([], ALL_PARAMS, ctx);
  assert.equal(outcome.passed, false);
  assert.deepEqual(outcome.results, []);
});

test('aggregate passes only when every check passes, and reports each result', async () => {
  const { ctx } = passingContext({ exists: () => false });
  const outcome = await runRegisteredChecks(['git-has-commit', 'file-exists', 'learner-confirms'], ALL_PARAMS, ctx);
  assert.equal(outcome.passed, false);
  assert.deepEqual(outcome.results.map((r) => [r.check, r.passed]), [
    ['git-has-commit', true],
    ['file-exists', false],
    ['learner-confirms', true],
  ]);
});

test('missing project directory fails closed for every check', async () => {
  const { ctx } = passingContext({ projectDir: '' });
  const result = await runRegisteredCheck('git-has-commit', ALL_PARAMS, ctx);
  assert.equal(result.passed, false);
  assert.equal(result.reason, 'invalid-param');
});

// --- openspec-valid --------------------------------------------------------

test('openspec-valid runs openspec validate <change> --strict in the project', async () => {
  const { ctx, calls } = passingContext();
  const result = await runRegisteredCheck('openspec-valid', ALL_PARAMS, ctx);
  assert.equal(result.passed, true);
  assert.deepEqual(calls, [{
    file: 'openspec',
    args: ['validate', 'add-complaints', '--strict'],
    cwd: PROJECT,
    timeoutMs: calls[0]?.timeoutMs ?? -1,
  }]);
});

test('openspec-valid failure shows the validator messages', async () => {
  const { ctx } = passingContext({
    runCommand: () => ({ status: 1, stdout: '', stderr: 'change add-complaints has an error: Title is required' }),
  });
  const result = await runRegisteredCheck('openspec-valid', ALL_PARAMS, ctx);
  assert.equal(result.passed, false);
  assert.equal(result.reason, 'validation-failed');
  assert.match(result.detail, /Title is required/);
});

test('openspec-valid rejects a missing or unsafe change name without running anything', async () => {
  for (const change of [undefined, '', '--force', '../escape', 'a/b', 'a b'] as const) {
    const { ctx, calls } = passingContext();
    const result = await runRegisteredCheck('openspec-valid', { ...ALL_PARAMS, change }, ctx);
    assert.equal(result.passed, false, String(change));
    assert.equal(calls.length, 0, `no command ran for change=${String(change)}`);
  }
});

// --- git checks --------------------------------------------------------------

test('git-has-commit passes on a HEAD sha and fails on an empty repository', async () => {
  const ok = passingContext();
  const pass = await runRegisteredCheck('git-has-commit', ALL_PARAMS, ok.ctx);
  assert.equal(pass.passed, true);
  assert.deepEqual(ok.calls[0]?.args, ['-C', PROJECT, 'rev-parse', '--verify', 'HEAD']);

  const empty = passingContext({
    runCommand: () => ({ status: 128, stdout: '', stderr: 'fatal: Not a valid object name HEAD' }),
  });
  const fail = await runRegisteredCheck('git-has-commit', ALL_PARAMS, empty.ctx);
  assert.equal(fail.passed, false);
  assert.equal(fail.reason, 'no-commit');
  assert.match(fail.detail, /HEAD/);

  const bogus = passingContext({ runCommand: () => ({ status: 0, stdout: 'not-a-sha\n', stderr: '' }) });
  const bogusResult = await runRegisteredCheck('git-has-commit', ALL_PARAMS, bogus.ctx);
  assert.equal(bogusResult.passed, false);
  assert.equal(bogusResult.reason, 'no-commit');
});

test('git command runner errors fail closed as runner-error', async () => {
  const { ctx } = passingContext({
    runCommand: () => { throw new Error('spawn git ENOENT'); },
  });
  const result = await runRegisteredCheck('git-has-commit', ALL_PARAMS, ctx);
  assert.equal(result.passed, false);
  assert.equal(result.reason, 'runner-error');
  assert.match(result.detail, /ENOENT/);
});

test('git-remote-has-commit passes on an ls-remote sha and fails when the remote is empty', async () => {
  const ok = passingContext({
    runCommand: () => ({ status: 0, stdout: `${SHA}\tHEAD\n`, stderr: '' }),
  });
  const pass = await runRegisteredCheck('git-remote-has-commit', ALL_PARAMS, ok.ctx);
  assert.equal(pass.passed, true);

  const empty = passingContext({ runCommand: () => ({ status: 0, stdout: '', stderr: '' }) });
  const fail = await runRegisteredCheck('git-remote-has-commit', ALL_PARAMS, empty.ctx);
  assert.equal(fail.passed, false);
  assert.equal(fail.reason, 'no-remote-commit');
});

test('git-remote-has-commit honours a named remote and rejects unsafe remote names', async () => {
  const { ctx, calls } = passingContext();
  const pass = await runRegisteredCheck('git-remote-has-commit', { ...ALL_PARAMS, remote: 'upstream' }, ctx);
  assert.equal(pass.passed, true);
  assert.deepEqual(calls[0]?.args, ['-C', PROJECT, 'ls-remote', 'upstream', 'HEAD']);

  for (const remote of ['-oProxyCommand=evil', 'origin; rm -rf /', 'a b', '']) {
    const bad = passingContext();
    const result = await runRegisteredCheck('git-remote-has-commit', { ...ALL_PARAMS, remote }, bad.ctx);
    assert.equal(result.passed, false, remote);
    assert.equal(bad.calls.length, 0, `no command ran for remote=${remote}`);
  }
});

// --- tests-pass --------------------------------------------------------------

test('tests-pass runs the caller-given argv in the project and passes on exit 0', async () => {
  const { ctx, calls } = passingContext();
  const result = await runRegisteredCheck('tests-pass', ALL_PARAMS, ctx);
  assert.equal(result.passed, true);
  assert.equal(calls[0]?.file, 'npm');
  assert.deepEqual(calls[0]?.args, ['test']);
  assert.equal(calls[0]?.cwd, PROJECT);
});

test('tests-pass failure shows the test output tail', async () => {
  const { ctx } = passingContext({
    runCommand: () => ({ status: 1, stdout: 'pass 3\nfail 1\n', stderr: 'AssertionError: expected 1 got 2' }),
  });
  const result = await runRegisteredCheck('tests-pass', ALL_PARAMS, ctx);
  assert.equal(result.passed, false);
  assert.equal(result.reason, 'tests-failed');
  assert.match(result.detail, /AssertionError/);
});

test('tests-pass without a test command argv fails closed', async () => {
  for (const testCommand of [undefined, [], [''], ['a b']] as const) {
    const { ctx, calls } = passingContext();
    const result = await runRegisteredCheck('tests-pass', { ...ALL_PARAMS, testCommand: testCommand as string[] | undefined }, ctx);
    assert.equal(result.passed, false, JSON.stringify(testCommand));
    assert.equal(result.reason, 'missing-param');
    assert.equal(calls.length, 0);
  }
});

// --- file-exists ---------------------------------------------------------------

test('file-exists passes only when the project-relative file probe finds a file', async () => {
  const seen: string[] = [];
  const ok = passingContext({ exists: (abs) => { seen.push(abs); return true; } });
  const pass = await runRegisteredCheck('file-exists', ALL_PARAMS, ok.ctx);
  assert.equal(pass.passed, true);
  assert.deepEqual(seen, [`${PROJECT}/docs/plan.md`]);

  const missing = passingContext({ exists: () => false });
  const fail = await runRegisteredCheck('file-exists', ALL_PARAMS, missing.ctx);
  assert.equal(fail.passed, false);
  assert.equal(fail.reason, 'not-a-file');
  assert.match(fail.detail, /docs\/plan\.md/);
});

test('file-exists refuses paths escaping the project without probing', async () => {
  for (const path of ['../outside.md', 'docs/../../outside.md', '/etc/passwd', '..\\outside.md']) {
    let probed = false;
    const { ctx } = passingContext({ exists: () => { probed = true; return true; } });
    const result = await runRegisteredCheck('file-exists', { ...ALL_PARAMS, path }, ctx);
    assert.equal(result.passed, false, path);
    assert.equal(result.reason, 'path-escape', path);
    assert.equal(probed, false, `no probe for ${path}`);
  }
});

test('file-exists without a path param fails closed', async () => {
  const { ctx } = passingContext();
  const result = await runRegisteredCheck('file-exists', { ...ALL_PARAMS, path: undefined }, ctx);
  assert.equal(result.passed, false);
  assert.equal(result.reason, 'missing-param');
});

// --- url-responds ------------------------------------------------------------

test('url-responds passes on 2xx/3xx and fails on 4xx/5xx with the status shown', async () => {
  for (const status of [200, 204, 301]) {
    const { ctx } = passingContext({ fetchUrl: async () => ({ status }) });
    const result = await runRegisteredCheck('url-responds', ALL_PARAMS, ctx);
    assert.equal(result.passed, true, `status ${status}`);
  }
  for (const status of [404, 500]) {
    const { ctx } = passingContext({ fetchUrl: async () => ({ status }) });
    const result = await runRegisteredCheck('url-responds', ALL_PARAMS, ctx);
    assert.equal(result.passed, false, `status ${status}`);
    assert.equal(result.reason, 'url-bad-status');
    assert.match(result.detail, new RegExp(String(status)));
  }
});

test('url-responds passes the URL and timeout to the injected fetcher', async () => {
  const seen: Array<[string, number]> = [];
  const { ctx } = passingContext({
    fetchUrl: async (url, options) => { seen.push([url, options.timeoutMs]); return { status: 200 }; },
  });
  const result = await runRegisteredCheck('url-responds', ALL_PARAMS, ctx);
  assert.equal(result.passed, true);
  assert.equal(seen[0]?.[0], 'http://localhost:5173/');
  assert.ok((seen[0]?.[1] ?? 0) > 0, 'fetcher receives a positive timeout');
});

test('url-responds unreachable and invalid URLs fail closed', async () => {
  const down = passingContext({
    fetchUrl: async () => { throw new Error('fetch failed: connect ECONNREFUSED'); },
  });
  const unreachable = await runRegisteredCheck('url-responds', ALL_PARAMS, down.ctx);
  assert.equal(unreachable.passed, false);
  assert.equal(unreachable.reason, 'url-unreachable');
  assert.match(unreachable.detail, /ECONNREFUSED/);

  for (const url of [undefined, 'not a url', 'ftp://example.com/', 'http://user:pass@example.com/']) {
    const { ctx } = passingContext();
    const result = await runRegisteredCheck('url-responds', { ...ALL_PARAMS, url }, ctx);
    assert.equal(result.passed, false, String(url));
  }
});

// --- learner-confirms ----------------------------------------------------------

test('learner-confirms passes only on an explicit learner confirmation', async () => {
  const yes = passingContext();
  assert.equal((await runRegisteredCheck('learner-confirms', ALL_PARAMS, yes.ctx)).passed, true);

  for (const confirmed of [false, undefined] as const) {
    const { ctx } = passingContext();
    const result = await runRegisteredCheck('learner-confirms', { ...ALL_PARAMS, confirmed }, ctx);
    assert.equal(result.passed, false);
    assert.equal(result.reason, 'not-confirmed');
  }
});
