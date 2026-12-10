// Ink 8 TUI app (ADR-020): a thin renderer over the pure model in
// `model.ts`. Bounded panes (never `<Static>`), keyboard-only operation,
// bracketed paste as literal text, resize via `useWindowSize`, and a
// status bar that always shows connection state. Written with
// `React.createElement` in `.ts` (no JSX build step): Node 24 runs the
// sources directly — the ADR-020 SEA/ESM bundle is the packaging slice.
//
// The app is driven through injected seams (event/task sources, approve
// callback) so tests render it with fake streams and never touch the
// network or the store; `cli/tui.ts` wires the loopback client in.

import React, { useEffect, useRef, useState } from 'react';
import { Box, Text, render, useApp, useInput, usePaste, useWindowSize } from 'ink';
import type { Instance } from 'ink';
import {
  TUI_WINDOW,
  appendEvents,
  beginApproval,
  cancelApproval,
  createTuiModel,
  focusPane,
  helpLine,
  insertPaste,
  paneMarker,
  recordApprovalOutcome,
  scrollBy,
  setConnection,
  setTasks,
  statusLine,
  tuiActionForKey,
  visibleLines,
} from './model.ts';
import type { TuiApprovalItem, TuiConnection, TuiModelState, TuiTaskRow } from './model.ts';

/** Event source seam: follows the consumed SSE stream (cli/tui.ts wires it). */
export interface TuiEventSource {
  /**
   * Follow events; returns a stop function. `onStatus` reports connection
   * transitions for the status bar; `onEvents` delivers each batch in order.
   */
  follow(handlers: {
    onStatus: (status: TuiConnection) => void;
    onEvents: (events: readonly Record<string, unknown>[]) => void;
  }): () => void;
}

/** Task source seam: one read-scope list fetch (approval stays a mutation). */
export interface TuiTaskSource {
  listTasks(projectId?: string): Promise<readonly TuiTaskRow[]>;
}

/** Approval mutation seam: exactly one request per confirmed approval. */
export interface TuiApprover {
  approve(item: TuiApprovalItem): Promise<{ ok: boolean; message?: string }>;
}

export interface TuiAppProps {
  project?: string | undefined;
  events: TuiEventSource;
  tasks: TuiTaskSource;
  approver: TuiApprover;
  /** Scopes admitted for this principal (gates the approve control). */
  scopes: readonly string[];
  /** Injectable exit callback for tests; defaults to Ink's exit. */
  onExit?: (() => void) | undefined;
}

function paneTitleFor(state: TuiModelState, pane: 'events' | 'tasks'): string {
  const marker = paneMarker(state, pane);
  return pane === 'events' ? `${marker} events` : `${marker} tasks`;
}

/** The Ink component: renders the current model state, maps keys to actions. */
export function TuiApp(props: TuiAppProps): React.ReactElement {
  const { exit } = useApp();
  const { rows } = useWindowSize();
  const [state, setState] = useState<TuiModelState>(() => createTuiModel());
  const stateRef = useRef(state);
  stateRef.current = state;

  // Stream lifecycle: follow on mount, stop on unmount. Unmount also
  // happens on quit, so the source stops exactly once either way.
  const sourceRef = useRef(props.events);
  sourceRef.current = props.events;
  useEffect(() => {
    const stop = props.events.follow({
      onStatus: (status) => setState((s) => setConnection(s, status)),
      onEvents: (batch) => setState((s) => appendEvents(s, batch)),
    });
    return () => stop();
  }, [props.events]);

  const refreshTasks = useRef((): void => {
    void props.tasks.listTasks(props.project).then(
      (tasks) => setState((s) => setTasks(s, tasks)),
      () => { /* a failed refresh leaves the pane as-is; status shows state */ },
    );
  });
  refreshTasks.current = (): void => {
    void props.tasks.listTasks(props.project).then(
      (tasks) => setState((s) => setTasks(s, tasks)),
      () => { /* a failed refresh leaves the pane as-is; status shows state */ },
    );
  };
  useEffect(() => {
    refreshTasks.current();
  }, []);

  const quit = (): void => {
    if (props.onExit) props.onExit();
    else exit();
  };

  usePaste((text) => {
    setState((s) => insertPaste(s, text));
  });

  useInput((input, key) => {
    const current = stateRef.current;
    const action = tuiActionForKey(input, key, current.focus, current.confirming !== null);
    switch (action.type) {
      case 'quit':
        quit();
        break;
      case 'focus':
        setState((s) => focusPane(s, action.pane));
        break;
      case 'scroll':
        setState((s) => scrollBy(s, action.delta));
        break;
      case 'refresh':
        refreshTasks.current();
        break;
      case 'approve-request': {
        const task = current.tasks[0];
        if (task) setState((s) => beginApproval(s, task.id, props.scopes));
        break;
      }
      case 'approve-confirm': {
        const item = current.confirming;
        if (!item) break;
        void props.approver.approve(item).then(
          (result) => setState((s) => recordApprovalOutcome(s, result.ok ? null : (result.message ?? 'approval refused'))),
          (err: unknown) => setState((s) => recordApprovalOutcome(s, err instanceof Error ? err.message : 'approval refused')),
        );
        break;
      }
      case 'approve-cancel':
        setState((s) => cancelApproval(s));
        break;
      case 'none':
        break;
    }
  });

  const paneHeight = Math.max(1, rows - 6);
  const visible = visibleLines(state, Math.min(paneHeight, TUI_WINDOW));
  const taskLines = state.tasks.slice(-paneHeight).map((t) => `${t.id}  ${t.status}  ${t.branch ?? '-'}  attempt ${t.attempt}`);

  const children: Array<React.ReactElement> = [];
  children.push(React.createElement(
    Box,
    { key: 'events-box', flexDirection: 'column', borderStyle: state.focus === 'events' ? 'double' : 'single', paddingX: 1 },
    React.createElement(Text, { key: 'events-title', bold: state.focus === 'events' }, paneTitleFor(state, 'events')),
    ...visible.map((l) => React.createElement(Text, { key: `ev-${l.id}`, wrap: 'truncate-end' }, l.text)),
    ...(visible.length === 0 ? [React.createElement(Text, { key: 'ev-empty' }, '(no events yet)')] : []),
  ));
  children.push(React.createElement(
    Box,
    { key: 'tasks-box', flexDirection: 'column', borderStyle: state.focus === 'tasks' ? 'double' : 'single', paddingX: 1, marginTop: 1 },
    React.createElement(Text, { key: 'tasks-title', bold: state.focus === 'tasks' }, paneTitleFor(state, 'tasks')),
    ...taskLines.map((t, i) => React.createElement(Text, { key: `tk-${i}`, wrap: 'truncate-end' }, t)),
    ...(taskLines.length === 0 ? [React.createElement(Text, { key: 'tk-empty' }, '(no tasks; use r to refresh)')] : []),
  ));
  if (state.confirming) {
    const item = state.confirming;
    children.push(React.createElement(
      Box,
      { key: 'confirm-box', flexDirection: 'column', borderStyle: 'round', paddingX: 1, marginTop: 1 },
      React.createElement(Text, { key: 'confirm-text' }, `Approve ${item.taskId}: branch ${item.branch ?? '(none)'}, status ${item.status}, actor ${item.actor}`),
      React.createElement(Text, { key: 'confirm-hint' }, 'Press y to approve, Esc to cancel'),
    ));
  } else if (state.approvalMessage !== null) {
    children.push(React.createElement(
      Box,
      { key: 'msg-box', flexDirection: 'column', borderStyle: 'round', paddingX: 1, marginTop: 1 },
      React.createElement(Text, { key: 'msg-text' }, state.approvalMessage),
    ));
  }
  if (state.pasted !== null) {
    children.push(React.createElement(
      Box,
      { key: 'paste-box', flexDirection: 'column', borderStyle: 'round', paddingX: 1, marginTop: 1 },
      React.createElement(Text, { key: 'paste-text', wrap: 'truncate-end' }, state.pasted),
    ));
  }
  children.push(React.createElement(
    Box,
    { key: 'status-box', flexDirection: 'column', paddingX: 1, marginTop: 1 },
    React.createElement(Text, { key: 'status-text' }, statusLine(state)),
    React.createElement(Text, { key: 'help-text' }, helpLine()),
  ));

  return React.createElement(Box, { flexDirection: 'column' }, ...children);
}

/** Mount the TUI on the given streams (defaults: process stdio). */
export function renderTui(props: TuiAppProps, options?: {
  stdout?: import('node:stream').Writable | undefined;
  stdin?: import('node:stream').Readable | undefined;
  stderr?: import('node:stream').Writable | undefined;
}): Instance {
  return render(React.createElement(TuiApp, props), {
    ...(options?.stdout ? { stdout: options.stdout } : {}),
    ...(options?.stdin ? { stdin: options.stdin } : {}),
    ...(options?.stderr ? { stderr: options.stderr } : {}),
    patchConsole: false,
    alternateScreen: true,
  });
}
