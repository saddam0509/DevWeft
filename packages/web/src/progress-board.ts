// Agent progress board (agent-progress-board; owner design review
// 2026-12-23): one card per agent at work in the selected project —
// leased/running tasks (model from the lease owner via the dashboard's
// `agents`) and running/waiting live sessions. JSX-free so node --test
// can server-render it; every value is inert React text.
import { createElement, type ReactElement } from 'react';
import type { TaskSummary } from './api.ts';
import type { DashboardAgent } from './dashboard.ts';
import { taskTitle } from './tasks-model.ts';

const h = createElement;

/** The `/v1/sessions` fields the board reads. */
export interface BoardSession {
  id: string;
  projectId: string;
  taskId: string | null;
  agentId: string;
  model: string | null;
  name?: string | null;
  status: string;
  createdAt: number;
  updatedAt: number;
}

export interface BoardCard {
  key: string;
  kind: 'worker' | 'session';
  /** Agent family shown on the avatar: `omniroute`, `claude-code`, `agy`… */
  agent: string;
  model: string | null;
  title: string;
  taskId: string | null;
  sessionId: string | null;
  /** running | waiting | leased */
  state: string;
  startedAt: number | null;
  attempt: number | null;
  /** Latest live activity line for the task, when one arrived this visit. */
  activity: string | null;
}

/** Agent family → hue class (brand-safe accents; unknown agents share one). */
const AGENT_HUES: Record<string, string> = {
  'claude-code': 'claude', claude: 'claude', codex: 'codex', opencode: 'opencode', omniroute: 'opencode',
  grok: 'grok', agy: 'gemini', antigravity: 'gemini', gemini: 'gemini', cursor: 'cursor', 'cursor-agent': 'cursor',
  ollama: 'local', 'lm-studio': 'local', shell: 'shell',
};
export function agentHue(agent: string): string {
  return AGENT_HUES[agent.toLowerCase()] ?? 'other';
}

const ACTIVE_TASK = new Set(['leased', 'running']);
const LIVE_SESSION = new Set(['running', 'waiting']);

export function boardCards(input: {
  projectId: string;
  tasks: readonly TaskSummary[] | null;
  agents: readonly DashboardAgent[];
  sessions: readonly BoardSession[];
  activity?: ReadonlyMap<string, string>;
}): BoardCard[] {
  const { projectId, tasks, agents, sessions, activity } = input;
  const byId = new Map((tasks ?? []).map((t) => [t.id, t]));
  const inProject = (taskId: string) => projectId === '' || byId.has(taskId);
  const cards: BoardCard[] = [];
  const seen = new Set<string>();
  for (const a of agents) {
    if (!inProject(a.taskId)) continue;
    seen.add(a.taskId);
    const started = a.startedAt === null ? NaN : Date.parse(a.startedAt);
    const task = byId.get(a.taskId);
    cards.push({
      key: `w-${a.taskId}`, kind: 'worker', agent: a.model.split('/')[0] || 'worker', model: a.model || null,
      title: a.title || (task ? taskTitle(task) : a.taskId), taskId: a.taskId, sessionId: null,
      state: a.state, startedAt: Number.isNaN(started) ? null : started, attempt: a.attempt, activity: activity?.get(a.taskId) ?? null,
    });
  }
  // A task can be leased before the dashboard reports its launch: still a card.
  for (const t of tasks ?? []) {
    if (!ACTIVE_TASK.has(t.status) || seen.has(t.id)) continue;
    const owner = t.owner ?? t.model ?? '';
    cards.push({
      key: `w-${t.id}`, kind: 'worker', agent: owner.split('/')[0] || 'worker', model: owner || null,
      title: taskTitle(t), taskId: t.id, sessionId: null, state: t.status, startedAt: null,
      attempt: t.attempt ?? null, activity: activity?.get(t.id) ?? null,
    });
  }
  for (const s of sessions) {
    // A plain shell is a terminal, not agent work: it stays under Agents → Sessions.
    if (!LIVE_SESSION.has(s.status) || s.agentId === 'shell' || (projectId !== '' && s.projectId !== projectId)) continue;
    const task = s.taskId ? byId.get(s.taskId) : undefined;
    cards.push({
      key: `s-${s.id}`, kind: 'session', agent: s.agentId, model: s.model,
      title: task ? taskTitle(task) : `Live session · ${s.name || s.agentId}`, taskId: s.taskId, sessionId: s.id,
      state: s.status, startedAt: s.createdAt, attempt: null, activity: s.taskId ? activity?.get(s.taskId) ?? null : null,
    });
  }
  // Waiting first (a person is needed), then longest-running.
  return cards.sort((a, b) => Number(b.state === 'waiting') - Number(a.state === 'waiting') || (a.startedAt ?? Infinity) - (b.startedAt ?? Infinity));
}

/** 42s, 4m 12s, 1h 05m. */
export function elapsed(from: number | null, now: number): string | null {
  if (from === null || now < from) return null;
  const s = Math.floor((now - from) / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, '0')}s`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}

const EVENT_WORDS: Record<string, string> = {
  'attempt-launched': 'Worker launched', 'worker-needs-input': 'Needs your input',
  'attempt-finished': 'Attempt finished', 'evidence-recorded': 'Evidence recorded',
  'diff-recorded': 'Changes recorded', 'task-complete': 'Task complete', 'session-waiting': 'Waiting for input',
};
/** One readable line from a live event (null = not worth showing). */
export function activityLine(ev: { kind?: unknown; payload?: unknown }): string | null {
  const kind = typeof ev.kind === 'string' ? ev.kind : '';
  const p = (ev.payload ?? {}) as Record<string, unknown>;
  const text = [p.line, p.text, p.summary, p.message].find((v): v is string => typeof v === 'string' && v.trim() !== '');
  if (text) return text.trim().slice(0, 160);
  if (kind === 'transition' && typeof p.to === 'string') return `Moved to ${p.to}`;
  return EVENT_WORDS[kind] ?? null;
}

export function ProgressBoard({ cards, now, projectLabel, onOpenTask, onOpenSession, onViewReady }: {
  cards: readonly BoardCard[];
  now: number;
  projectLabel: string;
  onOpenTask: (taskId: string) => void;
  onOpenSession?: (sessionId: string) => void;
  onViewReady?: () => void;
}): ReactElement {
  const heading = h('header', { className: 'pb-head' },
    h('h3', { id: 'pb-heading', className: 'pb-title' }, 'Agents at work'),
    h('span', { className: `pb-count${cards.length > 0 ? ' pb-count-live' : ''}` }, cards.length === 0 ? 'idle' : `${cards.length} active`));
  if (cards.length === 0) {
    return h('section', { className: 'pb pb-empty', 'aria-labelledby': 'pb-heading' }, heading,
      h('p', { className: 'pb-idle' }, `No agent is working on ${projectLabel} right now. `,
        onViewReady ? h('button', { type: 'button', className: 'pb-link', onClick: onViewReady }, 'See ready tasks →') : null));
  }
  return h('section', { className: 'pb', 'aria-labelledby': 'pb-heading' }, heading,
    h('ul', { className: 'pb-grid' }, cards.map((c) => {
      // A session card opens its terminal, even when the session works on a task.
      const open = c.sessionId && onOpenSession ? () => onOpenSession(c.sessionId as string) : c.taskId ? () => onOpenTask(c.taskId as string) : undefined;
      const time = elapsed(c.startedAt, now);
      const tone = c.state === 'waiting' ? 'waiting' : 'running';
      return h('li', { key: c.key, className: `pb-card pb-${tone} pb-hue-${agentHue(c.agent)}` },
        h('button', { type: 'button', className: 'pb-card-btn', onClick: open, disabled: !open,
          'aria-label': `${c.agent} ${c.state}: ${c.title}${time ? `, ${time}` : ''}` },
          h('span', { className: 'pb-avatar', 'aria-hidden': 'true' }, c.agent.slice(0, 1).toUpperCase()),
          h('span', { className: 'pb-body' },
            h('span', { className: 'pb-agent' },
              h('strong', null, c.agent),
              c.model && c.model !== c.agent ? h('span', { className: 'pb-model' }, c.model) : null,
              c.kind === 'session' ? h('span', { className: 'pb-tag' }, 'live session') : null),
            h('span', { className: 'pb-task' }, c.title),
            h('span', { className: 'pb-activity' }, c.activity ?? (c.state === 'waiting' ? 'Waiting for your input' : 'Working…'))),
          h('span', { className: 'pb-side' },
            h('span', { className: `pb-state pb-state-${tone}` }, h('span', { className: 'pb-dot', 'aria-hidden': 'true' }), c.state),
            time ? h('span', { className: 'pb-time' }, time) : null,
            c.attempt ? h('span', { className: 'pb-attempt' }, `attempt ${c.attempt}`) : null)));
    })));
}

/** Project tiles: counts from the project's own tasks (null = not loaded). */
export const TILE_GROUPS = [
  { key: 'running', label: 'Running', states: ['leased', 'running'], drill: 'running' },
  { key: 'review', label: 'In review', states: ['awaiting-review', 'review', 'reviewed'], drill: 'awaiting-review' },
  // A rejected task is history (its follow-up carries the work), so it is not counted as blocked (WUX-07).
  { key: 'blocked', label: 'Blocked or failed', states: ['blocked', 'retryable', 'checkpointed', 'failed'], drill: 'blocked' },
  { key: 'done', label: 'Done', states: ['integrated', 'approved-merge', 'done', 'completed'], drill: 'integrated' },
] as const;

export function tileCounts(tasks: readonly TaskSummary[] | null, taskCounts: Record<string, number> | null): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  for (const g of TILE_GROUPS) {
    if (tasks !== null) out[g.key] = tasks.filter((t) => (g.states as readonly string[]).includes(t.status)).length;
    else if (taskCounts !== null && Object.keys(taskCounts).length > 0) out[g.key] = g.states.reduce((n, s) => n + (taskCounts[s] ?? 0), 0);
    else out[g.key] = null;
  }
  return out;
}
