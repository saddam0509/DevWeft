// Shared fixture for the workspace screen tests (tui-agents-command-center).
import { createWsState } from './store.ts';
import type { WsState } from './store.ts';

export function busyState(over: Partial<WsState> = {}): WsState {
  const now = Date.now();
  return createWsState({
    cols: 120, rows: 30, clock: '14:32', version: '0.9.0',
    projects: [{ id: 'devweft', path: '/p/devweft', branch: 'main' }, { id: 'todo-app', path: '/p/todo', branch: 'main' }, { id: 'empty', path: '/p/empty', branch: 'main' }],
    tasks: [
      { id: 'T-1', projectId: 'devweft', status: 'running', title: 'Add login page', attempt: 1, objective: 'o', acceptance: 'a', branch: 'task/t-1', createdAt: now - 60000, updatedAt: now - 30000 },
      { id: 'T-2', projectId: 'devweft', status: 'awaiting-review', title: 'Fix settings form', attempt: 1, objective: 'o', acceptance: 'a', createdAt: now - 90000, updatedAt: now - 60000 },
      { id: 'T-3', projectId: 'devweft', status: 'draft', title: 'Export CSV', attempt: 0, createdAt: now - 10000, updatedAt: now - 10000 },
      { id: 'T-4', projectId: 'devweft', status: 'integrated', title: 'Add README', attempt: 1, objective: 'o', acceptance: 'a', createdAt: now - 100000, updatedAt: now - 5000 },
      { id: 'T-5', projectId: 'todo-app', status: 'ready', title: 'Todo list', attempt: 0, objective: 'o', acceptance: 'a', createdAt: now, updatedAt: now },
    ],
    sessions: [
      { id: 's1', projectId: 'devweft', taskId: null, agentId: 'opencode', model: 'free-model', name: 'scratch', cwd: '/p/devweft', branch: 'main', worktree: null, status: 'running', exitCode: null, createdAt: now - 120000 },
      { id: 's2', projectId: 'devweft', taskId: 'T-1', agentId: 'claude-code', model: null, name: 'login', cwd: '/p/devweft', branch: 'task/t-1', worktree: '/p/devweft-wt/t-1', status: 'waiting', exitCode: null, createdAt: now - 60000 },
    ],
    clis: [{ id: 'opencode', models: ['free-model'] }, { id: 'claude-code', models: [] }] as WsState['clis'],
    connection: 'connected',
    config: { spendPolicy: 'free-only', maxWorkers: 3 },
    sys: { cpu: 23, mem: 41, memUsed: 6.5e9, memTotal: 16e9, disk: 55, diskFree: 200e9, rx: 1200, tx: 300 } as WsState['sys'],
    ...over,
  });
}
