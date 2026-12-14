// project-files-and-overview D7 (DW-004/DW-023; web-ui delta): the Files
// tab renders the tree with glyph+word badges, `touchedBy` task links,
// loading/empty/error/truncated/secret states, and an "Open in editor"
// action — never a `vscode://` deep link, never a file write.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP = { skip: available ? false : 'SKIP: react-dom not installed' };

async function render(props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = (await import('../src/project-detail-view.ts')) as Record<string, never>;
  return renderToStaticMarkup(React.createElement(mod.ProjectDetailView as never, props));
}

const project = { id: 'alpha', repositoryPath: '/home/u/src/alpha', targetBranch: 'main', createdAt: '2026-12-13T09:00:00Z' };

function base(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    project,
    active: true,
    branch: 'main',
    taskSummary: null,
    remote: null,
    remoteLoading: false,
    activity: [],
    scopes: ['local'],
    tab: 'files',
    busy: null,
    error: null,
    notice: null,
    ...overrides,
  };
}

function filesState(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    loading: false,
    entries: [
      {
        path: 'src/a.txt', kind: 'file', sizeBytes: 12, gitStatus: 'modified',
        touchedBy: [{ taskId: 't-1', change: 'UF-12' }],
      },
      {
        path: 'src/b.pem', kind: 'file', sizeBytes: 3, gitStatus: null, touchedBy: [],
      },
    ],
    truncated: false,
    nextCursor: null,
    error: null,
    selectedPath: 'src/a.txt',
    preview: { kind: 'text', content: 'hello', truncated: false },
    previewLoading: false,
    previewError: null,
    openError: null,
    ...overrides,
  };
}

test('files tab: tree rows, glyph+word badge, touchedBy task link, preview, open button; no vscode link', SKIP, async () => {
  const html = await render(base({ files: filesState() }));
  assert.match(html, /role="tablist"/);
  assert.match(html, />Files</);
  assert.match(html, /role="tree"/);
  assert.match(html, /src\/a\.txt/);
  // Badge is glyph + word — never colour alone.
  assert.match(html, /● modified/);
  assert.match(html, /— unknown/);
  // touchedBy link carries the stored change name.
  assert.match(html, /t-1 · UF-12/);
  assert.match(html, /aria-label="Open task t-1"/);
  // Preview text renders inertly; open action present.
  assert.match(html, /hello/);
  assert.match(html, /Open in editor/);
  // No editor deep link anywhere.
  assert.doesNotMatch(html, /vscode:\/\//);
});

test('files tab: loading, empty and error states are explicit', SKIP, async () => {
  const loading = await render(base({ files: filesState({ loading: true }) }));
  assert.match(loading, /Loading files…/);

  const empty = await render(base({ files: filesState({ entries: [], selectedPath: null, preview: null }) }));
  assert.match(empty, /No files listed for alpha yet\./);

  const errored = await render(base({ files: filesState({ error: 'project path is not a git work tree' }) }));
  assert.match(errored, /project path is not a git work tree/);
});

test('files tab: truncated named, Load more present; secret preview shows no content', SKIP, async () => {
  const html = await render(base({
    files: filesState({
      truncated: true,
      nextCursor: 'src/b.pem',
      preview: { kind: 'secret', truncated: false },
    }),
  }));
  assert.match(html, /More files beyond this page\./);
  assert.match(html, /Load more/);
  assert.match(html, /Preview unavailable — looks like a secret/);
  assert.doesNotMatch(html, /hello/);
});

test('files tab: binary preview names itself; open refusal shown verbatim', SKIP, async () => {
  const html = await render(base({
    files: filesState({
      preview: { kind: 'binary', truncated: false },
      openError: 'no editor configured — set editor.command in your user config',
    }),
  }));
  assert.match(html, /Binary file — open in editor/);
  assert.match(html, /set editor\.command/);
});

test('files tab: text truncation note at the 256 KiB cap', SKIP, async () => {
  const html = await render(base({
    files: filesState({ preview: { kind: 'text', content: 'x', truncated: true } }),
  }));
  assert.match(html, /Preview truncated at 256 KiB\./);
});

test('files tab renders without state (honest hint, no crash)', SKIP, async () => {
  const html = await render(base());
  assert.match(html, /Files for alpha load when this tab opens\./);
});
