// Chat workspace (web-chat-workspace): safe Markdown → React elements,
// composer keys, chat list filtering, route matching and slugs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dependencyAvailable } from './deps.ts';
import {
  chatTitleFrom, composerKeyAction, draftStatusMessage, routeValueForSession, slugFrom, visibleChats,
} from '../src/chat-model.ts';

const available = dependencyAvailable('markdown-it') && dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: markdown-it/react-dom not installed';

async function renderMd(source: string): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { ChatMarkdown } = await import('../src/chat-markdown.ts');
  return renderToStaticMarkup(React.createElement(ChatMarkdown, { source }));
}

test('model HTML and unsafe links stay inert in chat Markdown', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderMd('<script>alert(1)</script>\n\n<img src=x onerror=alert(2)>\n\n[bad](javascript:alert(3)) [mail](mailto:a@b.c) [ok](https://example.com) ![pic](https://x/y.png)');
  assert.doesNotMatch(html, /<script|<img|onerror="|href="javascript/i);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /<a href="https:\/\/example.com" target="_blank" rel="noopener noreferrer">ok<\/a>/);
  assert.match(html, /\[image: pic\]/);
  assert.match(html, /\[bad\]\(javascript:alert\(3\)\)/);
  assert.match(html, /<span>mail<\/span>/);
});

test('chat Markdown renders headings, lists, emphasis, inline code and fenced code with a copy bar', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderMd('## Goals\n\n- **fast** and *simple*\n- use `npm test`\n\n1. one\n2. two\n\n```ts\nconst a = "<b>";\n```');
  assert.match(html, /<h2>/);
  assert.match(html, /<ul><li>.*<strong>fast<\/strong>.*<em>simple<\/em>/);
  assert.match(html, /<code class="chat-icode">npm test<\/code>/);
  assert.match(html, /<ol><li>/);
  assert.match(html, /class="chat-code-lang">ts</);
  assert.match(html, /aria-label="Copy ts block"/);
  assert.match(html, /<pre class="chat-code-pre" tabindex="0"><code>const a = &quot;&lt;b&gt;&quot;;<\/code><\/pre>/);
  assert.doesNotMatch(html, /<li><p>/, 'tight list items carry no paragraph');
});

test('chat Markdown never uses dangerouslySetInnerHTML', () => {
  const src = readFileSync(new URL('../src/chat-markdown.ts', import.meta.url), 'utf8')
    + readFileSync(new URL('../src/ideation-panel.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(src.replace(/\/\/.*$/gm, ''), /dangerouslySetInnerHTML|innerHTML/);
});

test('composer: Enter sends; Shift+Enter, Alt+Enter and IME composition do not', () => {
  assert.equal(composerKeyAction({ key: 'Enter', shiftKey: false }), 'send');
  assert.equal(composerKeyAction({ key: 'Enter', shiftKey: true }), 'none');
  assert.equal(composerKeyAction({ key: 'Enter', shiftKey: false, altKey: true }), 'none');
  assert.equal(composerKeyAction({ key: 'Enter', shiftKey: false, isComposing: true }), 'none');
  assert.equal(composerKeyAction({ key: 'a', shiftKey: false }), 'none');
});

test('chat list: project scoped and searchable by title or model', () => {
  const base = { adapter: 'http-openai', baseUrl: null, command: null, costClass: 'free', policy: 'free-only', createdAt: 0, updatedAt: 0 };
  const sessions = [
    { ...base, id: 'a', projectId: 'p1', title: 'Billing export', model: 'qwen3' },
    { ...base, id: 'b', projectId: 'p2', title: 'Other', model: 'llama' },
    { ...base, id: 'c', projectId: 'p1', title: 'Habits', model: 'llama' },
  ];
  assert.deepEqual(visibleChats(sessions, 'p1', '').map((s) => s.id), ['a', 'c']);
  assert.deepEqual(visibleChats(sessions, 'p1', 'LLAMA').map((s) => s.id), ['c']);
  assert.deepEqual(visibleChats(sessions, undefined, '').map((s) => s.id), ['a', 'b', 'c']);
});

test('route matching, titles and slugs', () => {
  const routes = [
    { value: 'provider:o', label: 'o', adapter: 'http-openai' as const, baseUrl: 'http://h/v1', costClass: 'free' as const, models: [] },
    { value: 'agent:opencode', label: 'oc', adapter: 'native-cli' as const, command: 'opencode run', costClass: 'free' as const, models: [] },
  ];
  assert.equal(routeValueForSession({ adapter: 'http-openai', baseUrl: 'http://h/v1', command: null }, routes), 'provider:o');
  assert.equal(routeValueForSession({ adapter: 'native-cli', baseUrl: null, command: 'opencode run' }, routes), 'agent:opencode');
  assert.equal(routeValueForSession({ adapter: 'http-anthropic', baseUrl: 'http://z', command: null }, routes), 'custom');
  assert.equal(chatTitleFrom('  Build a habit tracker\nwith streaks'), 'Build a habit tracker');
  assert.ok(chatTitleFrom('x'.repeat(100)).length <= 60);
  assert.equal(slugFrom('Build a Habit Tracker!'), 'build-a-habit-tracker');
  assert.match(slugFrom('a'.repeat(30) + ' ' + 'b'.repeat(30)), /^[a-z0-9-]{1,48}$/);
});

test('spec step messages keep the Idea & Spec wording', () => {
  assert.match(draftStatusMessage({ change: 'x' }, false), /^Drafted and validated x\. Use "Validate & Sync Tasks"/);
  assert.equal(
    draftStatusMessage({ change: 'x', sync: { status: 'committed' }, tasks: { created: [{ id: 't1', title: 'a' }], updated: [] } }, true),
    'Validated x. Created 1 linked controller task. Task sync: committed. Checkboxes now match task status.',
  );
  // draft-from-conversation: the line says which draft was used.
  assert.match(draftStatusMessage({ change: 'x', drafted: 'model' }, false), /^Drafted and validated x\. Drafted from the conversation\. Use/);
  assert.match(draftStatusMessage({ change: 'x', drafted: 'template', draftReason: 'parse: the reply is not valid JSON' }, true),
    /^Validated x\. Template draft — parse: the reply is not valid JSON\./);
});

test('chat workspace CSS: panes scroll on their own with thin scrollbars and collapse below 900px', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.section-idea \.page \{[^}]*height: calc\(100dvh - var\(--topbar-h\)\)/);
  assert.match(css, /\.chat-scroll \{[^}]*overflow-y: auto[^}]*scrollbar-width: thin/);
  assert.match(css, /\.chat-code-pre \{[^}]*overflow-x: auto/);
  assert.match(css, /@media \(width < 900px\)/);
});

// web-chat-manage: URL-addressable chats, brand avatar, token-only chat colours.
test('the open chat lives in the URL and the bare chat route still works', async () => {
  const { formatRoute, parseRoute } = await import('../src/router.ts');
  const open = parseRoute('#/p/habit-tracker/chat/ide_abc123');
  assert.deepEqual([open.section, open.projectId, open.sessionId], ['idea', 'habit-tracker', 'ide_abc123']);
  assert.equal(formatRoute({ section: 'idea', projectId: 'habit-tracker', sessionId: 'ide_abc123' }), '#/p/habit-tracker/chat/ide_abc123');
  const bare = parseRoute('#/p/habit-tracker/chat');
  assert.deepEqual([bare.section, bare.sessionId], ['idea', undefined]);
  assert.equal(formatRoute({ section: 'idea', projectId: 'habit-tracker' }), '#/p/habit-tracker/chat');
});

test('chat uses the DevWeft logo, inline confirm and design tokens only', () => {
  const panel = readFileSync(new URL('../src/ideation-panel.tsx', import.meta.url), 'utf8');
  assert.match(panel, /import \{ BrandIcon \} from '\.\/brand\.ts'/);
  assert.match(panel, /className="chat-avatar"[^\n]*<BrandIcon/);
  assert.doesNotMatch(panel, /\bBot\b|Sparkles/);
  assert.doesNotMatch(panel, /window\.confirm|\balert\(|\bconfirm\(/);
  assert.match(panel, /Saved BRS and OpenSpec files in the project are kept/);
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const start = css.indexOf('/* ── Chat & spec workspace');
  const block = css.slice(start, css.indexOf('/* ====', start));
  const literals = block.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/g) ?? [];
  assert.deepEqual(literals, ['#ffffff'], 'only the white text on the accent user bubble is a literal');
  assert.match(block, /\.chat-bubble-user[^}]*background: var\(--btn-primary-bg\)/);
});

test('chat markdown: sibling elements get unique React keys, so a re-render never repeats bold ids (FR-4FR-4 bug)', async () => {
  const { ChatMarkdown } = await import('../src/chat-markdown.ts');
  type El = { key?: string | null; props?: { children?: unknown } };
  const dupes: string[] = [];
  const walk = (node: unknown): void => {
    const kids = (node as El)?.props?.children;
    const list = Array.isArray(kids) ? kids : kids === undefined ? [] : [kids];
    const seen = new Set<string>();
    for (const k of list) {
      if (k && typeof k === 'object' && 'key' in (k as El) && (k as El).key != null) {
        const key = String((k as El).key);
        if (seen.has(key)) dupes.push(key);
        seen.add(key);
      }
      walk(k);
    }
  };
  walk(ChatMarkdown({ source: '- **FR-4** Streak definition.\n  - AC: **a** and **b** then `c`.\n- **FR-5** Persistence.\n\nText **x** and *y* and `z`.' }));
  assert.deepEqual(dupes, [], 'no two siblings share a key');
});

test('the open chat reloads when another surface (TUI, another tab) changed it', async () => {
  const { activeChangedElsewhere } = await import('../src/ideation.ts');
  const view = (id: string, updatedAt: number) => ({ id, updatedAt } as unknown as import('../src/ideation.ts').IdeationSessionView);
  const active = { session: { id: 'ide_a', updatedAt: 100 } };
  assert.equal(activeChangedElsewhere([view('ide_a', 150), view('ide_b', 999)], active), true);
  assert.equal(activeChangedElsewhere([view('ide_a', 100)], active), false);
  assert.equal(activeChangedElsewhere([view('ide_b', 999)], active), false, 'a deleted chat is not reloaded');
  assert.equal(activeChangedElsewhere([view('ide_a', 150)], null), false);
});

test('spec-panel-fixes: <br> in a table cell renders as a break while other HTML stays escaped', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderMd('| a | b |\n|---|---|\n| one<br>two | x<br/><script>y</script><img src=z> |');
  assert.match(html, /one<br\/>two/);
  assert.doesNotMatch(html, /<script|<img/i);
  assert.match(html, /&lt;script&gt;/);
});

test('spec-panel-fixes: failureDetail keeps the first 10 non-empty openspec lines', async () => {
  const { failureDetail } = await import('../src/ideation.ts');
  const output = Array.from({ length: 14 }, (_, i) => `  line ${i + 1}  `).join('\n\n');
  const detail = failureDetail({ error: { code: 'validation-failed', issues: output } }) ?? '';
  assert.equal(detail.split('\n').length, 10);
  assert.equal(detail.split('\n')[0], 'line 1');
  assert.equal(failureDetail({ validation: { ok: false, output: 'bad scenario' } }), 'bad scenario');
  assert.equal(failureDetail({ error: { message: 'x' } }), undefined);
});
