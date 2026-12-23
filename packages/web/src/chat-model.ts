// Chat workspace model (web-chat-workspace): pure helpers behind the
// ChatGPT-style requirements chat — composer keys, chat list filtering,
// session ↔ route matching, titles/slugs and the spec-step messages.
import type { ChatRoute } from './chat-routes.ts';
import type { IdeationSessionView } from './ideation.ts';

export type ComposerAction = 'send' | 'none';

/** Enter sends; Shift+Enter (and IME composition) keeps the newline. */
export function composerKeyAction(e: { key: string; shiftKey: boolean; isComposing?: boolean; altKey?: boolean }): ComposerAction {
  if (e.key !== 'Enter' || e.shiftKey || e.altKey === true || e.isComposing === true) return 'none';
  return 'send';
}

/** Chats for this project (all chats on workspace routes), filtered by a title/model query. */
export function visibleChats(sessions: readonly IdeationSessionView[], projectId: string | undefined, query: string): IdeationSessionView[] {
  const q = query.trim().toLowerCase();
  return sessions
    .filter((s) => !projectId || s.projectId === projectId)
    .filter((s) => q === '' || `${s.title} ${s.model}`.toLowerCase().includes(q));
}

/** The registered route a session was started on, or 'custom' when none matches. */
export function routeValueForSession(session: Pick<IdeationSessionView, 'adapter' | 'baseUrl' | 'command'>, routes: readonly ChatRoute[]): string {
  const hit = routes.find((r) => r.adapter === session.adapter
    && (r.adapter === 'native-cli' ? r.command === session.command : r.baseUrl === session.baseUrl));
  return hit?.value ?? 'custom';
}

/** A short chat title from the first prompt (first line, ≤ 60 chars). */
export function chatTitleFrom(prompt: string): string {
  const line = prompt.trim().split('\n')[0]?.trim() ?? '';
  return line.length > 60 ? `${line.slice(0, 57).trimEnd()}…` : line;
}

/** Suggested change slug from a chat title (a-z, 0-9, '-'; ≤ 48 chars). */
export function slugFrom(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/g, '');
}

export const CHAT_SUGGESTIONS: readonly string[] = [
  'Turn my idea into clear requirements',
  'Ask me questions to sharpen this feature',
  'List the users, goals and edge cases',
  'Split this into small, testable tasks',
];

export interface DraftResultView {
  change: string;
  sync?: unknown;
  tasks?: { created: Array<{ id: string; title: string }>; updated: Array<{ id: string; title: string }> };
  drafted?: 'model' | 'template';
  draftReason?: string;
}

/** Which draft a new change used (draft-from-conversation); '' for an existing change. */
export function draftSourceLabel(value: { drafted?: string; draftReason?: string }): string {
  if (value.drafted === 'model') return 'Drafted from the conversation.';
  if (value.drafted === 'template') return `Template draft — ${value.draftReason ?? 'no reason given'}.`;
  return '';
}

/** Status line after Draft OpenSpec / Validate & Sync Tasks (wording kept from the Idea & Spec panel). */
export function draftStatusMessage(value: DraftResultView, sync: boolean): string {
  const syncObj = value.sync !== null && typeof value.sync === 'object' ? (value.sync as { status?: unknown }) : null;
  const syncStatus = typeof syncObj?.status === 'string' ? syncObj.status : '';
  const created = value.tasks?.created?.length ?? 0;
  const updated = value.tasks?.updated?.length ?? 0;
  const createdNote = created > 0 ? `Created ${created} linked controller task${created === 1 ? '' : 's'}` : '';
  const updatedNote = updated > 0 ? `${created > 0 ? ' and updated' : 'Updated'} ${updated} linked controller task${updated === 1 ? '' : 's'}` : '';
  const taskNote = createdNote !== '' || updatedNote !== '' ? ` ${createdNote}${updatedNote}.` : '';
  const syncLabel = syncStatus === '' ? 'done' : syncStatus === 'linked' ? 'linked (checkboxes already matched)' : syncStatus;
  const source = draftSourceLabel(value);
  const sourceNote = source === '' ? '' : ` ${source}`;
  return sync
    ? `Validated ${value.change}.${sourceNote}${taskNote} Task sync: ${syncLabel}.${syncStatus === 'committed' ? ' Checkboxes now match task status.' : ''}`
    : `Drafted and validated ${value.change}.${sourceNote} Use "Validate & Sync Tasks" to create linked tasks and sync their checkboxes.`;
}
