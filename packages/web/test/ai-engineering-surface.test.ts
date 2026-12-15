// AI-engineering surface presentation (learning-ai-engineering task 5.2,
// DW-026/DW-025/DW-023/DW-022; EDU-09/EDU-10; AC-28/AC-40; ADR-041; design
// D2/D3/D6): the Web mirror of the canonical ai-engineering-surface seam in
// the learning package — the same brief completeness (named gaps),
// claim/code verification state, eligibility reasons verbatim and Arena
// comparison under the standing one-sample label, rendered inside the
// existing Learn/mission surface (no new route family). Pure view-model;
// viewing advances nothing and malicious record text stays inert data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';
import {
  FLAGSHIP_MISSION,
  aiEngineeringSurfaceViewModel,
  type MissionAiEngineeringView,
} from '../src/learn-mission.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

const EXERCISE: MissionAiEngineeringView = {
  brief: { goal: 'fix the bug' },
  claim: {
    claimText: 'All tests pass.',
    check: 'tests-pass',
    status: 'failed',
    verdict: 'refuted',
    detail: 'recorded evidence shows failed; the claim is refuted',
  },
  review: {
    verified: false,
    checks: [{ check: 'tests-pass', status: 'failed', reason: '2 failed' }],
    detail: 'AI code stays unverified: host check(s) tests-pass failed',
  },
  candidates: [
    { key: 'acme/tool-1', eligible: true, reasons: [] },
    { key: 'acme/paid-1', eligible: false, reasons: ['price-paid'] },
  ],
  arenaRuns: [
    { modelKey: 'acme/tool-1', fixture: true, status: 'completed', tests: [{ id: 'answer-present', status: 'passed' }] },
    { modelKey: 'beta/tool-2', fixture: false, status: 'completed', tests: [{ id: 'answer-present', status: 'failed' }] },
  ],
  arenaPack: { id: 'arena-pack-1', version: '1.0.0' },
};

test('5.2 web view-model: brief gaps named, verification in words, reasons verbatim, arena one-sample + fixture label', () => {
  const view = aiEngineeringSurfaceViewModel(EXERCISE, true);
  assert.equal(view.brief.complete, false);
  assert.ok(view.brief.gaps.length >= 6, 'every missing brief element is a named gap');
  assert.match(view.brief.gaps.join('\n'), /Spend bound/);
  assert.match(view.verification.claimState, /Refuted/);
  assert.match(view.verification.codeState, /Not verified/);
  assert.match(view.verification.codeState, /tests-pass failed/);
  assert.deepEqual(view.eligibility, [
    { key: 'acme/tool-1', eligible: true, verdictLabel: 'eligible' },
    { key: 'acme/paid-1', eligible: false, verdictLabel: 'ineligible: price-paid' },
  ]);
  assert.equal(view.arenaLabel, 'one sample on one task; not a benchmark');
  assert.equal(view.arenaRuns[0]?.fixtureLabel, 'fake fixture');
  assert.equal(view.arenaRuns[1]?.fixtureLabel, '');
  assert.ok(view.stops.every((s) => s.keyboardReachable === true));
  assert.deepEqual(view.focusOrder, view.stops.map((s) => s.stopId));
  assert.equal(view.motionDurationMs, 0, 'reduced motion collapses animation to instant');
  assert.match(view.announce, /Brief incomplete/);
  assert.match(view.announce, /one sample on one task; not a benchmark/);
  assert.match(view.announce, /fake fixture/);
  assert.match(view.announce, /never reads as real provider evidence/);
});

test('5.2 web view-model: absent exercise parts read honestly, forged real-provider labels never render', () => {
  const view = aiEngineeringSurfaceViewModel(
    { ...EXERCISE, claim: null, review: null, candidates: [], arenaRuns: [] },
    false,
  );
  assert.match(view.verification.claimState, /Not verified/);
  assert.match(view.verification.codeState, /Not verified/);
  assert.deepEqual(view.eligibility, []);
  assert.deepEqual(view.arenaRuns, []);
  assert.match(view.announce, /Arena: no report recorded/);
  assert.equal(view.motionDurationMs, 240);

  const forged = aiEngineeringSurfaceViewModel(
    {
      ...EXERCISE,
      arenaRuns: [{ modelKey: 'acme/tool-1', fixture: false, status: 'completed', tests: [], fixtureLabel: 'fake fixture (forged)' }],
    },
    false,
  );
  assert.equal(forged.arenaRuns[0]?.fixtureLabel, '', 'a forged per-run label never renders; provenance decides');
});

async function renderView(name: string, props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/learn-view.ts');
  return renderToStaticMarkup(React.createElement((mod as Record<string, never>)[name] as never, props));
}

const SNAPSHOT = {
  enrolment: {
    projectId: 'p1',
    missionId: 'apartment-maintenance-001',
    missionVersion: '1.0.0',
    completionPath: 'local',
    decisions: {},
  },
  chapters: [{ chapterId: 'problem-discovery', state: 'not-started', evidence: [], detail: null }],
  nextChapterId: 'problem-discovery',
};

test('5.2 mission view renders the AI-engineering surface inside the existing mission surface; malicious text stays inert', { skip: available ? false : SKIP_MSG }, async () => {
  const base = {
    mission: FLAGSHIP_MISSION, snapshot: SNAPSHOT, loading: false, canWrite: true,
    onChapterAction: () => undefined, onReset: () => undefined, onBack: () => undefined, onRetry: () => undefined,
  };
  const html = await renderView('MissionView', { ...base, aiEngineering: EXERCISE, reducedMotion: true });
  assert.match(html, /AI engineering/);
  assert.match(html, /Brief incomplete/);
  assert.match(html, /Spend bound/);
  assert.match(html, /Refuted/);
  assert.match(html, /Not verified/);
  assert.match(html, /price-paid/);
  assert.match(html, /one sample on one task; not a benchmark/);
  assert.match(html, /fake fixture/);
  assert.match(html, /aria-live="polite"/, 'live region announces without moving focus');
  assert.match(html, /tabindex="0"/, 'exercise stops are keyboard reachable');
  assert.match(html, /data-reduced-motion="true"/);
  assert.match(html, /never reads as real provider evidence/);

  // Absent exercise renders no AI-engineering surface.
  const absent = await renderView('MissionView', base);
  assert.doesNotMatch(absent, /AI engineering/);

  // Malicious record text stays inert data (React escapes text children).
  const evil = await renderView('MissionView', {
    ...base,
    aiEngineering: { ...EXERCISE, claim: { ...EXERCISE.claim!, detail: '<script>alert(1)</script>' } },
  });
  assert.doesNotMatch(evil, /<script>alert/);
  assert.match(evil, /&lt;script&gt;/);
});
