// R-H13 task-scoped conversation (brand guide §05): the merged controller
// evidence for one task plus a composer for owner steering notes. JSX-free
// so `node --test` can server-render it; state lives in tasks-sheet.tsx.
// Delivery is pull-based: a note reaches the worker only when it next calls
// the controller, and the copy says so — never "sent to the agent".
import { createElement, type ReactElement } from 'react';
import type { ConversationEntry } from './api.ts';
import { absoluteTime, relativeTime } from './time.ts';

const h = createElement;

export const NOTE_MAX = 2000;
// Notes are read only by a worker attempt, so a task is steerable only while another attempt can still run (R-K16 F4).
const STEERABLE = new Set(['draft', 'ready', 'leased', 'running', 'checkpointed', 'blocked', 'retryable']);

function scrollToNewest(el: HTMLOListElement | null): void {
  if (el) el.scrollTop = el.scrollHeight;
}

export function isTerminalStatus(status: string | undefined): boolean {
  return status !== undefined && !STEERABLE.has(status);
}

export function actorLabel(entry: ConversationEntry): string {
  if (entry.kind === 'note') return 'Owner';
  if (entry.kind === 'checkpoint' || entry.kind === 'progress') return 'Worker';
  return 'Controller';
}

/** Trimmed, control-stripped text the composer would send ('' = nothing to send). */
export function composedText(raw: string): string {
  // eslint-disable-next-line no-control-regex
  return raw.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').trim();
}

export function canSend(raw: string, status: string | undefined, sending: boolean): boolean {
  const t = composedText(raw);
  return !sending && !isTerminalStatus(status) && t.length > 0 && t.length <= NOTE_MAX;
}

export interface ConversationProps {
  entries: readonly ConversationEntry[];
  status: string | undefined;
  draft: string;
  sending: boolean;
  error: string | null;
  now?: number;
  onDraft: (value: string) => void;
  onSend: () => void;
}

export function ConversationSection(p: ConversationProps): ReactElement {
  const stamp = p.now ?? Date.now();
  const terminal = isTerminalStatus(p.status);
  return h('section', { className: 'sheet-section conversation', 'aria-labelledby': 'task-sheet-conversation' },
    h('h3', { id: 'task-sheet-conversation' }, 'Conversation'),
    p.entries.length === 0
      ? h('p', { className: 'conversation-empty' }, 'No conversation yet. Controller events and your notes appear here.')
      // Keyed on the count with a stable ref: scrolls to the newest entry only when one arrives, not on each keystroke.
      : h('ol', { key: p.entries.length, ref: scrollToNewest, className: 'conversation-log', 'aria-label': 'Task conversation' },
          p.entries.map((e, i) => h('li', { key: i, className: `conversation-entry conversation-${e.kind}` },
            h('span', { className: 'conversation-meta' },
              h('strong', null, actorLabel(e)),
              ' ',
              h('time', { dateTime: new Date(e.at).toISOString(), title: absoluteTime(e.at) }, relativeTime(e.at, stamp)),
              e.kind === 'note'
                ? h('span', { className: `conversation-tag conversation-${e.delivered ? 'delivered' : 'pending'}` }, e.delivered ? 'delivered' : 'pending delivery')
                : null),
            h('span', { className: 'conversation-text' }, e.text)))),
    h('div', { className: 'conversation-composer' },
      h('label', { htmlFor: 'task-steer-input' }, 'Steer this task'),
      h('textarea', {
        id: 'task-steer-input',
        value: p.draft,
        rows: 3,
        maxLength: NOTE_MAX,
        placeholder: 'Steer the selected agent…',
        disabled: terminal,
        'aria-describedby': 'task-steer-help',
        onChange: (ev: { target: { value: string } }) => p.onDraft(ev.target.value),
        onKeyDown: (ev: { key: string; ctrlKey: boolean; metaKey: boolean; preventDefault(): void }) => {
          if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && canSend(p.draft, p.status, p.sending)) { ev.preventDefault(); p.onSend(); }
        },
      }),
      h('p', { id: 'task-steer-help', className: 'conversation-help' },
        terminal
          ? `This task is ${p.status}; no further worker attempt will read a note.`
          : 'Delivered when the worker next calls the controller; it cannot interrupt a running agent.'),
      p.error ? h('p', { role: 'alert', className: 'conversation-error' }, p.error) : null,
      h('div', { className: 'conversation-actions' },
        h('span', { className: 'conversation-count', 'aria-live': 'off' }, `${p.draft.length}/${NOTE_MAX}`),
        h('button', { type: 'button', className: 'btn btn-primary btn-sm', disabled: !canSend(p.draft, p.status, p.sending), onClick: p.onSend }, p.sending ? 'Sending…' : 'Send'))));
}
