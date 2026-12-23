import { test } from 'node:test';
import assert from 'node:assert/strict';
import { humanizeAgentLine } from './logs.ts';

// ORC-16: `devweft logs --task` reads like a conversation, not raw envelopes.
test('ORC-16: OpenCode JSON envelopes render as agent text, tool calls and retries; bookkeeping hidden', () => {
  assert.equal(humanizeAgentLine('{"type":"step_start","part":{}}'), null);
  assert.equal(humanizeAgentLine('{"type":"text","part":{"type":"text","text":"Done."}}'), 'agent: Done.');
  assert.equal(humanizeAgentLine('{"type":"tool_use","part":{"tool":"read","state":{"status":"completed","input":{"path":"a.ts"}}}}'), 'tool read {"path":"a.ts"} [completed]');
  assert.equal(humanizeAgentLine('{"type":"retry","error":{"type":"provider.rate-limit","message":"[429]: quota"}}'), 'retry: provider.rate-limit [429]: quota');
  assert.equal(humanizeAgentLine('plain text line'), 'plain text line');
  assert.equal(humanizeAgentLine('{not json'), '{not json');
});
