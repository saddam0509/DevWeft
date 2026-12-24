// TUI Learn mission view (learning-paths task 5.2, R-P02ae; DW-026;
// ADR-020/041 amendment 1): the palette `learn` action opens the mission
// overlay over the settled mission-progress routes — the same semantics
// the Web Learn view shipped in 5.1 (R-P02ac) — at wide, standard,
// narrow and non-TTY. Chapter states come from the server snapshot
// verbatim; not-enrolled and unwired seams are honest states, never
// fabricated progress. Pure model + palette constants; the overlay
// assertions read the segmented frame the renderer paints verbatim
// (the companions-palette precedent, R-P01k).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FLAGSHIP_MISSION,
  TUI_MISSION_CATALOGUE,
  cancelLearnMission,
  activeLearnMission,
  chooseLearnMission,
  learnCatalogueFrom,
  learnPickerRows,
  moveLearnPickerSelection,
  setLearnCatalogue,
  toggleLearnMissionPicker,
  chapterActionsFor,
  chapterStateLabel,
  classifyMissionReading,
  createTuiModel,
  frameRows,
  learnMissionDetailRows,
  learnMissionPlainLines,
  learnMissionSummary,
  learnMissionVerifyLines,
  learnPlaygroundPlainLines,
  learnDebugLabPlainLines,
  learnFailureLabPlainLines,
  tuiPlaygroundActionForKey,
  TUI_PLAYGROUND_ACTION_KEYS,
  moveLearnMissionSelection,
  paletteActionToIntent,
  paletteCandidates,
  rowText,
  setLearnMissionFailure,
  setLearnMissionOpen,
  setLearnMissionReading,
  setLearnMissionVerify,
  setPaletteText,
  tuiActionForKey,
  learnMissionVerbForKey,
  learnVerbRefusal,
  learnChapterKeyHint,
  learnVerifyInputFor,
  openLearnMissionInput,
  setLearnMissionInputValue,
  cancelLearnMissionInput,
  learnMissionInputParams,
  splitTestCommand,
  openLearnReader,
  closeLearnReader,
  cycleLearnReaderTab,
  moveLearnReaderBrief,
  scrollLearnReader,
  learnReaderRows,
  type TuiLearnMissionReading,
} from './model.ts';

const ENROLLED: TuiLearnMissionReading = {
  kind: 'enrolled',
  snapshot: {
    enrolment: {
      projectId: 'p1',
      missionId: 'apartment-maintenance-001',
      missionVersion: '1.2.0',
      completionPath: 'local',
      decisions: {},
    },
    chapters: [
      { chapterId: 'problem-discovery', state: 'completed', evidence: ['ev-1'], detail: null },
      { chapterId: 'research', state: 'verified', evidence: ['ev-2'], detail: null },
      { chapterId: 'product-planning', state: 'in-progress', evidence: [], detail: 'file-exists: plan.md missing' },
      { chapterId: 'specification', state: 'needs-revision', evidence: [], detail: 'needs revision: product-planning was reopened' },
      { chapterId: 'design', state: 'blocked', evidence: [], detail: null },
      { chapterId: 'architecture-and-resources', state: 'not-started', evidence: [], detail: null },
      { chapterId: 'git-and-implementation', state: 'odd-state-from-server', evidence: [], detail: null },
    ],
    nextChapterId: 'product-planning',
  },
};

function openState(reading: TuiLearnMissionReading | null): ReturnType<typeof createTuiModel> {
  let state = setLearnMissionReading(createTuiModel(), reading);
  state = setLearnMissionOpen(state, true);
  return state;
}

function frame(state: ReturnType<typeof createTuiModel>, cols: number, rows = 60): string {
  return frameRows(state, cols, rows, 0).map(rowText).join('\n');
}

test('palette lists the learn action (task 5.2)', () => {
  const state = createTuiModel();
  assert.ok(paletteCandidates(state).includes('learn'), 'learn action listed');
  assert.deepEqual(paletteActionToIntent('learn'), { kind: 'local', label: 'Learn missions' });
});

test('palette query finds learn by name and label', () => {
  assert.deepEqual(paletteCandidates(setPaletteText(createTuiModel(), 'learn')), ['learn']);
  assert.deepEqual(paletteCandidates(setPaletteText(createTuiModel(), 'mission')), ['learn']);
  assert.deepEqual(paletteCandidates(setPaletteText(createTuiModel(), 'zzzz-no-match')), []);
});

test('mission overlay opens unavailable when the seam is unwired (never a dead empty)', () => {
  const state = openState(null);
  assert.equal(state.learnMissionOpen, true, 'overlay opens even without a seam');
  const text = frame(state, 160);
  assert.match(text, /learn missions:/);
  assert.match(text, /A Better Place to Live/, 'flagship catalogue row stays visible: the view itself is not the gap');
  assert.match(text, /mission progress unavailable — no mission seam wired/);
  assert.doesNotMatch(text, /not connected/);
});

test('unavailable reading renders its refusal verbatim at all widths', () => {
  const state = openState({ kind: 'unavailable', message: 'mission seam is not wired (501)' });
  for (const cols of [160, 140, 110, 80]) {
    const text = frame(state, cols);
    assert.match(text, /mission progress unavailable — mission seam is not wired \(501\)/, `${cols} cols`);
    assert.match(text, /A Better Place to Live/, `${cols} cols flagship`);
  }
});

test('not-enrolled overlay offers enrol and invents no progress', () => {
  const state = openState({ kind: 'not-enrolled' });
  const text = frame(state, 160);
  assert.match(text, /not enrolled yet — Enter enrols in the flagship mission/);
  assert.match(text, /A Better Place to Live/);
  assert.doesNotMatch(text, /verified\/completed · path/);
  const plain = learnMissionPlainLines({ kind: 'not-enrolled' }).join('\n');
  assert.match(plain, /not enrolled yet/);
  assert.doesNotMatch(plain, /verified\/completed/);
});

test('enrolled overlay renders real progress states at wide width', () => {
  let state = openState(ENROLLED);
  // Seeding clamps the highlight onto the next chapter.
  assert.equal(state.learnMissionIndex, 2, 'highlight on next chapter (product-planning)');
  const text = frame(state, 160);
  assert.match(text, /mission apartment-maintenance-001 v1\.2\.0 · 2\/7 verified\/completed · path local/);
  assert.match(text, /▸ Product planning — In progress · checks: file-exists/);
  assert.match(text, /detail: file-exists: plan\.md missing/);
  assert.match(text, /Enter read · v verify · b block — the server re-checks every step/);
  assert.match(text, /Problem discovery — Completed/);
  assert.match(text, /R&D — Verified/);
  assert.match(text, /Specification — Needs revision/);
  assert.match(text, /Design — Blocked/);
  assert.match(text, /Architecture and resources — Not started/);
  assert.match(text, /Git and implementation — odd-state-from-server/, 'unknown states render verbatim');
});

test('enrolled overlay renders at standard and narrow widths without losing states', () => {
  const state = openState(ENROLLED);
  for (const cols of [110, 80, 65]) {
    const text = frame(state, cols);
    assert.match(text, /Product planning/, `${cols} cols title`);
    assert.match(text, /In progress/, `${cols} cols state`);
    assert.match(text, /file-exists/, `${cols} cols check`);
    assert.match(text, /Completed/, `${cols} cols completed`);
  }
});

test('overlay highlight moves through chapters and clamps at the ends', () => {
  let state = openState(ENROLLED);
  assert.equal(state.learnMissionIndex, 2);
  state = moveLearnMissionSelection(state, -1);
  assert.equal(state.learnMissionIndex, 1);
  state = moveLearnMissionSelection(state, -10);
  assert.equal(state.learnMissionIndex, 0, 'clamped at first chapter');
  state = moveLearnMissionSelection(state, 99);
  assert.equal(state.learnMissionIndex, 6, 'clamped at last chapter');
  // Enter verb for the odd state: no actions offered.
  assert.deepEqual(chapterActionsFor('odd-state-from-server'), []);
  assert.match(frame(state, 160), /odd-state-from-server/);
});

test('key mapping: Esc cancels the mission overlay first; arrows move; Enter chooses', () => {
  assert.deepEqual(
    tuiActionForKey('', { escape: true }, 'tasks', false, { learnMissionOpen: true }),
    { type: 'learn-mission-cancel' },
  );
  assert.deepEqual(
    tuiActionForKey('', { downArrow: true }, 'tasks', false, { learnMissionOpen: true }),
    { type: 'learn-mission-move', delta: 1 },
  );
  assert.deepEqual(
    tuiActionForKey('', { upArrow: true }, 'tasks', false, { learnMissionOpen: true }),
    { type: 'learn-mission-move', delta: -1 },
  );
  assert.deepEqual(
    tuiActionForKey('', { return: true }, 'tasks', false, { learnMissionOpen: true }),
    { type: 'learn-mission-choose' },
  );
  // Other keys are inert while the overlay owns the keyboard.
  assert.deepEqual(
    tuiActionForKey('q', {}, 'tasks', false, { learnMissionOpen: true }),
    { type: 'none' },
  );
});

test('cancel closes the overlay', () => {
  assert.equal(cancelLearnMission(openState(ENROLLED)).learnMissionOpen, false);
  assert.equal(cancelLearnMission(createTuiModel()).learnMissionOpen, false);
});

test('catalogue mirrors the web flagship (display copy only)', () => {
  assert.equal(FLAGSHIP_MISSION.id, 'apartment-maintenance-001');
  assert.equal(FLAGSHIP_MISSION.title, 'A Better Place to Live');
  assert.equal(TUI_MISSION_CATALOGUE[0], FLAGSHIP_MISSION, 'flagship listed first');
  assert.equal(FLAGSHIP_MISSION.chapters.length, 10);
  assert.match(FLAGSHIP_MISSION.costLine, /Zero incremental cost/);
});

test('chapter verbs by state mirror the settled state machine', () => {
  assert.deepEqual(chapterActionsFor('not-started'), ['start']);
  assert.deepEqual(chapterActionsFor('blocked'), ['start']);
  assert.deepEqual(chapterActionsFor('needs-revision'), ['start']);
  assert.deepEqual(chapterActionsFor('in-progress'), ['verify', 'block']);
  assert.deepEqual(chapterActionsFor('verified'), ['complete', 'reopen']);
  assert.deepEqual(chapterActionsFor('completed'), ['reopen']);
  assert.deepEqual(chapterActionsFor('odd-state-from-server'), []);
  assert.equal(chapterStateLabel('completed'), 'Completed');
  assert.equal(chapterStateLabel('odd-state-from-server'), 'odd-state-from-server');
});

test('classifyMissionReading: snapshot bodies, no-enrolment 404, malformed 2xx', () => {
  assert.equal(classifyMissionReading({ ok: true, value: { snapshot: (ENROLLED as { snapshot: unknown }).snapshot } }).kind, 'enrolled');
  assert.deepEqual(classifyMissionReading({ ok: false, message: 'no enrolment for project "p1" mission "x"' }), { kind: 'not-enrolled' });
  assert.deepEqual(
    classifyMissionReading({ ok: false, message: 'unknown mission "x"' }),
    { kind: 'unavailable', message: 'unknown mission "x"' },
  );
  const malformed = classifyMissionReading({ ok: true, value: { nope: 1 } });
  assert.equal(malformed.kind, 'unavailable');
  assert.match((malformed as { message: string }).message, /without a mission snapshot/);
});

test('summary counts only what the snapshot carries', () => {
  const summary = learnMissionSummary((ENROLLED as { snapshot: Parameters<typeof learnMissionSummary>[0] }).snapshot);
  assert.equal(summary.totalChapters, 7);
  assert.equal(summary.completedCount, 1);
  assert.equal(summary.verifiedCount, 1);
  assert.equal(summary.doneCount, 2);
  assert.equal(summary.nextChapterId, 'product-planning');
  assert.equal(summary.missionVersion, '1.2.0');
  assert.equal(summary.completionPath, 'local');
});

test('verify outcome renders verbatim under its chapter (pass and fail)', () => {
  let state = openState(ENROLLED);
  state = setLearnMissionVerify(state, {
    chapterId: 'product-planning',
    passed: false,
    results: [{ check: 'file-exists', passed: false, reason: 'missing', detail: 'plan.md is missing' }],
  });
  const text = frame(state, 160);
  assert.match(text, /verify: checks did not pass — Product planning stays open\./);
  assert.match(text, /file-exists: failed \(missing\) — plan\.md is missing/);
  assert.match(text, /In progress/, 'chapter state still verbatim beneath the verify render');

  const passed = learnMissionVerifyLines(
    {
      chapterId: 'product-planning',
      passed: true,
      results: [{ check: 'file-exists', passed: true, reason: null, detail: 'plan.md exists' }],
    },
    'Product planning',
  ).join('\n');
  assert.match(passed, /checks passed — Product planning is now verified\./);
  assert.match(passed, /file-exists: passed — plan\.md exists/);
});

test('refused verb renders verbatim and survives a reload of the same reading', () => {
  let state = openState(ENROLLED);
  state = setLearnMissionFailure(state, 'invalid-transition: chapter is not verified');
  assert.match(frame(state, 160), /invalid-transition: chapter is not verified/);
  // Detail rows carry it too.
  const detail = learnMissionDetailRows(state, 160, 40).map(rowText).join('\n');
  assert.match(detail, /invalid-transition/);
  // Clearing returns to null.
  assert.equal(setLearnMissionFailure(state, null).learnMissionFailure, null);
});

test('detail rows stack meta onto its own row at narrow widths', () => {
  const state = openState(ENROLLED);
  const wide = learnMissionDetailRows(state, 160, 40).map(rowText).join('\n');
  assert.match(wide, /▸ Product planning — In progress \(checks: file-exists\)/);
  const narrow = learnMissionDetailRows(state, 50, 40).map(rowText).join('\n');
  assert.match(narrow, /▸ Product planning/);
  assert.match(narrow, /In progress · checks: file-exists/);
});

test('non-TTY plain lines render enrolled states, unwired notes and catalogue verbatim', () => {
  const snapshot = (ENROLLED as { kind: 'enrolled'; snapshot: import('./model.ts').TuiLearnMissionSnapshot }).snapshot;
  const text = learnMissionPlainLines({ kind: 'enrolled', snapshot }).join('\n');
  assert.match(text, /mission apartment-maintenance-001/);
});

test('non-TTY plain lines (enrolled snapshot)', () => {
  const snapshot = (ENROLLED as { kind: 'enrolled'; snapshot: import('./model.ts').TuiLearnMissionSnapshot }).snapshot;
  const text = learnMissionPlainLines({ kind: 'enrolled', snapshot }).join('\n');
  assert.match(text, /learn missions:/);
  assert.match(text, /A Better Place to Live \(apartment-maintenance-001\)/);
  assert.match(text, /mission apartment-maintenance-001 v1\.2\.0 · 2\/7 verified\/completed · path local/);
  assert.match(text, /Problem discovery — Completed · checks: learner-confirms/);
  assert.match(text, /Product planning — In progress · checks: file-exists/);
  assert.match(text, /actions: verify \/ block/);
  assert.match(text, /detail: file-exists: plan\.md missing/);
  assert.match(text, /Git and implementation — odd-state-from-server · checks: git-has-commit/);
  assert.match(text, /next: Product planning/);
  assert.match(text, /open Learn in the TUI or the web mission view/);
  // No ANSI escapes survive sanitisation.
  assert.doesNotMatch(text, /\x1b\[/);
});

test('non-TTY plain lines (unwired and unavailable)', () => {
  const unwired = learnMissionPlainLines(null).join('\n');
  assert.match(unwired, /mission progress unavailable — no mission seam wired/);
  assert.match(unwired, /A Better Place to Live/);
  const down = learnMissionPlainLines({ kind: 'unavailable', message: 'mission seam is not wired (501)' }).join('\n');
  assert.match(down, /mission progress unavailable — mission seam is not wired \(501\)/);
});

test('playground TUI surface: same authored text equivalents, seeded + fallback labels, five-action keys (tasks 5.1/5.2)', () => {
  const sim = {
    playgroundId: 'api-flow-1',
    domainProfile: 'api-request-flow',
    seed: 42,
    initialTextEquivalent: 'A GET request to /items has not been sent yet.',
    steps: [
      { id: 'compose-request', textEquivalent: 'The request GET /items is composed and ready to send.' },
      { id: 'send-request', textEquivalent: 'The server responded 200 with one item.' },
    ],
  };
  const atStep = learnPlaygroundPlainLines(sim, { stepIndex: 1, reducedMotion: true }).join('\n');
  // The initial line is the authored initial text equivalent verbatim...
  assert.match(atStep, /initial: A GET request to \/items has not been sent yet\./);
  // ...the current step line is the authored step text verbatim, state in words.
  assert.match(atStep, /step:compose-request: The request GET \/items is composed and ready to send\./);
  assert.match(atStep, /state: Authored step 1 of 2 — step:compose-request\./);
  assert.match(atStep, /Seeded state \(seed 42\)/);
  assert.match(atStep, /Step \(s\)/);
  assert.match(atStep, /Predict \(p\)/);
  assert.match(atStep, /Modify \(m\)/);
  assert.match(atStep, /Reset \(r\)/);
  assert.match(atStep, /Observe \(o\)/);
  assert.doesNotMatch(atStep, /\x1b\[/, 'no ANSI escapes survive sanitisation');
  assert.equal(tuiPlaygroundActionForKey('s'), 'step');
  assert.equal(tuiPlaygroundActionForKey('p'), 'predict');
  assert.equal(tuiPlaygroundActionForKey('m'), 'modify');
  assert.equal(tuiPlaygroundActionForKey('r'), 'reset');
  assert.equal(tuiPlaygroundActionForKey('o'), 'observe');
  assert.equal(tuiPlaygroundActionForKey('x'), null);
  assert.equal(tuiPlaygroundActionForKey('S'), 'step', 'shift-tolerant');
  assert.deepEqual(TUI_PLAYGROUND_ACTION_KEYS.map((e) => e.key), ['s', 'p', 'm', 'r', 'o']);
  // Missing runtime names the fallback on the terminal surface too.
  const fb = learnPlaygroundPlainLines(sim, { stepIndex: 0, reducedMotion: true, fallbackRuntime: 'Blockly' }).join('\n');
  assert.match(fb, /Browser runtime "Blockly" unavailable/);
  assert.match(fb, /deterministic text alternative/);
  // Availability wiring (3.2): the authored text alternative renders
  // verbatim, prediction/modification controls stay live offline.
  const wired = learnPlaygroundPlainLines(sim, {
    stepIndex: 0,
    reducedMotion: true,
    fallbackRuntime: 'pyodide',
    textAlternative: 'Authored text alternative: predict what the Python filter prints, then modify the filter value.',
  }).join('\n');
  assert.match(wired, /Browser runtime "pyodide" unavailable/);
  assert.match(wired, /text alternative: Authored text alternative: predict what the Python filter prints, then modify the filter value\./);
  assert.match(wired, /Predict \(p\)/);
  assert.match(wired, /Modify \(m\)/);
  // Ready frame (3.1): the terminal names the dedicated route honestly.
  const framed = learnPlaygroundPlainLines(sim, {
    stepIndex: 0,
    reducedMotion: true,
    frameSrc: '/playground-frame/pyodide/api-flow-1',
  }).join('\n');
  assert.match(framed, /frame: \/playground-frame\/pyodide\/api-flow-1/);
  // stepIndex clamps into the authored table; malicious text stays data.
  const clamped = learnPlaygroundPlainLines(sim, { stepIndex: 99, reducedMotion: true }).join('\n');
  assert.match(clamped, /state: End of authored steps — step:send-request\./);
  const evil = learnPlaygroundPlainLines(
    { ...sim, steps: [{ id: 'evil', textEquivalent: '<script>alert(1)</script>' }] },
    { stepIndex: 1 },
  ).join('\n');
  assert.match(evil, /<script>alert\(1\)<\/script>/, 'authored text is shown as inert data, never parsed');
  assert.doesNotMatch(evil, /\x1b\[/);
});

test('debug/failure lab TUI surface: seeded/simulated labels, reset + recovery state, no ANSI (task 5.2)', () => {
  const debug = {
    instanceId: 'inst-1',
    defectId: 'duplicate-submit',
    step: 'reproduced',
    label: 'forged real incident',
    snapshotSha256: 'abc123',
    verified: false,
    isolatedRootCause: null,
    regression: { testId: 'reg-1', failedBefore: true, passedAfter: false },
    missingEvidence: ['root-cause-isolated', 'fix-applied'],
  };
  const dlines = learnDebugLabPlainLines(debug, { reducedMotion: true }).join('\n');
  assert.match(dlines, /▸ debug lab inst-1 \(duplicate-submit\)/);
  assert.match(dlines, /seeded defect \(simulated\)/);
  assert.doesNotMatch(dlines, /forged real incident/, 'standing provenance label wins over a forged record label');
  assert.match(dlines, /step:reproduced/);
  assert.match(dlines, /state: Reproduced/);
  assert.match(dlines, /reset: Reset lab snapshot/);
  assert.match(dlines, /lab copy only/);
  assert.match(dlines, /recovery: Not verified/);
  assert.match(dlines, /missing: root-cause-isolated/);
  assert.doesNotMatch(dlines, /\x1b\[/, 'no ANSI escapes survive sanitisation');

  const fault = {
    instanceId: 'inst-2',
    family: 'bad-release',
    status: 'recovered',
    snapshotSha256: 'def456',
    verified: false,
    recovery: null,
    leak: { patternKind: 'synthetic-fake-secret', file: 'app.log', line: 3, rotationRecordId: null },
    missingEvidence: ['rollback-verification hash check'],
  };
  const flines = learnFailureLabPlainLines(fault, { reducedMotion: true }).join('\n');
  assert.match(flines, /▸ failure lab inst-2 \(bad-release\)/);
  assert.match(flines, /simulated fault \(Failure Academy\)/);
  assert.match(flines, /status:recovered/);
  assert.match(flines, /state: Recovered — verification still to run/);
  assert.match(flines, /reset: Reset lab snapshot/);
  assert.match(flines, /recovery: Not verified/);
  assert.match(flines, /app\.log:3/, 'leak location named by file/line, value never shown');
  assert.doesNotMatch(flines, /\x1b\[/);
  // Verified failure lab names its recovery verbatim.
  const verified = learnFailureLabPlainLines(
    { ...fault, status: 'verified', verified: true, recovery: { kind: 'rollback', check: 'rollback verified by hash' }, missingEvidence: [] },
    { reducedMotion: true },
  ).join('\n');
  assert.match(verified, /recovery: Verified recovery \(rollback\)/);
  assert.match(verified, /rollback verified by hash/);
  // Malicious record text stays inert data.
  const evil = learnFailureLabPlainLines(
    { ...fault, family: '<script>alert(1)</script>' },
    { reducedMotion: true },
  ).join('\n');
  assert.match(evil, /<script>alert\(1\)<\/script>/, 'record text is data, never parsed');
  assert.doesNotMatch(evil, /\x1b\[/);
});

// learn-verify-inputs: verify sends the learner's params; b/c/o send the other verbs.
test('learn-verify-inputs: b/c/o map to a verb only when the highlighted chapter offers it', () => {
  const state = openState(ENROLLED); // highlight on product-planning (in-progress)
  assert.equal(learnMissionVerbForKey(state, 'b'), 'block');
  assert.equal(learnMissionVerbForKey(state, 'c'), null, 'complete not offered while in progress');
  assert.equal(learnMissionVerbForKey(state, 'o'), null);
  const verified = { ...state, learnMissionIndex: 1 }; // research (verified)
  assert.equal(learnMissionVerbForKey(verified, 'c'), 'complete');
  assert.equal(learnMissionVerbForKey(verified, 'o'), 'reopen');
  assert.equal(learnMissionVerbForKey(verified, 'b'), null);
  assert.deepEqual(tuiActionForKey('b', {}, 'events', false, { learnMissionOpen: true }), { type: 'learn-mission-verb', key: 'b' });
  assert.equal(learnMissionVerbForKey(state, 'v'), 'verify');
  assert.equal(learnChapterKeyHint(['verify', 'block']), 'Enter read · v verify · b block');
  assert.equal(learnChapterKeyHint(['complete', 'reopen']), 'Enter read · c complete · o reopen');
  assert.equal(learnChapterKeyHint(['start']), 'Enter read · s start');
});

test('ACT-34 a verb key the chapter does not offer says why and what to press instead', () => {
  const verified = { ...openState(ENROLLED), learnMissionIndex: 1 };
  assert.equal(learnVerbRefusal(verified, 'b'), 'block is not available for a chapter that is verified — try c complete · o reopen.');
  assert.equal(learnVerbRefusal(verified, 'x'), null, 'a key that is no verb stays silent');
});

test('learn-verify-inputs: learner-confirms needs a confirm step that sends confirmed:true', () => {
  assert.deepEqual(learnVerifyInputFor('problem-discovery')?.kind, 'confirm');
  assert.equal(learnVerifyInputFor('git-and-implementation'), null, 'git-has-commit needs no input');
  const state = openLearnMissionInput({ ...openState(ENROLLED), learnMissionIndex: 0 }, 'problem-discovery');
  assert.ok(state.learnMissionInput);
  assert.deepEqual(learnMissionInputParams(state.learnMissionInput), { confirmed: true });
  assert.match(frame(state, 160), /Confirm you finished Problem discovery\? y \/ Esc/);
  assert.equal(cancelLearnMissionInput(state).learnMissionInput, null);
});

test('learn-verify-inputs: text input sends path; testCommand is argv; empty sends nothing', () => {
  let state = openLearnMissionInput(openState(ENROLLED), 'product-planning');
  assert.equal(state.learnMissionInput?.param, 'path');
  assert.equal(learnMissionInputParams(state.learnMissionInput!), null, 'empty value sends nothing');
  state = setLearnMissionInputValue(state, ' docs/plan.md ');
  assert.deepEqual(learnMissionInputParams(state.learnMissionInput!), { path: 'docs/plan.md' });
  const text = frame(state, 160);
  assert.match(text, /File to check \(path inside the project\): {2}docs\/plan\.md/);
  assert.match(text, /Enter verify · Esc cancel/);
  let tests = openLearnMissionInput(openState(ENROLLED), 'test-and-secure');
  tests = setLearnMissionInputValue(tests, 'npm  test -- --grep "a b"');
  assert.deepEqual(learnMissionInputParams(tests.learnMissionInput!), { testCommand: ['npm', 'test', '--', '--grep', '"a', 'b"'] });
  assert.deepEqual(splitTestCommand('  '), []);
  assert.equal(learnVerifyInputFor('specification')?.param, 'change');
});

test('learn-verify-inputs: workspace Learn frame footer lists the real keys', () => {
  const state = { ...openState(ENROLLED), learnOnly: true };
  const text = frame(state, 160);
  assert.match(text, / b block /);
  assert.doesNotMatch(text, / c complete /, 'complete not offered while in progress');
  const input = openLearnMissionInput({ ...state, learnMissionIndex: 0 }, 'problem-discovery');
  assert.match(frame(input, 160), / y confirm {2}Esc cancel/);
});

test('lesson reader: lesson, briefs and glossary tabs, bounded scroll, Esc back', () => {
  const content = {
    chapters: [{ id: 'product-planning', title: 'Product planning', markdown: `# Plan it\n\n${'word '.repeat(200)}\x1b[31m`, evidence: ['plan'] }],
    briefs: [{ id: 'manager', title: 'Manager', markdown: 'I manage.' }, { id: 'resident', title: 'Resident', markdown: 'I live here.' }],
    glossary: 'tenant: a resident',
  };
  let state = openLearnReader({ ...openState(ENROLLED), learnContent: content, learnOnly: true });
  const rows = learnReaderRows(state, 40);
  assert.deepEqual(rows[0], { text: 'Plan it', heading: true });
  assert.ok(rows.every((r) => r.text.length <= 40 && !r.text.includes('\x1b')), 'wrapped and sanitised');
  assert.match(frame(state, 100, 30), /\[lesson\] · briefs · glossary/);
  assert.equal(scrollLearnReader(state, -5, 40, 5).learnReader?.scroll, 0);
  assert.equal(scrollLearnReader(state, 999, 40, 5).learnReader?.scroll, rows.length - 5);
  state = cycleLearnReaderTab(state);
  assert.match(frame(moveLearnReaderBrief(state, -1), 100, 30), /I live here\./);
  assert.match(frame(cycleLearnReaderTab(state), 100, 30), /tenant: a resident/);
  assert.match(frame({ ...state, learnOnly: false }, 160), /lesson reader: lesson · \[briefs\]/);
  assert.equal(closeLearnReader(state).learnReader, null);
  assert.deepEqual(tuiActionForKey('r', {}, 'events', false, { learnMissionOpen: true }), { type: 'learn-mission-choose' });
});

test('picker lists every installed mission; choosing the second shows its chapters and verify input', () => {
  const catalogue = learnCatalogueFrom({ missions: [
    { id: 'apartment-maintenance-001', title: 'ignored: the flagship display copy wins', chapters: [] },
    { id: 'data-sql-001', title: 'Bike Share Records', objectives: ['Model loans'], chapters: [{ id: 'design-the-schema', title: 'Design the tables', checks: ['file-exists'] }] },
  ] });
  assert.deepEqual(catalogue.map((m) => m.id), ['apartment-maintenance-001', 'data-sql-001']);
  assert.deepEqual(learnCatalogueFrom(null).map((m) => m.id), ['apartment-maintenance-001']);

  let state = setLearnCatalogue(openState({ kind: 'not-enrolled' }), catalogue);
  assert.match(frame(state, 160), /Bike Share Records \(data-sql-001\)/);
  state = toggleLearnMissionPicker(state);
  assert.equal(state.learnMissionFocus, 'missions');
  assert.equal(learnPickerRows(state).length, 2);
  assert.match(frame(state, 160), /▸ A Better Place to Live \(apartment-maintenance-001\) \* open/);
  state = moveLearnPickerSelection(state, 5);
  assert.match(frame(state, 160), /▸ Bike Share Records \(data-sql-001\)/);

  state = chooseLearnMission(state, 'data-sql-001');
  assert.equal(state.learnMissionFocus, 'chapters');
  assert.equal(state.learnMissionReading, null, 'the previous mission reading is dropped');
  assert.equal(activeLearnMission(state).title, 'Bike Share Records');
  state = setLearnMissionReading(state, { kind: 'enrolled', snapshot: {
    enrolment: { projectId: 'p', missionId: 'data-sql-001', missionVersion: '1.0.0', completionPath: 'local', decisions: {} },
    chapters: [{ chapterId: 'design-the-schema', state: 'in-progress', evidence: [], detail: null }],
    nextChapterId: 'design-the-schema',
  } });
  assert.match(frame(state, 160), /▸ Design the tables — In progress · checks: file-exists/);
  assert.equal(openLearnMissionInput(state, 'design-the-schema').learnMissionInput?.param, 'path');
  const plain = learnMissionPlainLines(state.learnMissionReading, null, null, catalogue).join('\n');
  assert.match(plain, /Design the tables — In progress · checks: file-exists/);
  assert.match(plain, /A Better Place to Live/);
  assert.doesNotMatch(plain, /Problem discovery — Not started/, 'progress rows belong to the enrolled mission only');
});

test('ACT-32 a progress refresh keeps the chapter in view instead of jumping to the next one', () => {
  const first = openState(ENROLLED);
  const nextIdx = first.learnMissionIndex;
  const other = nextIdx === 0 ? 1 : 0;
  const moved = { ...first, learnMissionIndex: other };
  const refreshed = setLearnMissionReading(moved, ENROLLED);
  assert.equal(refreshed.learnMissionIndex, other, 'the chapter the learner was on stays selected');
  assert.equal(openState(ENROLLED).learnMissionIndex, nextIdx, 'a first load still opens on the next chapter');
});
