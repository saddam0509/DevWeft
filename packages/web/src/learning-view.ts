// Learning panel markup (M11-01, DW-021/DW-003; ADR-019/041): JSX-free
// like tasks-view.ts so node --test can server-render it. Shows only
// when learning is on: the labelled explanation (or an explicit empty
// state), the Git command equivalent for the action in context (all
// aids when no action is named), and the guided-debugging checklist
// offer for a failed check. All payload text is inert (React escapes).
import { createElement, type ReactElement, type ReactNode } from 'react';
import {
  gitAidsForAction,
  isLearningVisible,
  learningExplanationLinkText,
  type LearningAidsView,
  type LearningChecklistView,
  type LearningExplanationView,
} from './learning.ts';

const h = createElement;

export interface LearningPanelProps {
  aids: LearningAidsView | null | undefined;
  explanations: readonly LearningExplanationView[];
  /** Git action in context (e.g. 'push'); absent shows every aid. */
  gitAction?: string | undefined;
  /** Failed check id in context; drives the checklist offer. */
  failedCheckId?: string | null;
  /** Full checklist steps when a payload carries them. */
  checklist?: LearningChecklistView | null;
}

/**
 * The learning aids panel embedded in the existing task/diff and
 * failure views — no separate learning surface. Returns null (renders
 * nothing) when learning is off or aids are absent (routes 501).
 */
export function LearningPanel({ aids, explanations, gitAction, failedCheckId, checklist }: LearningPanelProps): ReactElement | null {
  if (!isLearningVisible(aids)) return null;
  const children: ReactNode[] = [
    h('h3', { key: 'title', id: 'learning-heading' }, 'Learning aids'),
  ];

  if (explanations.length === 0) {
    children.push(h('p', { key: 'empty', className: 'learning-empty' }, 'No generated explanation stored for this task yet.'));
  } else {
    explanations.map((e, i) => {
      children.push(
        h(
          'div',
          { key: `exp-${i}`, className: 'learning-explanation' },
          h('p', null, h('span', { className: 'learning-label' }, 'generated'), ` ${learningExplanationLinkText(e)}`),
          h('p', null, e.text),
        ),
      );
    });
  }

  const gitAids = gitAidsForAction(aids, gitAction);
  gitAids.forEach((g, i) => {
    children.push(
      h(
        'p',
        { key: `git-${i}`, className: 'learning-git-aid' },
        h('code', null, g.command),
        ` — ${g.effect}`,
      ),
    );
  });

  if (checklist) {
    children.push(
      h(
        'div',
        { key: 'checklist', className: 'learning-checklist' },
        h('p', null, checklist.title),
        h('ol', null, checklist.steps.map((s, i) => h('li', { key: i }, s.text))),
      ),
    );
  } else if (aids?.checklistEntryPoint && failedCheckId) {
    children.push(
      h(
        'p',
        { key: 'checklist-offer', className: 'learning-checklist-offer' },
        `${aids.checklistEntryPoint.label} available for failed check ${failedCheckId}.`,
      ),
    );
  }

  return h('section', { className: 'learning-panel', 'aria-labelledby': 'learning-heading' }, children);
}
