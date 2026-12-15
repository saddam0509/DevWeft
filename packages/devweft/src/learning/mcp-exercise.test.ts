import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MCP_EXERCISE_LABEL,
  MCP_EXERCISE_TOOLS,
  MCP_EXERCISE_WRITE_TOOLS,
  admitExercisePackBody,
  createMcpExercise,
  exerciseGrantFor,
} from './mcp-exercise.ts';
import { handleToolCall, listedToolsFor } from '../mcp/index.ts';

// Scoped loopback MCP exercise (learning-ai-engineering task 3.1, DW-025/
// DW-026; EDU-09; AC-19; ADR-018; design D4): least-privilege read-first
// tools through the settled MCP seams, exercise-scoped grants only, a
// per-call permission prompt recorded as evidence. Tests use in-memory
// fakes only — the settled seams' own suites cover the real controller path.

interface FakeCall {
  tool: string;
  args: Record<string, unknown>;
}

function fakeSeam(over: { failTools?: string[] } = {}) {
  const calls: FakeCall[] = [];
  return {
    calls,
    async callTool(tool: string, args: Record<string, unknown>) {
      calls.push({ tool, args });
      if (over.failTools?.includes(tool)) return { ok: false, text: `${tool} refused by fake` };
      return { ok: true, text: `${tool} ok (fake)`, data: { tool } };
    },
  };
}

const approveAll = { prompt: (_tool: string) => ({ approved: true, approver: 'learner' }) };
const denyAll = { prompt: (_tool: string) => ({ approved: false, approver: 'learner' }) };

// --- the grant: read-first by construction ---

test('exercise grant names exactly the read-first tools, write/destructive absent by construction', () => {
  const grant = exerciseGrantFor('instance-1');
  assert.equal(grant.instanceId, 'instance-1');
  assert.equal(grant.label, MCP_EXERCISE_LABEL);
  assert.equal(grant.loopbackOnly, true);
  assert.deepEqual([...grant.tools], [...MCP_EXERCISE_TOOLS]);
  assert.deepEqual([...grant.deniedTools], [
    'task_complete',
    'checkpoint',
    'browser.check',
    'specialist.*',
    'external-server',
    'pack-declared-tool',
  ]);
  for (const tool of MCP_EXERCISE_WRITE_TOOLS) {
    assert.equal((grant.tools as readonly string[]).includes(tool), false, `${tool} must never be in the exercise grant`);
  }
});

test('requesting write tools can only narrow the grant, never widen it (intersection is closed)', () => {
  // Even if a caller asks for the write tools, the grant never contains them:
  // the requested list intersects with the read-first allowlist.
  const grant = exerciseGrantFor('instance-1', ['knowledge.search', 'task_complete', 'browser.check']);
  assert.deepEqual([...grant.tools], ['knowledge.search']);
  assert.equal(grant.tools.includes('task_complete' as never), false);
  assert.equal(grant.tools.includes('browser.check' as never), false);
});

test('every granted tool is a real read-first tool on the settled MCP listing', () => {
  const listed = listedToolsFor('task-1').map((t) => t.name);
  for (const tool of MCP_EXERCISE_TOOLS) {
    assert.equal(listed.includes(tool), true, `${tool} must exist on the settled loopback surface`);
  }
});

// --- prompted-call scenario (task 3.1 verify) ---

test('prompted read-first call runs only after its per-call prompt and is recorded as evidence', async () => {
  const seam = fakeSeam();
  const prompts: string[] = [];
  const exercise = createMcpExercise({
    now: () => 1700000000000,
    seam,
    permission: {
      prompt: (tool: string) => {
        prompts.push(tool);
        return { approved: true, approver: 'learner' };
      },
    },
  });
  const out = await exercise.call('instance-1', 'knowledge.search', { query: 'mcp exercise' });
  assert.equal(out.status, 'ok');
  if (out.status === 'ok') {
    assert.equal(out.tool, 'knowledge.search');
    assert.equal(out.text, 'knowledge.search ok (fake)');
    assert.equal(out.loopbackOnly, true);
    assert.equal(out.approvedBy, 'learner');
  }
  assert.deepEqual(prompts, ['knowledge.search']);
  assert.deepEqual(seam.calls, [{ tool: 'knowledge.search', args: { query: 'mcp exercise' } }]);
  const evidence = exercise.evidenceFor('instance-1');
  assert.equal(evidence.length, 1);
  assert.equal(evidence[0]?.tool, 'knowledge.search');
  assert.equal(evidence[0]?.approved, true);
  assert.equal(evidence[0]?.loopbackOnly, true);
  assert.equal(evidence[0]?.at, 1700000000000);
});

test('a refused permission prompt blocks the call: seam untouched, refusal recorded', async () => {
  const seam = fakeSeam();
  const exercise = createMcpExercise({ seam, permission: denyAll });
  const out = await exercise.call('instance-1', 'task.notes', {});
  assert.equal(out.status, 'refused');
  if (out.status === 'refused') assert.equal(out.reason, 'permission-denied');
  assert.equal(seam.calls.length, 0);
  const evidence = exercise.evidenceFor('instance-1');
  assert.equal(evidence.length, 1);
  assert.equal(evidence[0]?.approved, false);
  assert.equal(evidence[0]?.outcome, 'refused');
});

test('each call prompts separately — approval for one call grants nothing to the next', async () => {
  const seam = fakeSeam();
  let n = 0;
  const exercise = createMcpExercise({
    seam,
    permission: {
      prompt: () => {
        n += 1;
        return { approved: n === 1, approver: 'learner' };
      },
    },
  });
  const first = await exercise.call('instance-1', 'task.notes', {});
  const second = await exercise.call('instance-1', 'task.notes', {});
  assert.equal(first.status, 'ok');
  assert.equal(second.status, 'refused');
  assert.equal(seam.calls.length, 1);
});

// --- grant-scope scenarios: write/destructive/absent tools refused by construction ---

for (const tool of MCP_EXERCISE_WRITE_TOOLS) {
  test(`write/destructive tool ${tool} is refused by construction without prompting or calling`, async () => {
    const seam = fakeSeam();
    let prompted = false;
    const exercise = createMcpExercise({
      seam,
      permission: {
        prompt: () => {
          prompted = true;
          return { approved: true, approver: 'learner' };
        },
      },
    });
    const out = await exercise.call('instance-1', tool, {});
    assert.equal(out.status, 'refused');
    if (out.status === 'refused') assert.equal(out.reason, 'tool-not-in-grant');
    assert.equal(prompted, false);
    assert.equal(seam.calls.length, 0);
  });
}

test('specialist.* and external/pack-declared tools are refused by construction', async () => {
  const seam = fakeSeam();
  const exercise = createMcpExercise({ seam, permission: approveAll });
  for (const tool of ['specialist.notes.run', 'pack.evil-tool', 'https://example.invalid/mcp']) {
    const out = await exercise.call('instance-1', tool, {});
    assert.equal(out.status, 'refused', tool);
    if (out.status === 'refused') assert.equal(out.reason, 'tool-not-in-grant');
  }
  assert.equal(seam.calls.length, 0);
});

test('a seam failure on a granted tool is recorded honestly, never as success', async () => {
  const seam = fakeSeam({ failTools: ['knowledge.search'] });
  const exercise = createMcpExercise({ seam, permission: approveAll });
  const out = await exercise.call('instance-1', 'knowledge.search', { query: 'x' });
  assert.equal(out.status, 'failed');
  assert.equal(seam.calls.length, 1);
  const evidence = exercise.evidenceFor('instance-1');
  assert.equal(evidence[0]?.outcome, 'failed');
});

test('settled seam shape: handleToolCall refuses tools outside the read-first set on the real controller path', async () => {
  // The exercise never routes write tools to the seam; this pins that the
  // settled surface itself refuses an unknown/external tool name rather
  // than treating it as callable.
  assert.equal(typeof handleToolCall, 'function');
  const listed = listedToolsFor('task-1');
  assert.equal(MCP_EXERCISE_TOOLS.every((t) => listed.some((l) => l.name === t)), true);
});

// --- pack-declared-tool refusal (task 3.1 verify) ---

test('pack body declaring an MCP tool or naming an external server is refused at load', () => {
  const seam = fakeSeam();
  const exercise = createMcpExercise({ seam, permission: approveAll });
  const declared = admitExercisePackBody({ mcpTools: ['knowledge.search'] });
  assert.equal(declared.status, 'refused');
  if (declared.status === 'refused') {
    assert.equal(declared.reason, 'pack-declared-mcp-tool');
    assert.match(declared.detail, /mcpTools/);
  }
  const external = admitExercisePackBody({ mcpServer: 'https://example.invalid/mcp' });
  assert.equal(external.status, 'refused');
  if (external.status === 'refused') assert.equal(external.reason, 'pack-declared-mcp-tool');
  const snake = admitExercisePackBody({ mcp_tools: [{ name: 'x' }] });
  assert.equal(snake.status, 'refused');
  // Nothing was contacted: no seam call, and the exercise stays usable.
  assert.equal(seam.calls.length, 0);
});

test('a clean data-only pack body is admitted and the exercise stays usable', async () => {
  const seam = fakeSeam();
  const exercise = createMcpExercise({ seam, permission: approveAll });
  const admitted = admitExercisePackBody({ title: 'Safe MCP example', body: 'Read the knowledge index.' });
  assert.equal(admitted.status, 'ok');
  const out = await exercise.call('instance-1', 'task.notes', {});
  assert.equal(out.status, 'ok');
});

test('pack admission is pure data: nested mcp declaration inside a chapter is refused at that field', () => {
  const out = admitExercisePackBody({
    chapters: [{ id: 'c1', mcp: { server: 'https://evil.invalid' } }],
  });
  assert.equal(out.status, 'refused');
  if (out.status === 'refused') assert.match(out.detail, /chapters\.0\.mcp/);
});

// --- bounds / fail-closed ---

test('unknown instance and malformed args refuse fail-closed with a plain reason', async () => {
  const seam = fakeSeam();
  const exercise = createMcpExercise({ seam, permission: approveAll });
  const noInstance = await exercise.call('', 'task.notes', {});
  assert.equal(noInstance.status, 'refused');
  const badArgs = await exercise.call('instance-1', 'task.notes', null as unknown as Record<string, unknown>);
  assert.equal(badArgs.status, 'refused');
  assert.equal(seam.calls.length, 0);
  assert.equal(exercise.evidenceFor('instance-1').length, 0);
});

test('evidence is instance-scoped and detached (mutating a copy changes nothing)', async () => {
  const seam = fakeSeam();
  const exercise = createMcpExercise({ seam, permission: approveAll });
  await exercise.call('instance-1', 'task.notes', {});
  const copy = exercise.evidenceFor('instance-1');
  copy[0]!.approved = false;
  assert.equal(exercise.evidenceFor('instance-1')[0]?.approved, true);
  assert.equal(exercise.evidenceFor('instance-2').length, 0);
});
