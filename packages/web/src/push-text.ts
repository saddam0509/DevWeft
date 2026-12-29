// Notification text for a push payload `{kind, projectId, taskId}` (phone-control §3).
// Pure and import-free: sw.js carries a copy. The payload holds ids only.

export interface PushPayload {
  kind: string;
  projectId: string;
  taskId?: string;
}

export function pushNotificationText({ kind, projectId, taskId }: PushPayload): { title: string; body: string; url: string } {
  const task: Record<string, string> = {
    'awaiting-review': `Task ${taskId} needs review`,
    failed: `Task ${taskId} failed`,
    stalled: `Task ${taskId} is stuck`,
    'worker-question': `Task ${taskId} has a question`,
  };
  const project = `/#/p/${encodeURIComponent(projectId)}`;
  const title = kind === 'merge-ready' ? `Project ${projectId} is ready to merge` : (taskId ? task[kind] : undefined);
  return {
    title: title ?? 'DevWeft needs your attention',
    body: 'Tap to open DevWeft.',
    url: kind !== 'merge-ready' && taskId ? `${project}/tasks/${encodeURIComponent(taskId)}/overview` : project,
  };
}
