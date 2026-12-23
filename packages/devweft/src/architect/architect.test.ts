import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  chooseArchitectModel,
  classifyTaskWeight,
  defaultArchitecture,
  detectStopSignal,
  parseResetTime,
  planArchitecture,
  validateArchitecture,
} from './index.ts';

// Saturday 19 December 2026, 09:00 local time. Every expectation below is
// derived from this fixed clock, so the tests are stable in any timezone.
const NOW = new Date(2026, 11, 19, 9, 0, 0).getTime();
const at = (h: number, m: number, day = 19): number => new Date(2026, 11, day, h, m, 0).getTime();

test('known provider limit lines are recognised, with the reset time', () => {
  const claude = detectStopSignal("You've hit your session limit · resets 3:45pm", { now: NOW });
  assert.equal(claude?.provider, 'claude');
  assert.equal(claude?.kind, 'quota-limit');
  assert.equal(claude?.window, 'session');
  assert.equal(claude?.resetsAt, at(15, 45));
  assert.equal(claude?.disguised, false);

  const claudeWait = detectStopSignal('Usage limit reached · limit resets 3:45pm', { now: NOW });
  assert.equal(claudeWait?.provider, 'claude');
  assert.equal(claudeWait?.disguised, true, 'a wait line is still a quota stop');
  assert.equal(claudeWait?.resetsAt, at(15, 45));

  const codex = detectStopSignal(
    'You’ve hit your usage limit. Upgrade to Pro (https://chatgpt.com/explore/pro), visit https://chatgpt.com/settings/usage to purchase more credits or try again at 3:42 PM.',
    { now: NOW },
  );
  assert.equal(codex?.provider, 'codex');
  assert.equal(codex?.disguised, true, 'the purchase offer is not a question to the user');
  assert.equal(codex?.resetsAt, at(15, 42));

  const antigravity = detectStopSignal(
    '⚠ Individual quota reached. Please upgrade your subscription to increase your limits. Resets in 143h57m55s.',
    { now: NOW },
  );
  assert.equal(antigravity?.provider, 'antigravity');
  assert.equal(antigravity?.disguised, true);
  assert.equal(antigravity?.resetsAt, NOW + ((143 * 60 + 57) * 60 + 55) * 1000);

  const cursor = detectStopSignal("You've hit your usage limit. Upgrade for more usage. Get more credits on higher plans.", { now: NOW });
  assert.equal(cursor?.provider, 'cursor');
  assert.equal(cursor?.disguised, true);
  assert.equal(cursor?.resetsAt, null);

  const grok = detectStopSignal("You've reached your Grok Bot usage limit. It resets in 2 days.", { now: NOW });
  assert.equal(grok?.provider, 'grok');
  assert.equal(grok?.window, 'unknown');
  assert.equal(grok?.resetsAt, NOW + 2 * 24 * 60 * 60 * 1000);
});

test('ordinary output and a real request for input never look like a limit', () => {
  assert.equal(detectStopSignal('The rate limiter test passes.', { now: NOW }), null);
  assert.equal(detectStopSignal('Which branch should I use? Please tell me.', { now: NOW }), null);
  assert.equal(detectStopSignal('', { now: NOW }), null);
});

test('reset time forms parse deterministically', () => {
  assert.equal(parseResetTime('3:45pm', NOW), at(15, 45));
  assert.equal(parseResetTime('3:45pm', at(18, 0)), at(15, 45, 20), 'a past clock time means tomorrow');
  assert.equal(parseResetTime('Dec 7th, 2026 10:03 AM', NOW), new Date(2026, 11, 7, 10, 3, 0).getTime());
  assert.equal(parseResetTime('Mon 12:00am', NOW), at(0, 0, 21), 'the next Monday');
  assert.equal(parseResetTime('143h57m55s', NOW), NOW + ((143 * 60 + 57) * 60 + 55) * 1000);
  assert.equal(parseResetTime('no time here', NOW), null);
});

test('task weight follows explainable signals, not the selected model', () => {
  const typo = classifyTaskWeight({ objective: 'Fix typo in README' });
  assert.equal(typo.weight, 'trivial');
  assert.ok(typo.reasons.length > 0);

  const routine = classifyTaskWeight({ objective: 'Add the export command to the store CLI' });
  assert.notEqual(routine.weight, 'heavy');

  const heavy = classifyTaskWeight({
    objective: 'Security review of the auth migration and protocol compatibility',
    acceptanceCriteria: Array.from({ length: 9 }, (_, i) => `- check ${i}`).join('\n'),
    labels: ['security'],
  });
  assert.equal(heavy.weight, 'critical');
});

test('the default architecture is valid and names Claude primary, Codex backup, a free worker', () => {
  const config = defaultArchitecture();
  assert.deepEqual(validateArchitecture(config), []);
  assert.equal(config.architect.primary, 'claude-code');
  assert.deepEqual(config.architect.backups, ['codex']);
  assert.deepEqual(config.workers, ['opencode-free']);
  // An invalid config is named, and never silently accepted.
  assert.deepEqual(validateArchitecture({ version: 1 }), [
    'architecture tiers must be a non-empty array',
    'architecture architect must be an object',
    'architecture workers must be an array',
    'architecture reviewers must be an array',
    'architecture weights must be an object',
  ]);
});

test('the primary architect uses the light step for easy work and the deep step for hard work', () => {
  const config = defaultArchitecture();
  const available = config.tiers.flatMap((tier) => [tier.ladder.light, tier.ladder.standard, tier.ladder.deep]);

  const easy = planArchitecture(config, 'trivial', { now: NOW, availableModels: available });
  assert.equal(easy.activeArchitect?.tierId, 'claude-code');
  assert.equal(easy.activeArchitect?.model, 'anthropic/claude-haiku-4-5');
  assert.equal(easy.step, 'light');

  const hard = planArchitecture(config, 'heavy', { now: NOW, availableModels: available });
  assert.equal(hard.activeArchitect?.model, 'anthropic/claude-opus-4-5');
  assert.equal(hard.step, 'deep');
  assert.equal(hard.reviewer?.tierId, 'claude-code');
  assert.equal(hard.workers[0]?.model, 'omniroute/coding-free-fallback');
});

test('a limit-paused architect hands over to the backup, then comes back by itself', () => {
  const config = defaultArchitecture();
  const available = config.tiers.flatMap((tier) => [tier.ladder.light, tier.ladder.standard, tier.ladder.deep]);
  const pausedUntil = NOW + 3 * 60 * 60 * 1000;

  const failing = planArchitecture(config, 'heavy', {
    now: NOW,
    availableModels: available,
    pauses: [{ provider: 'anthropic', pausedUntil }],
  });
  assert.equal(failing.activeArchitect?.tierId, 'codex');
  assert.equal(failing.activeArchitect?.model, 'openai/gpt-5.5-codex');
  assert.equal(failing.onBackup, true);
  assert.equal(failing.handbackAt, pausedUntil);
  assert.match(failing.note, /hands architecture back/);
  assert.match(failing.note, new RegExp(new Date(pausedUntil).toISOString().slice(0, 13)));

  const returned = planArchitecture(config, 'heavy', {
    now: pausedUntil + 1,
    availableModels: available,
    pauses: [{ provider: 'anthropic', pausedUntil }],
  });
  assert.equal(returned.activeArchitect?.tierId, 'claude-code', 'the primary takes the role back');
  assert.equal(returned.handbackAt, null);
  assert.equal(returned.onBackup, false);
});

test('when every listed backup is paused too, the note names it instead of saying none is listed', () => {
  const config = defaultArchitecture();
  const available = config.tiers.flatMap((tier) => [tier.ladder.light, tier.ladder.standard, tier.ladder.deep]);
  const primaryUntil = NOW + 3 * 60 * 60 * 1000;
  const backupUntil = NOW + 60 * 60 * 1000;
  const plan = planArchitecture(config, 'heavy', {
    now: NOW,
    availableModels: available,
    pauses: [{ provider: 'anthropic', pausedUntil: primaryUntil }, { provider: 'openai', pausedUntil: backupUntil }],
  });
  assert.equal(plan.activeArchitect, null);
  assert.doesNotMatch(plan.note, /no backup model is listed/i);
  assert.match(plan.note, /backup codex is limit-paused until/);
  assert.match(plan.note, new RegExp(new Date(backupUntil).toISOString().slice(0, 13)));
});

test('an architecture task takes the active architect and the weight step, with an automatic hand-back', () => {
  const config = defaultArchitecture();
  const available = config.tiers.flatMap((tier) => [tier.ladder.light, tier.ladder.standard, tier.ladder.deep]);
  const pausedUntil = NOW + 60 * 60 * 1000;

  const primary = chooseArchitectModel(config, { objective: 'Fix typo in README' }, {
    now: NOW,
    availableModels: available,
  });
  assert.equal(primary?.tierId, 'claude-code');
  assert.equal(primary?.model, 'anthropic/claude-haiku-4-5', 'a typo uses the light step');
  assert.equal(primary?.weight, 'trivial');
  assert.equal(primary?.onBackup, false);
  assert.equal(primary?.handbackAt, null);

  const backup = chooseArchitectModel(config, { objective: 'Fix typo in README' }, {
    now: NOW,
    availableModels: available,
    pauses: [{ provider: 'anthropic', pausedUntil }],
  });
  assert.equal(backup?.tierId, 'codex');
  assert.equal(backup?.model, 'openai/gpt-5.5-mini');
  assert.equal(backup?.onBackup, true);
  assert.equal(backup?.handbackAt, pausedUntil);

  const back = chooseArchitectModel(config, { objective: 'Fix typo in README' }, {
    now: pausedUntil + 1,
    availableModels: available,
    pauses: [{ provider: 'anthropic', pausedUntil }],
  });
  assert.equal(back?.tierId, 'claude-code', 'the primary returns after the pause ends');
  assert.equal(back?.handbackAt, null);

  const none = chooseArchitectModel(config, { objective: 'Fix typo in README' }, {
    now: NOW,
    availableModels: [],
  });
  assert.equal(none, null, 'no listed architect model means no launch');
});

test('a model that is not listed is never chosen; the plan says so instead', () => {
  const config = defaultArchitecture();
  const none = planArchitecture(config, 'standard', { now: NOW, availableModels: [] });
  assert.equal(none.activeArchitect, null);
  assert.match(none.note, /No architect model is listed/);

  // Free workers only: the architect role has nothing, so no made-up model.
  const workersOnly = planArchitecture(config, 'standard', {
    now: NOW,
    availableModels: ['omniroute/coding-free-fallback'],
  });
  assert.equal(workersOnly.activeArchitect, null);
  assert.equal(workersOnly.workers[0]?.available, true);
});

test('ORC-05: free-route 429 lines are rate-limit stops; code mentioning rate limits is not', () => {
  const live = detectStopSignal('{"type":"retry","error":{"type":"provider.rate-limit","message":"[429]: You exceeded your current quota"}}', { now: NOW });
  assert.ok(live, 'live OpenCode retry line recognised');
  assert.equal(live.resetsAt, null, 'no reset named');
  const plain = detectStopSignal('provider.rate-limit omniroute [429]: You exceeded your current quota, please check your plan', { now: NOW });
  assert.equal(plain?.provider, 'opencode');
  assert.equal(plain?.kind, 'quota-limit');
  assert.equal(detectStopSignal('{"error":{"code":"rate_limit_exceeded","message":"slow down"}}', { now: NOW })?.kind, 'rate-limit');
  const withReset = detectStopSignal('{"type":"retry","error":{"type":"provider.rate-limit","message":"[429]: You exceeded your current quota, please check your plan. (reset after 26s)","status":429}}', { now: NOW });
  assert.equal(withReset?.resetsAt, NOW + 26_000, 'gateway reset-after seconds honoured');
  assert.equal(detectStopSignal('{"statusCode": 429, "body": "Too Many Requests"}', { now: NOW })?.kind, 'rate-limit');
  assert.equal(detectStopSignal('const RATE_LIMIT_CODE = 429; // handle rate_limit_exceeded', { now: NOW }), null);
  assert.equal(detectStopSignal('{"text":"if (res.body.includes(\\"type\\":\\"rate_limit_exceeded\\"))"}', { now: NOW }), null, 'escaped JSON inside tool output is ignored');
});

test('ORC-05: agent prose and tool results never pause; only a provider error envelope does', () => {
  for (const line of [
    '{"type":"tool_use","part":{"tool":"bash","state":{"output":"You exceeded your current quota"}}}',
    '{"type":"text","part":{"text":"The API says rate limit exceeded, so I added a retry."}}',
    '{"type":"tool_use","part":{"tool":"webfetch","state":{"metadata":{"status":429}}}}',
    '{"type":"text","part":{"text":"You exceeded your current quota (truncated',
  ]) assert.equal(detectStopSignal(line, { now: NOW }), null, line);
  const envelope = '{"type":"error","timestamp":1,"sessionID":"s","error":{"name":"APIError","data":{"message":"Too Many Requests","statusCode":429}}}';
  assert.equal(detectStopSignal(envelope, { now: NOW })?.kind, 'rate-limit');
});
