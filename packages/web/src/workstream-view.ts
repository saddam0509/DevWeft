// Overview workstream panel (R-H08, DESIGN §06): compact table of the
// selected project's most recent tasks — Task (id · title), State,
// Owner, Updated — with a "View all N tasks" link into Tasks. JSX-free
// so node --test can server-render it; all values are inert text. It
// reuses the `tasks-table` class so the phone card layout applies.
import { createElement, type ReactElement } from 'react';
import type { TaskSummary } from './api.ts';
import type { FailureState } from './failure.ts';
import { StateChip } from './state-chip.ts';
import { taskAgeSource, taskTitle, workstreamRows } from './tasks-model.ts';
import { absoluteTime, relativeTime } from './time.ts';

const h = createElement;
export const WORKSTREAM_LIMIT = 8;

export function WorkstreamPanel({
  projectId,
  tasks,
  failure,
  onOpenTask,
  onViewAll,
  now,
}: {
  projectId: string;
  /** null while loading (or after a failure). */
  tasks: readonly TaskSummary[] | null;
  failure: FailureState | null;
  onOpenTask: (taskId: string) => void;
  onViewAll?: () => void;
  now?: number;
}): ReactElement {
  const stamp = now ?? Date.now();
  let body: ReactElement;
  if (projectId === '') {
    body = h('p', { role: 'status' }, 'Select or register a project to see its tasks.');
  } else if (failure) {
    body = h('p', { role: 'status' }, failure.message);
  } else if (tasks === null) {
    body = h('p', { role: 'status' }, 'Loading tasks…');
  } else if (tasks.length === 0) {
    body = h('p', { role: 'status' }, 'No tasks in this project yet.');
  } else {
    const { rows, total } = workstreamRows(tasks, WORKSTREAM_LIMIT);
    body = h(
      'div',
      null,
      h(
        'div',
        { className: 'tasks-table-wrap' },
        h(
          'table',
          { className: 'tasks-table workstream-table' },
          h('thead', null, h('tr', null,
            h('th', { scope: 'col' }, 'Task'),
            h('th', { scope: 'col' }, 'State'),
            h('th', { scope: 'col' }, 'Owner'),
            h('th', { scope: 'col' }, 'Updated'),
          )),
          h('tbody', null, rows.map((task) => {
            const source = taskAgeSource(task);
            const absolute = absoluteTime(source);
            return h(
              'tr',
              { key: task.id, className: 'task-row' },
              h('td', { 'data-label': 'Task', className: 'task-title', title: taskTitle(task) },
                h('button', {
                  type: 'button',
                  className: 'task-link',
                  'aria-label': `Open task ${task.id}`,
                  onClick: () => onOpenTask(task.id),
                }, h('span', { className: 'task-id' }, task.id), ` · ${taskTitle(task)}`)),
              h('td', { 'data-label': 'State' }, h(StateChip, { state: task.status })),
              h('td', { 'data-label': 'Owner' }, task.owner
                ? task.owner
                : h('span', { className: 'cell-empty', 'aria-label': 'no owner' }, '—')),
              h('td', { 'data-label': 'Updated' }, h('time', {
                dateTime: absolute === '' ? undefined : new Date(source as string | number).toISOString(),
                title: absolute || undefined,
                className: 'task-age',
              }, relativeTime(source, stamp))),
            );
          })),
        ),
      ),
      onViewAll
        ? h('p', { className: 'workstream-more' },
            h('button', { type: 'button', className: 'task-link', onClick: onViewAll }, `View all ${total} tasks`))
        : null,
    );
  }
  return h('div', { className: 'panel workstream-panel', role: 'group', 'aria-labelledby': 'workstream-heading' },
    h('h3', { id: 'workstream-heading', className: 'section-label' }, projectId === '' ? 'Workstream' : `Workstream · ${projectId}`),
    body,
  );
}
