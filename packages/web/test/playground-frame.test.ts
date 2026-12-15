// Playground frame + availability surfaces (learning-playgrounds tasks
// 3.1/3.2 serving remainder, DW-026/DW-021; EDU-03; AC-15; ADR-019/026/
// 041): the Learn-area playground surface embeds the Group A frame from
// the dedicated loopback route with sandbox='allow-scripts' only (never
// allow-same-origin, never srcdoc), and when the runtime is unavailable
// (pack absent / digest mismatch / frame unsupported / fetch failed)
// the D5 text alternative shows naming the missing runtime while
// prediction/modification stay submittable offline with no implicit
// download. Pure view-model + server-render; no network in tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';
import {
  PLAYGROUND_FRAME_ROUTE_PREFIX,
  playgroundAvailabilityFromOutcome,
  playgroundFrameViewModel,
  type PlaygroundAvailabilityView,
} from '../src/playground-frame.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

test('frame view-model: dedicated loopback src, allow-scripts only, honesty label, title', () => {
  const view = playgroundFrameViewModel('pyodide', 'python-filter-1');
  assert.equal(view.src, `${PLAYGROUND_FRAME_ROUTE_PREFIX}pyodide/python-filter-1`);
  assert.equal(view.sandbox, 'allow-scripts');
  assert.doesNotMatch(view.sandbox, /allow-same-origin/);
  assert.match(view.honestyLabel, /not isolation/);
  assert.match(view.title, /pyodide/);
  // Traversal-ish ids sanitize to a single safe segment (never ../ etc.).
  const evil = playgroundFrameViewModel('pyodide', '../../etc/passwd');
  assert.doesNotMatch(evil.src, /\.\./);
  assert.equal(evil.src.includes('passwd'), true);
});

test('availability mapping: every 3.2 failure routes to text alternative naming the runtime', () => {
  for (const reason of ['pack-absent', 'digest-mismatch', 'frame-unsupported', 'fetch-failed'] as const) {
    const view = playgroundAvailabilityFromOutcome({
      status: 'text-alternative',
      reason,
      missingRuntime: 'pyodide',
      detail: `runtime unavailable: ${reason}`,
      textAlternative: 'Authored text alternative.',
    });
    assert.equal(view.kind, 'text-alternative', reason);
    assert.equal(view.missingRuntime, 'pyodide', reason);
    assert.equal(view.canSubmitPredictionAndModification, true, reason);
    assert.match(view.fallbackLabel, /"pyodide" unavailable/, reason);
    assert.match(view.fallbackLabel, /deterministic text alternative/, reason);
    assert.equal(view.textAlternative, 'Authored text alternative.', reason);
  }
  const ready = playgroundAvailabilityFromOutcome({ status: 'ready', runtime: 'blockly' }, 'pg-7');
  assert.equal(ready.kind, 'frame');
  assert.equal(ready.src, '/playground-frame/blockly/pg-7');
  assert.equal(ready.sandbox, 'allow-scripts');
});

async function renderMission(extra: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/learn-view.ts');
  const missionMod = await import('../src/learn-mission.ts');
  return renderToStaticMarkup(React.createElement(mod.MissionView, {
    mission: missionMod.FLAGSHIP_MISSION,
    snapshot: {
      enrolment: { projectId: 'p1', missionId: 'apartment-maintenance-001', completionPath: 'local', missionVersion: '1.0.0', enrolledAt: 1 },
      chapters: [],
      outcome: null,
    },
    loading: false,
    canWrite: true,
    playground: {
      playgroundId: 'python-filter-1',
      domainProfile: 'python-filter',
      seed: 7,
      initialTextEquivalent: 'The filter value is 2.',
      steps: [{ id: 'apply', textEquivalent: 'Filtering with value 2 keeps two items.' }],
    },
    playgroundStepIndex: 1,
    reducedMotion: true,
    onChapterAction: () => undefined,
    onPlaygroundAction: () => undefined,
    onReset: () => undefined,
    onBack: () => undefined,
    onRetry: () => undefined,
    ...extra,
  }));
}

test('Learn area embeds the opaque-origin frame when the runtime is ready (3.1)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderMission({ playgroundFrame: playgroundFrameViewModel('pyodide', 'python-filter-1') });
  assert.match(html, /<iframe[^>]*src="\/playground-frame\/pyodide\/python-filter-1"/);
  assert.match(html, /sandbox="allow-scripts"/);
  assert.doesNotMatch(html, /allow-same-origin/);
  assert.doesNotMatch(html, /srcdoc=/);
  assert.match(html, /not isolation/);
  assert.match(html, /title="[^"]*pyodide/i);
});

test('Learn area shows the D5 text alternative naming the missing runtime when unavailable (3.2)', { skip: available ? false : SKIP_MSG }, async () => {
  const view: PlaygroundAvailabilityView = playgroundAvailabilityFromOutcome({
    status: 'text-alternative',
    reason: 'pack-absent',
    missingRuntime: 'pyodide',
    detail: 'pack absent',
    textAlternative: 'Authored text alternative: predict what the filter prints.',
  });
  const html = await renderMission({ playgroundAvailability: view });
  assert.doesNotMatch(html, /<iframe/, 'no frame when the runtime is missing');
  // React escapes the quotes in text (&quot;); the visible label is the
  // `"pyodide" unavailable` fallback line (existing tests match the same).
  assert.match(html, /pyodide(&quot;|") unavailable/);
  assert.match(html, /Authored text alternative: predict what the filter prints\./);
  // Prediction/modification stay submittable offline (controls rendered).
  assert.match(html, /Predict \(p\)/);
  assert.match(html, /Modify \(m\)/);
});
