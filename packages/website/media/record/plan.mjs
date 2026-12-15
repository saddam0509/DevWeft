// Recording plan for the website product tour (website-v2-story task 4.1).
//
// Pure data + validation, no side effects on import: `record.mjs` executes
// this plan against a seeded demo home, and `--dry-run` prints it. The
// chapter order and labels mirror the Web UI shell (packages/web/src/
// sections.ts AREAS and palette.ts tabLabel): sidebar area buttons by
// accessible name, then the area tab by its renamed tab label.
//
// Media targets (task 4.2, not this prep task): 1440x900 dark, each chapter
// 10-20s, WebM AV1 + MP4 H.264 fallback, posters, WebVTT captions.

export const VIEWPORT = { width: 1440, height: 900 };

/**
 * One scripted step. `actions` use accessible-name selectors only (role +
 * name), never CSS classes, so a restyle cannot silently break the tour.
 * `expectText` substrings must appear in the page body text after the step;
 * a missing expectation fails the step instead of faking a pass. A step with
 * no actions is a pure dwell (let the viewer read the page) and still
 * verifies `expectText`.
 */
export const CHAPTERS = [
  {
    id: 'overview',
    title: 'Overview',
    note: 'Landing dashboard: project health at a glance.',
    steps: [
      { id: 'overview-land', actions: [{ click: { role: 'button', name: 'Overview' } }], pauseMs: 5000, expectText: ['Overview'] },
      { id: 'overview-dwell', actions: [], pauseMs: 7000, expectText: ['Overview'] },
    ],
  },
  {
    id: 'tasks',
    title: 'Tasks',
    note: 'Task list with lifecycle states from the seeded demo project.',
    steps: [
      { id: 'tasks-open', actions: [{ click: { role: 'button', name: 'Tasks & reviews' } }], pauseMs: 3000, expectText: ['Tasks'] },
      { id: 'tasks-tab', actions: [{ click: { role: 'tab', name: 'Tasks' } }], pauseMs: 5000, expectText: ['Tasks'] },
      { id: 'tasks-dwell', actions: [], pauseMs: 4000, expectText: ['Tasks'] },
    ],
  },
  {
    id: 'review',
    title: 'Review',
    note: 'Approvals (review queue) tab of the Tasks & reviews area.',
    steps: [
      { id: 'review-open', actions: [{ click: { role: 'button', name: 'Tasks & reviews' } }], pauseMs: 3000, expectText: ['Approvals'] },
      { id: 'review-tab', actions: [{ click: { role: 'tab', name: 'Approvals' } }], pauseMs: 5000, expectText: ['Approvals'] },
      { id: 'review-dwell', actions: [], pauseMs: 4000, expectText: ['Approvals'] },
    ],
  },
  {
    id: 'agents',
    title: 'Agents',
    note: 'Workers tab (agents section) of the Agents area.',
    steps: [
      { id: 'agents-open', actions: [{ click: { role: 'button', name: 'Agents' } }], pauseMs: 3000, expectText: ['Workers'] },
      { id: 'agents-tab', actions: [{ click: { role: 'tab', name: 'Workers' } }], pauseMs: 5000, expectText: ['Workers'] },
      { id: 'agents-dwell', actions: [], pauseMs: 4000, expectText: ['Workers'] },
    ],
  },
  {
    id: 'providers',
    title: 'Providers',
    note: 'Connections tab (providers section) of the Providers area.',
    steps: [
      { id: 'providers-open', actions: [{ click: { role: 'button', name: 'Providers' } }], pauseMs: 3000, expectText: ['Connections'] },
      { id: 'providers-tab', actions: [{ click: { role: 'tab', name: 'Connections' } }], pauseMs: 5000, expectText: ['Connections'] },
      { id: 'providers-dwell', actions: [], pauseMs: 4000, expectText: ['Connections'] },
    ],
  },
];

/** Deferred to task 4.2: a real PTY capture (no fake terminal frames). */
export const DEFERRED = [
  {
    id: 'terminal',
    title: 'Terminal (TUI)',
    reason:
      'Recorded in task 4.2 from a real PTY session. Prep found `script` (util-linux) on PATH but no asciinema and no ffmpeg on this machine; 4.2 must install/approve tooling or capture via Playwright video of a spawned TUI. The tour must never show invented terminal output.',
  },
  {
    id: 'encode',
    title: 'Encode, posters, captions',
    reason:
      'Task 4.2: scrub, then encode WebM (AV1) + MP4 (H.264), posters and WebVTT, each video under 4 MB. ffmpeg is not installed on this machine (checked 2026-12-15); installing it is an owner/dependency decision, not part of this prep task.',
  },
];

/** Validate the plan shape; returns a list of problems (empty = valid). */
export function validatePlan(chapters = CHAPTERS) {
  const errors = [];
  if (!Array.isArray(chapters) || chapters.length === 0) {
    return ['plan has no chapters'];
  }
  const ids = new Set();
  for (const chapter of chapters) {
    if (!chapter.id || !chapter.title) errors.push(`chapter missing id/title: ${JSON.stringify(chapter).slice(0, 80)}`);
    if (ids.has(chapter.id)) errors.push(`duplicate chapter id: ${chapter.id}`);
    ids.add(chapter.id);
    if (!Array.isArray(chapter.steps) || chapter.steps.length === 0) {
      errors.push(`chapter ${chapter.id} has no steps`);
      continue;
    }
    const totalMs = chapter.steps.reduce((sum, s) => sum + (s.pauseMs ?? 0), 0);
    if (totalMs < 10_000 || totalMs > 20_000) {
      errors.push(`chapter ${chapter.id} pause total ${totalMs}ms outside the 10-20s tour budget`);
    }
    for (const step of chapter.steps) {
      if (!step.id || !Array.isArray(step.actions)) {
        errors.push(`step missing id/actions in chapter ${chapter.id}`);
        continue;
      }
      if (!Array.isArray(step.expectText) || step.expectText.length === 0) {
        errors.push(`step ${step.id} has no expectText (a recording step must verify visible content)`);
      }
      for (const action of step.actions) {
        const click = action?.click;
        if (!click?.role || !click?.name) {
          errors.push(`step ${step.id} action is not a role+name click: ${JSON.stringify(action).slice(0, 80)}`);
        }
      }
    }
  }
  return errors;
}

/** Human-readable dry-run listing of the plan. */
export function formatPlan(chapters = CHAPTERS) {
  const lines = [
    `Recording plan: ${chapters.length} chapters, viewport ${VIEWPORT.width}x${VIEWPORT.height} (dark)`,
  ];
  for (const chapter of chapters) {
    const total = chapter.steps.reduce((sum, s) => sum + (s.pauseMs ?? 0), 0);
    lines.push(`\n[${chapter.id}] ${chapter.title} — ${chapter.note} (${(total / 1000).toFixed(1)}s)`);
    for (const step of chapter.steps) {
      const acts = step.actions.length === 0
        ? 'dwell'
        : step.actions.map((a) => `click ${a.click.role} "${a.click.name}"`).join('; ');
      lines.push(`  - ${step.id}: ${acts}; pause ${step.pauseMs}ms; expect ${step.expectText.map((t) => `"${t}"`).join(', ')}`);
    }
  }
  for (const deferred of DEFERRED) {
    lines.push(`\n[deferred] ${deferred.title}: ${deferred.reason}`);
  }
  return lines.join('\n');
}
