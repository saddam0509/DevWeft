// Playground frame message boundary (learning-playgrounds task 4.2 checker
// core, DW-026/DW-023; EDU-03/EDU-06; AC-19; ADR-022/023; design D8): the
// parent accepts a frame message only when origin is the opaque 'null' and
// source is that frame's contentWindow, validated against a closed schema
// with size caps; everything else is dropped recording nothing. Accepted
// messages are untrusted data only — there is no credential surface in this
// seam by construction (the boundary holds no store, fetch or credential
// capability), and modifications land only via an explicit recorded apply.
// The sandboxed-iframe serving itself is section 3 (separate task).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { treeFingerprint } from './exercise-workspace.ts';
import {
  PLAYGROUND_FRAME_MESSAGE_LIMITS,
  PLAYGROUND_UNREACHABLE_SURFACES,
  acceptPlaygroundFrameMessage,
  applyAcceptedPlaygroundMessage,
  browserOutputFromAcceptedMessage,
  createPlaygroundMessageBoundary,
} from './playground-messages.ts';
import { checkPlaygroundSubmission } from './playground-checker.ts';
import { createPlayground, type PlaygroundSimulation } from './playgrounds.ts';

const frameWindow = { name: 'playground-frame' };
const otherWindow = { name: 'foreign-window' };

function envelope(data: unknown, over: { origin?: unknown; source?: unknown } = {}): {
  origin: unknown;
  source: unknown;
  data: unknown;
} {
  return { origin: 'null', source: frameWindow, data, ...over };
}

function observation(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    type: 'observation',
    playgroundId: 'api-flow-1',
    sessionId: 'sess-1',
    output: '1\n',
    ...over,
  };
}

test('well-formed message from the frame window with null origin is accepted as untrusted data only', async () => {
  const boundary = createPlaygroundMessageBoundary({ expectedSource: frameWindow });
  const outcome = boundary.receive(envelope(observation()));
  assert.equal(outcome.status, 'accepted');
  if (outcome.status !== 'accepted') return;
  assert.equal(outcome.message.trust, 'untrusted');
  assert.equal(outcome.message.verified, false);
  assert.equal(outcome.message.type, 'observation');
  assert.equal(browserOutputFromAcceptedMessage(outcome.message), '1\n');
  assert.equal(boundary.acceptedMessages().length, 1);
  assert.equal(boundary.droppedCount(), 0);

  // Untrusted data scenario: even an accepted observation cannot verify —
  // fed as a browser claim into the checker it stays self-reported.
  const checked = await checkPlaygroundSubmission(
    {
      playgroundId: 'api-flow-1',
      submittedCode: 'print(1)',
      browserOutput: browserOutputFromAcceptedMessage(outcome.message) ?? '',
    },
    {},
  );
  assert.equal(checked.status, 'self-reported');
});

test('forged or foreign messages are dropped and record nothing (scenario: forged-or-foreign-message)', () => {
  const boundary = createPlaygroundMessageBoundary({ expectedSource: frameWindow });
  assert.equal(boundary.receive(envelope(observation())).status, 'accepted');
  const before = boundary.acceptedMessages().length;

  const wrongOrigin = boundary.receive(envelope(observation(), { origin: 'https://evil.example' }));
  assert.equal(wrongOrigin.status, 'dropped');
  if (wrongOrigin.status === 'dropped') assert.equal(wrongOrigin.reason, 'wrong-origin');

  const wrongSource = boundary.receive(envelope(observation(), { source: otherWindow }));
  assert.equal(wrongSource.status, 'dropped');
  if (wrongSource.status === 'dropped') assert.equal(wrongSource.reason, 'wrong-source');

  const missingSource = boundary.receive({ origin: 'null', data: observation() });
  assert.equal(missingSource.status, 'dropped');
  if (missingSource.status === 'dropped') assert.equal(missingSource.reason, 'wrong-source');

  assert.equal(boundary.acceptedMessages().length, before);
  assert.equal(boundary.droppedCount(), 3);
});

test('malformed messages are dropped: non-object, bad JSON, missing ids, wrong field types', () => {
  const cases: unknown[] = [
    null,
    42,
    [observation()],
    'not json at all',
    '{"type":"observation"}',
    observation({ playgroundId: '  ' }),
    observation({ sessionId: '' }),
    observation({ output: 123 }),
    observation({ output: '' }),
    observation({ output: '   ' }),
  ];
  for (const data of cases) {
    const outcome = acceptPlaygroundFrameMessage(envelope(data), { expectedSource: frameWindow });
    assert.equal(outcome.status, 'dropped', JSON.stringify(data));
    if (outcome.status === 'dropped') assert.equal(outcome.reason, 'malformed');
  }
});

test('unknown message types and unknown actions are refused naming them', () => {
  const unknownType = acceptPlaygroundFrameMessage(envelope(observation({ type: 'execute-script' })), {
    expectedSource: frameWindow,
  });
  assert.equal(unknownType.status, 'dropped');
  if (unknownType.status === 'dropped') {
    assert.equal(unknownType.reason, 'unknown-message');
    assert.match(unknownType.detail, /execute-script/);
  }

  const unknownAction = acceptPlaygroundFrameMessage(
    envelope({ type: 'action', playgroundId: 'api-flow-1', sessionId: 'sess-1', action: 'read-credentials' }),
    { expectedSource: frameWindow },
  );
  assert.equal(unknownAction.status, 'dropped');
  if (unknownAction.status === 'dropped') {
    assert.equal(unknownAction.reason, 'unknown-action');
    assert.match(unknownAction.detail, /read-credentials/);
  }
});

test('closed schema: smuggled credential/API fields are dropped and their values are never echoed', () => {
  const secret = 'super-secret-session-value';
  const smuggled = acceptPlaygroundFrameMessage(
    envelope(observation({ cookie: secret, token: secret, fetchUrl: 'http://127.0.0.1:9/api' })),
    { expectedSource: frameWindow },
  );
  assert.equal(smuggled.status, 'dropped');
  if (smuggled.status === 'dropped') {
    assert.equal(smuggled.reason, 'unknown-field');
    assert.match(smuggled.detail, /cookie/);
    assert.ok(!smuggled.detail.includes(secret), 'refusal must not echo the smuggled value');
  }
  // The fence names what the frame can never reach (serving layer labelling).
  for (const surface of [
    'session-cookie',
    'session-token',
    'loopback-api',
    'parent-dom',
    'vault',
    'credentials',
    'host-network',
    'project-files',
  ]) {
    assert.ok((PLAYGROUND_UNREACHABLE_SURFACES as readonly string[]).includes(surface));
  }
});

test('oversized messages are refused fail-closed before schema acceptance', () => {
  const hugeOutput = 'x'.repeat(PLAYGROUND_FRAME_MESSAGE_LIMITS.maxTextChars + 1);
  const outcome = acceptPlaygroundFrameMessage(envelope(observation({ output: hugeOutput })), {
    expectedSource: frameWindow,
  });
  assert.equal(outcome.status, 'dropped');
  if (outcome.status === 'dropped') assert.equal(outcome.reason, 'oversized');

  const hugeRaw = acceptPlaygroundFrameMessage(envelope(' '.repeat(PLAYGROUND_FRAME_MESSAGE_LIMITS.maxMessageBytes + 1)), {
    expectedSource: frameWindow,
  });
  assert.equal(hugeRaw.status, 'dropped');
  if (hugeRaw.status === 'dropped') assert.equal(hugeRaw.reason, 'oversized');
});

test('modify action messages: patch values must be flat scalars; nested payloads are malformed', () => {
  const ok = acceptPlaygroundFrameMessage(
    envelope({ type: 'action', playgroundId: 'api-flow-1', sessionId: 'sess-1', action: 'modify', patch: { method: 'POST', retries: 2 } }),
    { expectedSource: frameWindow },
  );
  assert.equal(ok.status, 'accepted');

  const nested = acceptPlaygroundFrameMessage(
    envelope({ type: 'action', playgroundId: 'api-flow-1', sessionId: 'sess-1', action: 'modify', patch: { payload: { exec: 'x' } } }),
    { expectedSource: frameWindow },
  );
  assert.equal(nested.status, 'dropped');
  if (nested.status === 'dropped') assert.equal(nested.reason, 'malformed');
});

test('modifications land only via explicit recorded apply; the project stays byte-identical (scenario: byte-identical-project)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-pg-fence-'));
  try {
    const projectDir = join(dir, 'project');
    mkdirSync(projectDir, { recursive: true });
    writeFileSync(join(projectDir, 'app.ts'), 'export const answer = 42;\n');
    const fingerprint = treeFingerprint(projectDir);

    const sim: PlaygroundSimulation = {
      playgroundId: 'api-flow-1',
      domainProfile: 'api-request-flow',
      seed: 7,
      initialState: { method: 'GET', endpoint: '/items' },
      initialTextEquivalent: 'A GET request has not been sent.',
      steps: [{ id: 'send', patch: { method: 'POST' }, textEquivalent: 'Sent.' }],
    };
    const built = createPlayground({ sessionId: 'sess-fence', simulation: sim }, { playgroundRoot: join(dir, 'pg') });
    assert.equal(built.status, 'ready');
    if (built.status !== 'ready') return;
    const session = built.session;

    const boundary = createPlaygroundMessageBoundary({ expectedSource: frameWindow });
    const received = boundary.receive(
      envelope({ type: 'action', playgroundId: 'api-flow-1', sessionId: 'sess-fence', action: 'modify', patch: { method: 'DELETE' } }),
    );
    assert.equal(received.status, 'accepted');
    if (received.status !== 'accepted') return;
    // Receiving records untrusted data only — nothing is applied yet.
    assert.equal(session.snapshot().currentState['method'], 'GET');
    assert.equal(session.snapshot().evidence.length, 0);

    const applied = applyAcceptedPlaygroundMessage(session, received.message);
    assert.equal(applied.status, 'ok');
    assert.equal(session.snapshot().currentState['method'], 'DELETE');
    assert.equal(session.snapshot().evidence.length, 1);
    assert.equal(session.snapshot().evidence[0]!.action, 'modify');

    // Observation messages apply nothing (data slot only).
    const observed = boundary.receive(envelope(observation({ sessionId: 'sess-fence' })));
    assert.equal(observed.status, 'accepted');
    if (observed.status === 'accepted') {
      const notApplied = applyAcceptedPlaygroundMessage(session, observed.message);
      assert.equal(notApplied.status, 'refused');
      assert.equal(session.snapshot().evidence.length, 1);
    }

    assert.equal(treeFingerprint(projectDir), fingerprint);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('stringified JSON messages are accepted only under the same fence', () => {
  const outcome = acceptPlaygroundFrameMessage(envelope(JSON.stringify(observation())), {
    expectedSource: frameWindow,
  });
  assert.equal(outcome.status, 'accepted');
  const bad = acceptPlaygroundFrameMessage(envelope(JSON.stringify(observation({ output: '' }))), {
    expectedSource: frameWindow,
  });
  assert.equal(bad.status, 'dropped');
});
