// DevWeft UI gate: Ordewell's TaskLogApp (unmodified) on React 19, fed by the ADR-018 SSE stream.
import React from 'react';
import { createRoot } from 'react-dom/client';
import TaskLogApp from '@ordewell-ui/tasklog/TaskLogApp';
import { TaskLogBridgeContext, type TaskLogBridge } from '@ordewell-ui/bridge';
import type { HostToTaskLog, TaskLogStatus } from '@ordewell-ui/shared/taskLogProtocol';
import { taskLogHeaderView } from '@core-src/taskRow/logHeader';
import { EMPTY_TASK_LOG } from '@core-src/conversation/taskLog';
import { EMPTY_TASK_LOG_FOLLOW } from '@core-src/conversation/taskLogFollow';
import '@ordewell-ui/tokens.css';
import '@ordewell-ui/scale.css';
import '@ordewell-ui/design.css';
import '@ordewell-ui/styles.css';

// DevWeft events (one per event-table row) -> Ordewell's task-log protocol.
type DwEvent = { kind: 'task'; title: string; status: string } | { kind: 'agent'; id: string; text: string; streaming?: boolean } | { kind: string };

function status(title: string, taskStatus: string): TaskLogStatus {
  const follow = { ...EMPTY_TASK_LOG_FOLLOW, view: { ...EMPTY_TASK_LOG, working: taskStatus === 'in_progress' }, attempts: [1], attempt: 1 };
  return {
    taskId: 't1', order: 1, title, runner: 'opencode', taskStatus, idleSince: null, turnStartedAt: null, lastTurnEnd: null,
    header: taskLogHeaderView({ status: taskStatus, resumeAt: null, continuable: false, attemptUsage: [] } as never, follow, 0, 1),
    queued: [], attempts: [1], attempt: 1,
  };
}

function sseBridge(): TaskLogBridge {
  const listeners = new Set<(m: HostToTaskLog) => void>();
  const seen: HostToTaskLog[] = [];
  const order: string[] = [];
  let initialised = false;
  const emit = (m: HostToTaskLog) => { seen.push(m); listeners.forEach((l) => l(m)); };
  const received: number[] = [];
  (window as unknown as { __dwReceived: number[] }).__dwReceived = received;
  // EventSource reconnects by itself and sends Last-Event-ID; the cookie authenticates it.
  const es = new EventSource('/api/events');
  es.onmessage = (e) => {
    received.push(Number(e.lastEventId));
    const ev = JSON.parse(e.data) as DwEvent;
    if (ev.kind === 'task' && 'title' in ev) {
      const s = status(ev.title, ev.status);
      if (!initialised) { initialised = true; emit({ type: 'init', status: s, blocks: [] }); } else emit({ type: 'status', status: s });
    } else if (ev.kind === 'agent' && 'text' in ev) {
      if (!order.includes(ev.id)) order.push(ev.id);
      emit({ type: 'patch', order: [...order], changed: [{ type: 'message', id: ev.id, role: 'agent', text: ev.text, streaming: !!ev.streaming } as never] });
    }
  };
  es.onerror = () => document.documentElement.setAttribute('data-sse', String(es.readyState));
  es.onopen = () => document.documentElement.setAttribute('data-sse', 'open');
  let state: unknown;
  return {
    post: (message) => void fetch('/api/events', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'ui', message }) }),
    subscribe(l) { listeners.add(l); seen.forEach(l); return () => listeners.delete(l); },
    getState: () => state,
    setState: (s) => { state = s; },
  };
}

createRoot(document.getElementById('root')!).render(
  <TaskLogBridgeContext.Provider value={sseBridge()}><TaskLogApp /></TaskLogBridgeContext.Provider>,
);
