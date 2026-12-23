// Learn area + mission view markup (learning-paths task 5.1, DW-026;
// ADR-041 amendment 1, ADR-017/021/028): pure functions returning React
// elements WITHOUT JSX syntax — this file carries a `.ts` extension so
// Node's test runner can import it directly (the render test
// server-renders it). React escapes every text child, so snapshot and
// check text stays inert data. The containers (fetch/mutation over the
// settled mission-progress seam) live in main.tsx; outcome wording and
// state derivation live in learn-mission.ts. Nothing here fabricates
// progress: chapter states render exactly as the server returned them.
// Lesson, brief, glossary and note text is inert (the escaped markdown
// renderer / React escaping).
import { createElement, type ReactElement, type ReactNode } from 'react';
import {
  CHAPTER_ACTION_LABELS,
  DEBUG_LAB_SURFACE_LABEL,
  FAILURE_LAB_SURFACE_LABEL,
  PLAYGROUND_ACTION_KEYS,
  PLAYGROUND_ACTION_LABELS,
  chapterActions,
  chapterStateLabel,
  aiEngineeringSurfaceViewModel,
  debugLabSurfaceViewModel,
  failureLabSurfaceViewModel,
  missionProgressSummary,
  nextChapterTitle,
  playgroundSurfaceViewModel,
  splitTestCommand,
  verifyInputFields,
  verifyRequestBody,
  type VerifyDraft,
  type VerifyInputField,
  type MissionCatalogueEntry,
  type MissionContentView,
  type MissionNoteView,
  type MissionAiEngineeringView,
  type MissionChapterAction,
  type MissionDebugLabView,
  type MissionFailureLabView,
  type MissionMilestoneView,
  type MissionOutcome,
  type MissionPlaygroundAction,
  type MissionPlaygroundView,
  type MissionProgressSnapshotView,
  type MissionVerifyOutcomeView,
} from './learn-mission.ts';
import {
  fallbackRuntimeFor,
  type PlaygroundAvailabilityView,
  type PlaygroundFrameViewModel,
} from './playground-frame.ts';
import { Field, btnClass } from './primitives-view.ts';
import { MarkdownWithDiagrams } from './markdown-view.ts';

const h = createElement;

function statePanel(title: string, body: string, onRetry?: () => void): ReactElement {
  const children: ReactNode[] = [
    h('p', { key: 't' }, title),
    h('p', { key: 'b', className: 'ov-muted' }, body),
  ];
  if (onRetry !== undefined) {
    children.push(h('button', { key: 'r', type: 'button', className: btnClass('secondary'), onClick: onRetry }, 'Retry'));
  }
  return h('div', { className: 'gb-empty', role: 'status' }, children as ReactNode);
}

/**
 * The derived-milestones surface (task 3.4 CORE, EDU-23; design D8):
 * milestones render only when the caller supplies derived views —
 * each names its linked evidence and origin label in words, with a
 * text alternative, and the linked rubric level copied verbatim (a
 * milestone never raises it). The flow landmark keeps one settled
 * focus order; under reduced motion the view carries no animation
 * state (`data-reduced-motion`), and the live region announces the
 * milestones without moving focus (design D7).
 */
function milestonesSurface(
  milestones: readonly MissionMilestoneView[],
  reducedMotion: boolean,
): ReactElement {
  const rows = milestones.map((m) =>
    h('li', { key: m.milestoneId, className: 'lm-milestone', tabIndex: 0, 'data-step-id': `milestone:${m.milestoneId}` },
      h('span', { className: 'lm-milestone-name' }, `${m.name} `),
      h('span', { className: 'kn-tag lm-milestone-origin' }, m.originLabel),
      h('span', { className: 'lm-milestone-level ov-muted' },
        m.rubricLevel === null
          ? ' Rubric level: none linked (a milestone does not change the level).'
          : ` Rubric level: ${m.rubricLevel} (a milestone does not change the level).`),
      h('p', { className: 'lm-milestone-evidence ov-muted' },
        m.evidenceRefs.length > 0 ? `Evidence: ${m.evidenceRefs.join(', ')}` : 'Evidence: none linked.'),
      h('p', { className: 'lm-milestone-text ov-muted' }, m.textAlternative)));
  const announce = milestones.length === 0
    ? 'Retention flow ready. No milestones yet: no verified checkpoint evidence is linked.'
    : `Retention flow ready. Milestones: ${milestones.map((m) => `${m.name} — ${m.originLabel}`).join('; ')}.`;
  return h('div', {
    key: 'milestones', className: 'lm-milestones',
    'data-reduced-motion': reducedMotion ? 'true' : 'false',
  },
    h('h3', { className: 'kn-subhead' }, 'Milestones from verified evidence'),
    h('p', { className: 'ov-muted' },
      'Derived from verified checkpoint evidence with labelled origins. Milestones are read-only views: they create no evidence and raise no rubric level.'),
    h('div', { className: 'lm-flow-announce', role: 'status', 'aria-live': 'polite' }, announce),
    milestones.length > 0
      ? h('ul', { className: 'lm-milestone-list' }, rows as ReactNode)
      : h('p', { className: 'lm-milestones-empty ov-muted' }, 'No milestones yet: no verified checkpoint evidence is linked.'));
}

/**
 * The playground surface (learning-playgrounds tasks 5.1/5.2, DW-026;
 * ADR-041): every authored visual step is a keyboard stop (`tabIndex` 0)
 * labelled with its D5 text equivalent, state is named in words never
 * colour alone, the live region announces the current stop without
 * moving focus, reduced motion collapses animation to instant, and the
 * five-action controls carry their keyboard equivalents. Seeded and
 * fallback labelling name the live seed and any missing browser runtime;
 * the deterministic text alternative stays completable offline.
 */
function playgroundSurface(
  playground: MissionPlaygroundView,
  stepIndex: number,
  reducedMotion: boolean,
  fallbackRuntime: string | null | undefined,
  canWrite: boolean,
  onPlaygroundAction: ((action: MissionPlaygroundAction) => void) | undefined,
  frame?: PlaygroundFrameViewModel | undefined,
  textAlternative?: string | null | undefined,
): ReactElement {
  const view = playgroundSurfaceViewModel(playground, stepIndex, reducedMotion, fallbackRuntime);
  const rows = view.steps.map((s) =>
    h('li', { key: s.stepId, className: 'lm-playground-step', tabIndex: 0, 'data-step-id': s.stepId },
      h('span', { className: 'lm-playground-step-label' }, `${s.label} `),
      h('span', { className: 'kn-tag lm-playground-state' }, s.stateLabel),
      h('p', { className: 'lm-playground-text ov-muted' }, s.textEquivalent)));
  const keyFor = (action: MissionPlaygroundAction): string =>
    PLAYGROUND_ACTION_KEYS.find((e) => e.action === action)?.key ?? '';
  const controls: ReactNode[] = [];
  if (onPlaygroundAction !== undefined) {
    for (const action of ['step', 'predict', 'modify', 'reset', 'observe'] as const) {
      controls.push(h('button', {
        key: action,
        type: 'button',
        className: btnClass(action === 'step' ? 'primary' : 'secondary', 'lm-playground-btn'),
        disabled: !canWrite,
        'aria-label': `${PLAYGROUND_ACTION_LABELS[action]} playground ${playground.playgroundId} (key ${keyFor(action)})`,
        onClick: () => onPlaygroundAction(action),
      }, `${PLAYGROUND_ACTION_LABELS[action]} (${keyFor(action)})`));
    }
  }
  const children: ReactNode[] = [
    h('h3', { key: 'h', className: 'kn-subhead' }, `Playground ${playground.playgroundId}`),
    h('p', { key: 'seed', className: 'ov-muted' }, view.seededLabel),
  ];
  if (view.fallbackLabel !== null) {
    children.push(h('p', { key: 'fb', className: 'lm-playground-fallback ov-muted' }, view.fallbackLabel));
  }
  if (textAlternative !== undefined && textAlternative !== null && textAlternative.trim() !== '') {
    // The authored D5 text alternative (3.2): completable offline —
    // prediction/modification controls below stay live.
    children.push(h('p', { key: 'textalt', className: 'lm-playground-textalt ov-muted' }, textAlternative));
  }
  if (frame !== undefined) {
    // The opaque-origin Group A frame (learning-playgrounds 3.1): loaded
    // by `src` from the dedicated loopback route, sandbox
    // 'allow-scripts' only — never allow-same-origin, never srcdoc.
    // Labelled honestly as not isolation.
    children.push(h('iframe', {
      key: 'frame',
      className: 'lm-playground-frame',
      src: frame.src,
      sandbox: frame.sandbox,
      title: frame.title,
    }));
    children.push(h('p', { key: 'frame-honesty', className: 'lm-playground-honesty ov-muted' }, frame.honestyLabel));
  }
  children.push(h('div', {
    key: 'ann', className: 'lm-playground-announce', role: 'status', 'aria-live': 'polite',
  }, view.announce));
  children.push(h('ul', { key: 'steps', className: 'lm-playground-list' }, rows as ReactNode));
  if (controls.length > 0) {
    children.push(h('div', { key: 'controls', className: 'lm-playground-actions' }, controls as ReactNode));
  }
  return h('div', {
    key: 'playground', className: 'lm-playground',
    'data-reduced-motion': view.reducedMotion ? 'true' : 'false',
  }, children as ReactNode);
}

/**
 * Debug/Failure lab surfaces (learning-debug-and-failure-labs task 5.2,
 * DW-026; ADR-041): labelled rows inside the existing mission surface —
 * no new route family. Seeded/simulated labels come from provenance in
 * the view-model, every step/status stop is keyboard reachable
 * (`tabIndex` 0) with its text equivalent, state is named in words
 * (never colour alone), the live region announces without moving focus,
 * reduced motion is honoured at the seam, and the snapshot-reset offer
 * names its lab-only scope. The reset button dispatches only when the
 * caller wires it; absent, the scope still reads in words.
 */
function debugLabSurface(
  lab: MissionDebugLabView,
  reducedMotion: boolean,
  canWrite: boolean,
  onLabReset: ((instanceId: string) => void) | undefined,
): ReactElement {
  const view = debugLabSurfaceViewModel(lab, reducedMotion);
  const rows = view.steps.map((s) =>
    h('li', { key: s.stepId, className: 'lm-debug-step', tabIndex: 0, 'data-step-id': s.stepId },
      h('span', { className: 'lm-debug-step-label' }, `${s.label} `),
      h('span', { className: 'kn-tag lm-debug-state' }, s.stateLabel),
      h('p', { className: 'lm-debug-text ov-muted' }, s.textEquivalent)));
  const children: ReactNode[] = [
    h('h3', { key: 'h', className: 'kn-subhead' }, `Debug Lab ${view.instanceId}`),
    h('p', { key: 'seed', className: 'ov-muted' }, view.seededLabel),
    h('div', { key: 'ann', className: 'lm-debug-announce', role: 'status', 'aria-live': 'polite' }, view.announce),
    h('ul', { key: 'steps', className: 'lm-debug-list' }, rows as ReactNode),
    h('p', { key: 'rec', className: 'lm-debug-recovery ov-muted' },
      view.recovery.verified
        ? `Recovery: ${view.recovery.label}.`
        : `Recovery: ${view.recovery.label} Missing evidence: ${view.recovery.missingEvidence.join(', ') || 'verification'}.`),
    h('p', { key: 'scope', className: 'lm-debug-reset-scope ov-muted' }, view.reset.scope),
  ];
  if (onLabReset !== undefined) {
    children.push(h('button', {
      key: 'reset', type: 'button',
      className: btnClass('secondary', 'lm-debug-reset-btn'),
      disabled: !canWrite,
      'aria-label': `${view.reset.label} for debug lab ${view.instanceId} (${DEBUG_LAB_SURFACE_LABEL})`,
      onClick: () => onLabReset(view.instanceId),
    }, view.reset.label));
  }
  return h('div', {
    key: `debug:${view.instanceId}`, className: 'lm-debug-lab',
    'data-reduced-motion': view.reducedMotion ? 'true' : 'false',
  }, children as ReactNode);
}

function failureLabSurface(
  lab: MissionFailureLabView,
  reducedMotion: boolean,
  canWrite: boolean,
  onLabReset: ((instanceId: string) => void) | undefined,
): ReactElement {
  const view = failureLabSurfaceViewModel(lab, reducedMotion);
  const rows = view.stops.map((s) =>
    h('li', { key: s.stopId, className: 'lm-failure-stop', tabIndex: 0, 'data-step-id': s.stopId },
      h('span', { className: 'lm-failure-stop-label' }, `${s.label} `),
      h('span', { className: 'kn-tag lm-failure-state' }, s.stateLabel),
      h('p', { className: 'lm-failure-text ov-muted' }, s.textEquivalent)));
  const children: ReactNode[] = [
    h('h3', { key: 'h', className: 'kn-subhead' }, `Failure Academy ${view.instanceId}`),
    h('p', { key: 'sim', className: 'ov-muted' }, view.simulatedLabel),
    h('div', { key: 'ann', className: 'lm-failure-announce', role: 'status', 'aria-live': 'polite' }, view.announce),
    h('ul', { key: 'stops', className: 'lm-failure-list' }, rows as ReactNode),
    h('p', { key: 'rec', className: 'lm-failure-recovery ov-muted' },
      view.recovery.verified
        ? `Recovery: ${view.recovery.label}.`
        : `Recovery: ${view.recovery.label} Missing evidence: ${view.recovery.missingEvidence.join(', ') || 'recovery verification'}.`),
    h('p', { key: 'scope', className: 'lm-failure-reset-scope ov-muted' }, view.reset.scope),
  ];
  if (onLabReset !== undefined) {
    children.push(h('button', {
      key: 'reset', type: 'button',
      className: btnClass('secondary', 'lm-failure-reset-btn'),
      disabled: !canWrite,
      'aria-label': `${view.reset.label} for failure lab ${view.instanceId} (${FAILURE_LAB_SURFACE_LABEL})`,
      onClick: () => onLabReset(view.instanceId),
    }, view.reset.label));
  }
  return h('div', {
    key: `failure:${view.instanceId}`, className: 'lm-failure-lab',
    'data-reduced-motion': view.reducedMotion ? 'true' : 'false',
  }, children as ReactNode);
}

/**
 * AI-engineering exercise surface (learning-ai-engineering task 5.2,
 * DW-026; ADR-041): labelled rows inside the existing mission surface —
 * no new route family. Brief completeness names every gap, claim/code
 * verification state reads in words (never colour alone, a confident
 * summary never verifies), eligibility reasons render verbatim, and the
 * Arena comparison carries its standing one-sample label with fixture runs
 * labelled from provenance. Every stop is keyboard reachable (`tabIndex`
 * 0); the live region announces without moving focus; reduced motion is
 * honoured at the seam.
 */
function aiEngineeringSurface(
  exercise: MissionAiEngineeringView,
  reducedMotion: boolean,
): ReactElement {
  const view = aiEngineeringSurfaceViewModel(exercise, reducedMotion);
  const rows = view.stops.map((s) =>
    h('li', { key: s.stopId, className: 'lm-aieng-stop', tabIndex: 0, 'data-stop-id': s.stopId },
      h('span', { className: 'lm-aieng-stop-label' }, `${s.label} `),
      h('span', { className: 'kn-tag lm-aieng-state' }, s.stateLabel),
      h('p', { className: 'lm-aieng-text ov-muted' }, s.textEquivalent)));
  const children: ReactNode[] = [
    h('h3', { key: 'h', className: 'kn-subhead' }, 'AI engineering exercise'),
    h('p', { key: 'brief', className: 'lm-aieng-brief ov-muted' },
      view.brief.complete ? view.brief.label : `${view.brief.label} Gaps: ${view.brief.gaps.join('; ')}.`),
    h('div', { key: 'ann', className: 'lm-aieng-announce', role: 'status', 'aria-live': 'polite' }, view.announce),
    h('ul', { key: 'stops', className: 'lm-aieng-list' }, rows as ReactNode),
  ];
  if (view.eligibility.length > 0) {
    children.push(h('p', { key: 'elig', className: 'lm-aieng-eligibility ov-muted' },
      `Eligibility: ${view.eligibility.map((c) => `${c.key} ${c.verdictLabel}`).join('; ')}.`));
  }
  if (view.arenaLines.length > 0) {
    children.push(h('div', { key: 'arena', className: 'lm-aieng-arena' },
      view.arenaLines.map((line, i) => h('p', { key: i, className: 'lm-aieng-arena-line ov-muted' }, line)) as ReactNode));
  }
  children.push(h('p', { key: 'note', className: 'lm-aieng-note ov-muted' },
    'Fixture evidence never reads as real provider evidence.'));
  return h('div', {
    key: 'ai-engineering', className: 'lm-ai-engineering',
    'data-reduced-motion': view.reducedMotion ? 'true' : 'false',
  }, children as ReactNode);
}

export interface LearnViewProps {
  /** The catalogue entry the Learn area lists (flagship first). */
  mission: MissionCatalogueEntry;
  /** Classified progress read, or null while the first read is in flight. */
  outcome: MissionOutcome | null;
  loading: boolean;
  /** Session holds local scope (mutations offered); reads always show. */
  canWrite: boolean;
  /** Selected project id ('' = none selected). */
  projectId?: string | undefined;
  /** Derived milestones to label on this surface (task 3.4 CORE);
   *  absent/empty renders the honest empty state, inventing none. */
  milestones?: readonly MissionMilestoneView[] | undefined;
  /** Reduced-motion preference for the milestone flow seam. */
  reducedMotion?: boolean | undefined;
  onEnrol?: ((completionPath: string) => void) | undefined;
  onOpenMission?: (() => void) | undefined;
  onRetry?: (() => void) | undefined;
}

/**
 * The Learn landing surface: the flagship mission first (synthetic,
 * zero incremental cost) and its real enrolment state from the server.
 */
export function LearnView(props: LearnViewProps): ReactElement {
  const { mission, outcome, loading, canWrite, projectId, milestones, reducedMotion, onEnrol, onOpenMission, onRetry } = props;
  const children: ReactNode[] = [
    h('h1', { key: 'h', id: 'learn-heading', className: 'page-title' }, 'Learn'),
    h('p', { key: 'lede', className: 'page-lede' },
      'Missions sequence real work into chapters and verify your own artefacts. Progress is stored locally and never sent as telemetry.'),
  ];

  const card: ReactNode[] = [
    h('span', { key: 't', className: 'lm-mission-title' }, mission.title),
    h('span', { key: 'id', className: 'lm-mission-id ov-muted' }, mission.id),
    h('p', { key: 'c', className: 'lm-mission-cost' }, mission.costLine),
    h('p', { key: 'o', className: 'lm-mission-objectives ov-muted' }, mission.objectives.join(' · ')),
    h('p', { key: 'ch', className: 'lm-mission-chapters ov-muted' },
      `${mission.chapters.length} chapters: ${mission.chapters.map((c) => c.title).join(', ')}`),
  ];

  if (projectId === '') {
    card.push(h('div', { key: 'state' },
      statePanel('Select a project', 'Choose a project above to see your mission progress for it. Nothing is enrolled or changed.') as ReactNode));
  } else if (loading && outcome === null) {
    card.push(h('div', { key: 'state', className: 'gb-empty', role: 'status' },
      h('p', null, 'Checking mission progress…')));
  } else if (outcome?.kind === 'unavailable') {
    card.push(h('div', { key: 'state' },
      statePanel('Mission progress unavailable', outcome.message, onRetry) as ReactNode));
  } else if (outcome?.kind === 'not-enrolled') {
    const enrolChildren: ReactNode[] = [
      h('p', { key: 't' }, 'Not enrolled yet'),
      h('p', { key: 'b', className: 'ov-muted' },
        'Enrol on the local route to start — no account, hosting or model is needed, and no progress is recorded until you act.'),
    ];
    if (canWrite && onEnrol !== undefined) {
      enrolChildren.push(h('button', {
        key: 'e', type: 'button', className: btnClass('primary', 'lm-enrol-btn'),
        'aria-label': `Enrol in ${mission.title} on the local route`,
        onClick: () => onEnrol('local'),
      }, 'Enrol (local route)'));
    }
    card.push(h('div', { key: 'state', className: 'lm-not-enrolled', role: 'status' }, enrolChildren as ReactNode));
  } else if (outcome?.kind === 'enrolled') {
    const summary = missionProgressSummary(outcome.snapshot);
    const nextTitle = nextChapterTitle(mission.chapters, summary.nextChapterId);
    const progressLine = summary.nextChapterId === null
      ? `${summary.doneCount} of ${summary.totalChapters} chapters verified or completed — every chapter passed its checks.`
      : `${summary.doneCount} of ${summary.totalChapters} chapters verified or completed. Next: ${nextTitle ?? summary.nextChapterId}.`;
    const stateChildren: ReactNode[] = [
      h('p', { key: 'p' }, progressLine),
      h('p', { key: 'm', className: 'ov-muted' },
        `Pinned mission version ${summary.missionVersion} · completion path: ${summary.completionPath}`),
    ];
    if (onOpenMission !== undefined) {
      stateChildren.push(h('button', {
        key: 'o', type: 'button', className: btnClass('primary', 'lm-open-btn'),
        'aria-label': `Open mission ${mission.title}`,
        onClick: onOpenMission,
      }, 'Open mission'));
    }
    card.push(h('div', { key: 'state', className: 'lm-enrolled' }, stateChildren as ReactNode));
  }

  children.push(h('div', { key: 'card', className: 'lm-mission-card' }, card as ReactNode));
  if (milestones !== undefined) {
    children.push(milestonesSurface(milestones, reducedMotion === true));
  }

  return h(
    'section',
    { className: 'panel lm-panel', 'aria-labelledby': 'learn-heading' },
    children as ReactNode,
  );
}

export interface MissionViewProps {
  mission: MissionCatalogueEntry;
  /** Server snapshot verbatim, or null (loading / not enrolled / down). */
  snapshot: MissionProgressSnapshotView | null;
  /** Classified outcome when there is no snapshot to show. */
  outcome?: MissionOutcome | null | undefined;
  loading: boolean;
  canWrite: boolean;
  /** Latest verify result, rendered verbatim under its chapter. */
  verifyResult?: MissionVerifyOutcomeView | null | undefined;
  /** Latest refused mutation message, verbatim (409/400 detail). */
  actionFailure?: string | null | undefined;
  /** Chapter verb chosen by the learner (start/verify/block/complete/reopen). */
  onChapterAction?: ((chapterId: string, action: MissionChapterAction) => void) | undefined;
  /** Open verify form (learn-verify-inputs): the inputs the chapter's checks need. */
  verifyDraft?: VerifyDraft | null | undefined;
  onVerifyDraftChange?: ((param: VerifyInputField['param'], value: string | boolean) => void) | undefined;
  /** Send verify with this body (confirmed / path / change / testCommand argv / url). */
  onVerifySubmit?: ((chapterId: string, body: Record<string, unknown>) => void) | undefined;
  onVerifyCancel?: (() => void) | undefined;
  /** Derived milestones to label under the chapters (task 3.4 CORE);
   *  absent renders no milestone surface. */
  milestones?: readonly MissionMilestoneView[] | undefined;
  /** Reduced-motion preference for the milestone flow seam. */
  reducedMotion?: boolean | undefined;
  /** Authored playground to present (tasks 5.1/5.2); absent renders no
   *  playground surface. stepIndex defaults to the seeded stop. */
  playground?: MissionPlaygroundView | undefined;
  playgroundStepIndex?: number | undefined;
  /** Missing browser runtime name naming the text fallback (task 5.2). */
  fallbackRuntime?: string | null | undefined;
  /** Verified Group A frame to embed (learning-playgrounds 3.1); absent
   *  renders no iframe — the text alternative/fallback stays. */
  playgroundFrame?: PlaygroundFrameViewModel | undefined;
  /** Settled availability outcome (3.2): text-alternative names the
   *  missing runtime; a ready frame projects to `playgroundFrame`. */
  playgroundAvailability?: PlaygroundAvailabilityView | undefined;
  /** Five-action control dispatch; absent renders no controls. */
  onPlaygroundAction?: ((action: MissionPlaygroundAction) => void) | undefined;
  /** Settled debug-lab record to label on this surface (task 5.2);
   *  absent renders no debug-lab surface. */
  debugLab?: MissionDebugLabView | undefined;
  /** Settled failure-lab record to label on this surface (task 5.2);
   *  absent renders no failure-lab surface. */
  failureLab?: MissionFailureLabView | undefined;
  /** Lab snapshot-reset dispatch (task 5.2); absent renders no reset button. */
  onLabReset?: ((instanceId: string) => void) | undefined;
  /** Settled AI-engineering exercise record to label on this surface
   *  (learning-ai-engineering task 5.2); absent renders no exercise surface. */
  aiEngineering?: MissionAiEngineeringView | undefined;
  /** Installed lesson/brief/glossary text; absent or null shows none. */
  content?: MissionContentView | null | undefined;
  notes?: readonly MissionNoteView[] | undefined;
  onAddNote?: ((text: string) => void) | undefined;
  onInterview?: ((briefId: string) => void) | undefined;
  onMentor?: ((chapterId: string) => void) | undefined;
  onReset?: (() => void) | undefined;
  onBack?: (() => void) | undefined;
  onRetry?: (() => void) | undefined;
}

/** One collapsible markdown document (lesson, brief, glossary). */
function doc(key: string, summary: string, markdown: string, open: boolean, extra?: ReactNode): ReactElement {
  return h('details', { key, className: 'lm-doc', open },
    h('summary', null, summary),
    h('div', { className: 'lm-doc-body' }, h(MarkdownWithDiagrams, { source: markdown })),
    extra);
}

/** Stakeholder briefs (synthetic, interviewable) and the glossary. */
function referenceSurface(content: MissionContentView, onInterview: ((briefId: string) => void) | undefined, canWrite: boolean): ReactElement {
  return h('div', { key: 'reference', className: 'lm-reference' },
    h('h3', { className: 'kn-subhead' }, 'Stakeholder briefs'),
    h('p', { className: 'ov-muted' }, 'Synthetic stakeholders for this simulation. Interview opens a chat on your chat route that is given only that brief.'),
    content.briefs.map((b) => h('div', { key: b.id, className: 'lm-brief' },
      doc('d', `${b.title} (synthetic)`, b.markdown, false),
      onInterview === undefined ? null : h('button', {
        type: 'button', className: btnClass('secondary', 'lm-chapter-btn'), disabled: !canWrite,
        'aria-label': `Interview ${b.title}`, onClick: () => onInterview(b.id),
      }, 'Interview'))),
    content.glossary === null ? null : doc('glossary', 'Glossary', content.glossary, false));
}

/** The learner's own research notes: stored locally, never sent to a model. */
function notesSurface(notes: readonly MissionNoteView[], onAddNote: ((text: string) => void) | undefined, canWrite: boolean): ReactElement {
  return h('div', { key: 'notes', className: 'lm-notes' },
    h('h3', { className: 'kn-subhead' }, 'Research notes'),
    h('p', { className: 'ov-muted' }, 'Paste what you found. Notes stay on this device, are treated as untrusted and are never sent to a model.'),
    notes.length === 0 ? null : h('ul', { className: 'lm-note-list' },
      notes.map((n, i) => h('li', { key: i },
        h('span', { className: 'ov-muted' }, `${n.at.slice(0, 10)} `),
        h('span', { className: 'lm-note-text' }, n.text)))),
    onAddNote === undefined ? null : h('form', {
      onSubmit: (e: { preventDefault: () => void; currentTarget: HTMLFormElement }) => {
        e.preventDefault();
        const form = e.currentTarget;
        const text = String(new FormData(form).get('note') ?? '').trim();
        if (text === '') return;
        onAddNote(text);
        form.reset();
      },
    },
      h('textarea', { name: 'note', 'aria-label': 'Research note', maxLength: 4000, rows: 3, disabled: !canWrite }),
      h('button', { type: 'submit', className: btnClass('secondary', 'lm-chapter-btn'), disabled: !canWrite }, 'Save note')));
}

/** The mission surface: every chapter in pack order with its server state. */
/** Inline verify inputs for one chapter card (learn-verify-inputs); Verify sends them, Cancel closes. */
function verifyForm(
  chapter: { id: string; title: string; checks: string[] },
  draft: VerifyDraft,
  canWrite: boolean,
  onChange: MissionViewProps['onVerifyDraftChange'],
  onSubmit: MissionViewProps['onVerifySubmit'],
  onCancel: MissionViewProps['onVerifyCancel'],
): ReactElement {
  const fields = verifyInputFields(chapter.checks);
  const body = verifyRequestBody(fields, draft.values);
  const controls: ReactNode[] = fields.map((f) => {
    const id = `lm-verify-${chapter.id}-${f.param}`;
    if (f.kind === 'checkbox') {
      return h('label', { key: f.param, className: 'field-check', htmlFor: id },
        h('input', {
          id, type: 'checkbox', checked: draft.values[f.param] === true, disabled: !canWrite,
          onChange: (e: { target: { checked: boolean } }) => onChange?.(f.param, e.target.checked),
        }),
        f.label);
    }
    const value = typeof draft.values[f.param] === 'string' ? draft.values[f.param] as string : '';
    return h(Field, {
      key: f.param, id, label: f.label, value, disabled: !canWrite,
      hint: f.param === 'testCommand'
        ? `Sent as argv, never through a shell: ${JSON.stringify(splitTestCommand(value))}`
        : undefined,
      onChange: (v: string) => onChange?.(f.param, v),
    });
  });
  controls.push(h('div', { key: 'btns', className: 'lm-chapter-actions' },
    h('button', {
      type: 'submit', className: btnClass('primary', 'lm-chapter-btn'),
      disabled: !canWrite || body === null,
      'aria-label': `Verify chapter ${chapter.id}`,
    }, 'Verify'),
    h('button', {
      type: 'button', className: btnClass('secondary', 'lm-chapter-btn'),
      onClick: () => onCancel?.(),
    }, 'Cancel')));
  return h('form', {
    key: 'vf', className: 'lm-verify-form', 'aria-label': `Verify inputs for ${chapter.title}`,
    onSubmit: (e: { preventDefault: () => void }) => {
      e.preventDefault();
      if (body !== null) onSubmit?.(chapter.id, body);
    },
  }, controls as ReactNode);
}

export function MissionView(props: MissionViewProps): ReactElement {
  const { mission, snapshot, outcome, loading, canWrite, verifyResult, actionFailure, onChapterAction, verifyDraft, onVerifyDraftChange, onVerifySubmit, onVerifyCancel, milestones, reducedMotion, playground, playgroundStepIndex, fallbackRuntime, playgroundFrame, playgroundAvailability, onPlaygroundAction, debugLab, failureLab, onLabReset, aiEngineering, content, notes, onAddNote, onInterview, onMentor, onReset, onBack, onRetry } = props;
  // Availability (3.2): an explicit text-alternative outcome names the
  // missing runtime even when the legacy fallbackRuntime string is
  // absent; a ready-frame outcome embeds the frame unless superseded.
  const availability: PlaygroundAvailabilityView | undefined = playgroundAvailability;
  const effectiveFallback = fallbackRuntime ?? fallbackRuntimeFor(availability);
  const effectiveFrame: PlaygroundFrameViewModel | undefined = playgroundFrame
    ?? (availability?.kind === 'frame' ? availability : undefined);
  const children: ReactNode[] = [
    h('h1', { key: 'h', id: 'mission-heading', className: 'page-title' }, mission.title),
    h('p', { key: 'id', className: 'ov-muted' }, `${mission.id} · ${mission.costLine}`),
  ];

  if (onBack !== undefined) {
    children.push(h('button', {
      key: 'back', type: 'button', className: btnClass('secondary', 'lm-back-btn'),
      onClick: onBack,
    }, 'Back to Learn'));
  }

  if (loading && snapshot === null) {
    children.push(h('div', { key: 'loading', className: 'gb-empty', role: 'status' },
      h('p', null, 'Checking mission progress…')));
  } else if (snapshot === null && outcome?.kind === 'unavailable') {
    children.push(h('div', { key: 'error' },
      statePanel('Mission progress unavailable', outcome.message, onRetry) as ReactNode));
  } else if (snapshot === null) {
    children.push(h('div', { key: 'empty', className: 'gb-empty', role: 'status' },
      h('p', null, 'Not enrolled yet'),
      h('p', { className: 'ov-muted' }, 'Enrol from the Learn view first — chapter states appear here once the server records them.')));
  } else {
    const summary = missionProgressSummary(snapshot);
    const byId = new Map(snapshot.chapters.map((c) => [c.chapterId, c]));
    children.push(h('p', { key: 'summary', className: 'lm-summary' },
      `${summary.doneCount} of ${summary.totalChapters} chapters verified or completed · pinned version ${summary.missionVersion} · ${summary.completionPath} route`));

    if (actionFailure !== undefined && actionFailure !== null && actionFailure !== '') {
      children.push(h('div', { key: 'failure', className: 'lm-action-failure', role: 'alert' },
        h('p', null, actionFailure)));
    }

    const rows = mission.chapters.map((chapter) => {
      const progress = byId.get(chapter.id);
      const state = progress?.state ?? 'not-started';
      const cell: ReactNode[] = [
        h('span', { key: 't', className: 'lm-chapter-title' }, `${chapter.title} `),
        h('span', { key: 's', className: `kn-tag lm-state-tag lm-state-${state}` }, chapterStateLabel(state)),
        h('span', { key: 'ck', className: 'lm-chapter-checks ov-muted' }, ` Checks: ${chapter.checks.join(', ')}`),
      ];
      const lesson = content?.chapters.find((c) => c.id === chapter.id);
      if (lesson) {
        cell.push(doc('lesson', 'Read lesson', lesson.markdown, chapter.id === summary.nextChapterId,
          h('div', null,
            lesson.evidence.length === 0 ? null : h('p', { className: 'ov-muted' }, `Evidence to produce: ${lesson.evidence.join(', ')}`),
            onMentor === undefined ? null : h('button', {
              type: 'button', className: btnClass('secondary', 'lm-chapter-btn'), disabled: !canWrite,
              'aria-label': `Ask mentor about chapter ${chapter.id}`, onClick: () => onMentor(chapter.id),
            }, 'Ask mentor'))));
      }
      if (progress !== null && progress !== undefined && progress.detail !== null && progress.detail !== '') {
        cell.push(h('p', { key: 'd', className: 'lm-chapter-detail ov-muted' }, progress.detail));
      }
      if (progress !== undefined && progress.evidence.length > 0) {
        cell.push(h('p', { key: 'e', className: 'lm-chapter-evidence ov-muted' },
          `Evidence: ${progress.evidence.join(', ')}`));
      }
      if (verifyResult !== undefined && verifyResult !== null && verifyResult.chapterId === chapter.id) {
        const resultLine = verifyResult.passed
          ? 'Checks passed — this chapter is now verified.'
          : 'Checks did not pass — the chapter stays open.';
        const resultRows = verifyResult.results.map((r, i) =>
          h('li', { key: i },
            `${r.check}: ${r.passed ? 'passed' : 'failed'}${r.reason !== null ? ` (${r.reason})` : ''} — ${r.detail}`));
        cell.push(h('div', { key: 'vr', className: 'lm-verify-result', role: 'status' },
          h('p', { className: 'lm-verify-line' }, resultLine),
          resultRows.length > 0 ? h('ul', { className: 'lm-verify-results' }, resultRows as ReactNode) : null));
      }
      if (verifyDraft !== undefined && verifyDraft !== null && verifyDraft.chapterId === chapter.id) {
        cell.push(verifyForm(chapter, verifyDraft, canWrite, onVerifyDraftChange, onVerifySubmit, onVerifyCancel));
      } else if (onChapterAction !== undefined) {
        const actions = chapterActions(state);
        if (actions.length > 0) {
          const buttons = actions.map((action) =>
            h('button', {
              key: action,
              type: 'button',
              className: btnClass(action === 'verify' || action === 'start' ? 'primary' : 'secondary', 'lm-chapter-btn'),
              disabled: !canWrite,
              'aria-label': `${CHAPTER_ACTION_LABELS[action]} chapter ${chapter.id}`,
              onClick: () => onChapterAction(chapter.id, action),
            }, CHAPTER_ACTION_LABELS[action]));
          cell.push(h('div', { key: 'a', className: 'lm-chapter-actions' }, buttons as ReactNode));
        }
      }
      return h('li', { key: chapter.id, className: 'lm-chapter' }, cell as ReactNode);
    });
    children.push(h('ol', { key: 'list', className: 'lm-chapter-list' }, rows as ReactNode));

    if (milestones !== undefined) {
      children.push(milestonesSurface(milestones, reducedMotion === true));
    }

    if (playground !== undefined) {
      children.push(playgroundSurface(
        playground,
        playgroundStepIndex ?? 0,
        reducedMotion === true,
        effectiveFallback,
        canWrite,
        onPlaygroundAction,
        effectiveFrame,
        availability?.kind === 'text-alternative' ? availability.textAlternative : undefined,
      ));
    }

    if (debugLab !== undefined) {
      children.push(debugLabSurface(debugLab, reducedMotion === true, canWrite, onLabReset));
    }

    if (failureLab !== undefined) {
      children.push(failureLabSurface(failureLab, reducedMotion === true, canWrite, onLabReset));
    }

    if (aiEngineering !== undefined) {
      children.push(aiEngineeringSurface(aiEngineering, reducedMotion === true));
    }

    if (onReset !== undefined) {
      children.push(h('div', { key: 'reset', className: 'lm-reset' },
        h('p', { className: 'ov-muted' },
          'Reset removes the stored mission progress only — your project files are untouched.'),
        h('button', {
          type: 'button', className: btnClass('destructive', 'lm-reset-btn'),
          disabled: !canWrite,
          'aria-label': `Reset progress in ${mission.title}`,
          onClick: onReset,
        }, 'Reset mission progress')));
    }

    if (content) {
      children.push(referenceSurface(content, onInterview, canWrite));
      children.push(notesSurface(notes ?? [], onAddNote, canWrite));
    }
  }

  return h(
    'section',
    { className: 'panel lm-panel', 'aria-labelledby': 'mission-heading' },
    children as ReactNode,
  );
}
