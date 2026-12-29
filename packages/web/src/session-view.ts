// Session list, new-session form and terminal header (web-session-terminal).
// JSX-free so node --test can server-render it; every value is inert
// React text.
import { createElement, type ReactElement } from 'react';
import { TerminalSquare } from 'lucide-react';
import { btnClass, EmptyStateView } from './primitives-view.ts';
import { StatusBadge } from './state-chip.ts';
import { relativeTime } from './time.ts';
import { isLive, PHONE_KEYS, type CliOption, type SessionRow } from './session-model.ts';

const h = createElement;

type Change = { target: { value: string } };
const field = (id: string, label: string, control: ReactElement): ReactElement =>
  h('div', { className: 'field' }, h('label', { htmlFor: id, className: 'field-label' }, label), control);

export function SessionList({ rows, now, busy, onOpen, onKill, onRevive }: {
  rows: readonly SessionRow[] | null;
  now: number;
  busy: boolean;
  onOpen: (id: string) => void;
  onKill: (row: SessionRow) => void;
  onRevive: (id: string) => void;
}): ReactElement {
  if (rows === null) return h('p', { className: 'gp-muted', role: 'status' }, 'Loading sessions…');
  if (rows.length === 0) {
    return h(EmptyStateView, { icon: TerminalSquare, message: 'No sessions yet', body: 'Start a shell or an installed agent below and watch it here.' });
  }
  return h('ul', { className: 'st-list', 'aria-label': 'Sessions' }, rows.map((r) => {
    const name = r.name || r.agentId;
    return h('li', { key: r.id, className: `st-row${r.status === 'waiting' ? ' st-row-waiting' : ''}` },
      h('span', { className: 'st-who' },
        h('strong', null, name),
        h('span', { className: 'gp-muted' }, [r.agentId !== name ? r.agentId : null, r.model, r.id].filter(Boolean).join(' · '))),
      h(StatusBadge, { state: r.status }),
      h('span', { className: 'gp-muted st-age' }, relativeTime(r.createdAt, now)),
      h('span', { className: 'st-actions' },
        h('button', { type: 'button', className: btnClass('secondary'), 'aria-label': `Open session ${name} ${r.id}`, onClick: () => onOpen(r.id) }, 'Open'),
        isLive(r.status)
          ? h('button', { type: 'button', className: btnClass('secondary', 'btn-danger-text'), disabled: busy, 'aria-label': `Kill session ${name} ${r.id}`, onClick: () => onKill(r) }, 'Kill')
          : h('button', { type: 'button', className: btnClass('secondary'), disabled: busy, 'aria-label': `Revive session ${name} ${r.id}`, onClick: () => onRevive(r.id) }, 'Revive')));
  }));
}

export interface NewSessionValues { agentId: string; model: string; prompt: string }

export function NewSessionForm({ projectId, clis, values, busy, onChange, onSubmit }: {
  projectId: string;
  clis: readonly CliOption[];
  values: NewSessionValues;
  busy: boolean;
  onChange: (next: NewSessionValues) => void;
  onSubmit: () => void;
}): ReactElement {
  if (projectId === '') return h('p', { className: 'gp-muted' }, 'Select a project to start a session.');
  const options = [{ id: 'shell', label: 'Shell', models: [] as string[] }, ...clis.filter((c) => c.id !== 'shell')];
  const chosen = options.find((c) => c.id === values.agentId);
  const shell = values.agentId === 'shell';
  return h('form', { className: 'st-new', 'aria-label': 'New session', onSubmit: (e: { preventDefault: () => void }) => { e.preventDefault(); onSubmit(); } },
    h('h3', null, `New session in ${projectId}`),
    field('st-agent', 'Agent', h('select', { id: 'st-agent', value: values.agentId, onChange: (e: Change) => onChange({ ...values, agentId: e.target.value, model: '' }) },
      options.map((c) => h('option', { key: c.id, value: c.id }, c.label)))),
    shell ? null : field('st-model', 'Model (optional)', h('input', { id: 'st-model', value: values.model, list: 'st-models', onChange: (e: Change) => onChange({ ...values, model: e.target.value }) })),
    shell ? null : h('datalist', { id: 'st-models' }, (chosen?.models ?? []).map((m) => h('option', { key: m, value: m }))),
    shell ? null : field('st-prompt', 'First prompt (optional)', h('textarea', { id: 'st-prompt', rows: 3, value: values.prompt, onChange: (e: Change) => onChange({ ...values, prompt: e.target.value }) })),
    h('button', { type: 'submit', className: btnClass('primary'), disabled: busy }, busy ? 'Starting…' : 'Start session'));
}

/** Shown at phone width only (styles.css). Pointer-down keeps the terminal focused. */
export function KeyBar({ disabled, onKey }: { disabled: boolean; onKey: (data: string) => void }): ReactElement {
  return createElement('div', { className: 'st-keys', role: 'group', 'aria-label': 'Terminal keys' },
    PHONE_KEYS.map((k) => createElement('button', {
      key: k.label, type: 'button', className: btnClass('secondary'), disabled,
      'aria-label': `Send ${k.name}`,
      onPointerDown: (e: { preventDefault: () => void }) => e.preventDefault(),
      onClick: () => onKey(k.data),
    }, k.label)));
}
