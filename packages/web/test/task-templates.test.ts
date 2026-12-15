// New-task templates (M11-04, DW-003/DW-009/DW-021/DW-024; ADR-041/
// 019/018): pure fill/id/body model, the catalogue + create client
// over a stubbed fetch, and the server-rendered dialog (server-skips
// cleanly without react-dom, like the other render tests).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BLANK_FIELDS,
  fillFieldsFromTemplate,
  generateTaskId,
  isValidChangeName,
  newTaskBody,
  type TaskTemplateView,
} from '../src/task-templates.ts';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

const BUGFIX: TaskTemplateView = {
  id: 'bugfix',
  title: 'Bug fix',
  description: 'Fix a reported defect',
  objective: 'Reproduce the defect',
  acceptanceCriteria: 'The defect no longer reproduces',
  scopeIn: 'The reported defect',
  scopeOut: 'New features',
  version: 1,
};

const FEATURE: TaskTemplateView = {
  id: 'feature',
  title: 'Feature',
  description: 'Implement a new capability',
  objective: 'Implement the capability',
  acceptanceCriteria: 'The capability works',
  version: 1,
};

// ---- Pure model ----

test('fill: template pick pre-fills objective and acceptance scaffolds (scenario: Template pick pre-fills the form)', () => {
  const filled = fillFieldsFromTemplate(BUGFIX, BLANK_FIELDS);
  assert.equal(filled.title, 'Bug fix');
  assert.equal(filled.objective, 'Reproduce the defect');
  assert.equal(filled.acceptanceCriteria, 'The defect no longer reproduces');
  assert.equal(filled.scopeIn, 'The reported defect');
  assert.equal(filled.scopeOut, 'New features');
  // A template without scope hints clears prior hints, never inherits them.
  const refilled = fillFieldsFromTemplate(FEATURE, filled);
  assert.equal(refilled.objective, 'Implement the capability');
  assert.equal(refilled.scopeIn, '');
  assert.equal(refilled.scopeOut, '');
  // Inputs are not mutated.
  assert.equal(BLANK_FIELDS.objective, '');
});

test('fill: picking a template keeps the custom id field (edits after the pick are the user\'s)', () => {
  const current = { ...BLANK_FIELDS, id: 'my-custom-id' };
  const filled = fillFieldsFromTemplate(BUGFIX, current);
  assert.equal(filled.id, 'my-custom-id');
});

test('id generation: kebab id from title plus suffix (design D3)', () => {
  assert.equal(generateTaskId('Fix the Login Page!', 'a1b2c3'), 'fix-the-login-page-a1b2c3');
  assert.equal(generateTaskId('  Spaced   out  ', 'x'), 'spaced-out-x');
  assert.equal(generateTaskId('', 'x9'), 'task-x9');
  assert.equal(generateTaskId('!!!', ''), 'task');
});

test('body: blank fields are omitted, never sent empty', () => {
  const body = newTaskBody('p1', { ...BLANK_FIELDS, title: 'T', objective: 'O' });
  assert.deepEqual(body, { projectId: 'p1', title: 'T', objective: 'O' });
  const full = newTaskBody('p1', {
    title: ' T ', objective: ' O ', acceptanceCriteria: ' A ', scopeIn: ' in ', scopeOut: ' out ', id: ' t-1 ',
    changeName: ' task-openspec-sync ', specItemId: ' 1.2 ',
  });
  assert.deepEqual(full, {
    projectId: 'p1', id: 't-1', title: 'T', objective: 'O', acceptanceCriteria: 'A', scopeIn: 'in', scopeOut: 'out',
    changeName: 'task-openspec-sync', specItemId: '1.2',
  });
});

// R-U03b: the change name rides the create body (required on manual
// create); blank is omitted client-side and refused by dialog + server.
test('body: openSpec link fields are trimmed in, blanks omitted (R-U03b)', () => {
  assert.deepEqual(
    newTaskBody('p1', { ...BLANK_FIELDS, changeName: 'alpha' }),
    { projectId: 'p1', changeName: 'alpha' },
  );
  assert.deepEqual(
    newTaskBody('p1', { ...BLANK_FIELDS, changeName: '  ', specItemId: ' ' }),
    { projectId: 'p1' },
  );
  assert.equal(isValidChangeName('task-openspec-sync'), true);
  assert.equal(isValidChangeName('a'), true);
  assert.equal(isValidChangeName(''), false);
  assert.equal(isValidChangeName('../escape'), false);
  assert.equal(isValidChangeName('Bad Name'), false);
  assert.equal(isValidChangeName('-leading-dash'), false);
  assert.equal(isValidChangeName('under_score'), false);
});

// ---- API client over a stubbed fetch ----

interface StubResponse { status: number; body: unknown }

function stubFetch(respond: (url: string, init?: RequestInit) => StubResponse, calls: Array<{ url: string; init?: RequestInit }>): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, init });
    const r = respond(url, init);
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}

async function withFetch<T>(respond: (url: string, init?: RequestInit) => StubResponse, fn: (calls: Array<{ url: string; init?: RequestInit }>) => Promise<T>): Promise<T> {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = stubFetch(respond, calls);
  try {
    return await fn(calls);
  } finally {
    globalThis.fetch = original;
  }
}

test('client: catalogue reads the bundled list and one template by id', async () => {
  const mod = await import('../src/api.ts');
  await withFetch((url) => url.startsWith('/v1/task-templates?')
    ? { status: 200, body: { rows: [BUGFIX, FEATURE], total: 2 } }
    : { status: 200, body: { template: BUGFIX } }, async (calls) => {
    const list = await mod.listTaskTemplates();
    assert.equal(list.ok, true);
    if (list.ok) assert.deepEqual(list.value.rows.map((t) => t.id), ['bugfix', 'feature']);
    const one = await mod.getTaskTemplate('bugfix');
    assert.equal(one.ok, true);
    if (one.ok) assert.equal(one.value.objective, 'Reproduce the defect');
    assert.equal(calls[0]?.url, '/v1/task-templates?limit=100&offset=0');
    assert.equal(calls[1]?.url, '/v1/task-templates/bugfix');
  });
});

test('client: create posts once and returns the draft (scenario: Successful create closes and lists the draft)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 201, body: { task: { id: 't-1', projectId: 'p1', status: 'draft' } } }), async (calls) => {
    const result = await mod.createTask({ projectId: 'p1', id: 't-1', title: 'T' });
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value.id, 't-1');
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.init?.method, 'POST');
    assert.equal(JSON.parse(String(calls[0]?.init?.body)).id, 't-1');
  });
});

test('client: create refusal carries the server message verbatim (scenario: Create refusal keeps the draft edits)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 409, body: { error: { code: 'conflict', message: 'task t-1 already exists' } } }), async () => {
    const result = await mod.createTask({ projectId: 'p1', id: 't-1' });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.serverMessage, 'task t-1 already exists');
  });
});

// ---- Dialog render + a11y source contracts ----

async function renderDialog(props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/task-dialog-view.ts');
  return renderToStaticMarkup(React.createElement(mod.NewTaskDialog, props));
}

const dialogProps = {
  fields: fillFieldsFromTemplate(BUGFIX, BLANK_FIELDS),
  templates: [BUGFIX, FEATURE],
  templateId: 'bugfix',
  submitting: false,
  error: null,
  onFieldChange: () => undefined,
  onTemplateChange: () => undefined,
  onSubmit: () => undefined,
  onSaveDraft: () => undefined,
  onClose: () => undefined,
};

test('dialog renders labelled fields with the template scaffolds pre-filled (scenario: Template pick pre-fills the form)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderDialog(dialogProps);
  assert.match(html, /role="dialog"/);
  assert.match(html, /aria-modal="true"/);
  assert.match(html, /aria-labelledby="new-task-heading"/);
  for (const label of ['Template', 'Title', 'Objective', 'Acceptance criteria', 'Scope in', 'Scope out', 'Task id']) {
    assert.match(html, new RegExp(`<label[^>]*>${label}`), `label ${label}`);
    assert.match(html, /htmlFor="new-task-[^"]+"|for="new-task-[a-zA-Z]+"/, 'htmlFor wiring');
  }
  assert.match(html, /Reproduce the defect/);
  assert.match(html, /The defect no longer reproduces/);
  assert.match(html, /<option value="bugfix"[^>]*selected[^>]*>|selected[^>]*value="bugfix"/);
  assert.match(html, /Create task/);
});

test('rk20 F6: dialog offers Save as draft beside Create task; container sends draftHeld', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderDialog(dialogProps);
  assert.match(html, /Save as draft/);
  assert.match(html, /Create task/);
  const container = readFileSync(new URL('../src/task-dialog.tsx', import.meta.url), 'utf8');
  assert.match(container, /draftHeld/);
  const view = readFileSync(new URL('../src/task-dialog-view.ts', import.meta.url), 'utf8');
  assert.match(view, /onSaveDraft/);
});

test('dialog shows the refusal message while open (scenario: Create refusal keeps the draft edits)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderDialog({ ...dialogProps, error: 'task t-1 already exists' });
  assert.match(html, /role="alert"/);
  assert.match(html, /task t-1 already exists/);
  // The user's edits remain in the fields alongside the message.
  assert.match(html, /Reproduce the defect/);
});

test('dialog disables every control while submitting (no second create can be sent)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderDialog({ ...dialogProps, submitting: true });
  assert.match(html, /Creating…/);
  const disabledCount = (html.match(/disabled=""/g) ?? []).length;
  assert.ok(disabledCount >= 8, `expected all controls disabled, saw ${disabledCount}`);
});

// R-U03b: the change picker lists existing changes (archived labelled
// and disabled), offers "New change", and always carries the optional
// tasks.md line id field.
test('dialog renders the OpenSpec change picker with archived disabled (R-U03b)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderDialog({
    ...dialogProps,
    fields: { ...dialogProps.fields, changeName: 'task-openspec-sync' },
    changes: [
      { name: 'task-openspec-sync', archived: false, ticked: 2, total: 5 },
      { name: 'old-change', archived: true, ticked: 5, total: 5 },
    ],
  });
  assert.match(html, /<label[^>]*>OpenSpec change/);
  assert.match(html, /<option value="task-openspec-sync"[^>]*>task-openspec-sync — 2\/5 ticked/);
  assert.match(html, /<option value="old-change"[^>]*disabled[^>]*>old-change \(archived\)/);
  assert.match(html, /<option value="__new__"[^>]*>New change…/);
  assert.match(html, /aria-label="New change name"/);
  assert.match(html, /<label[^>]*>tasks\.md line id \(optional\)/);
  // The container fetches the list and refuses a blank/invalid change
  // before any create goes out (the server refuses it too).
  const container = readFileSync(new URL('../src/task-dialog.tsx', import.meta.url), 'utf8');
  assert.match(container, /listSpecChanges/);
  assert.match(container, /isValidChangeName\(fields\.changeName\)/);
});

test('a11y sources: container traps focus, Escape closes without creating, focus restored (scenario: Escape closes without creating)', () => {
  const container = readFileSync(new URL('../src/task-dialog.tsx', import.meta.url), 'utf8');
  assert.match(container, /FOCUSABLE/);
  assert.match(container, /e\.key === 'Escape'/);
  assert.match(container, /closeRef\.current\(\)/);
  assert.match(container, /returnFocusRef/);
  // Escape only closes — the create path is reachable solely from submit.
  const escapeBlock = container.slice(container.indexOf("e.key === 'Escape'"), container.indexOf("e.key === 'Escape'") + 300);
  assert.doesNotMatch(escapeBlock, /createTask|onSubmit/);
  // One create in flight: a second submit while submitting is a no-op.
  assert.match(container, /submittingRef\.current\) return/);
  // R-U01c extracted the modal shell + field pattern into the shared
  // primitives (`ModalDialog`/`Field` in primitives-view.ts); the view
  // renders through them, so the source pins live there now. The
  // rendered-HTML assertions above still verify the contract.
  const primitives = readFileSync(new URL('../src/primitives-view.ts', import.meta.url), 'utf8');
  assert.match(primitives, /'aria-modal': 'true'/);
  assert.match(primitives, /htmlFor: id/);
  const view = readFileSync(new URL('../src/task-dialog-view.ts', import.meta.url), 'utf8');
  assert.match(view, /ModalDialog/);
});

test('palette discovers the New task action (task 2.2)', async () => {
  const { buildPaletteResults } = await import('../src/palette.ts');
  const results = buildPaletteResults({ tasks: [] });
  assert.ok(results.some((r) => r.kind === 'action' && r.id === 'new-task' && r.label === 'New task'));
  const found = buildPaletteResults({ query: 'new task', tasks: [] });
  assert.ok(found.some((r) => r.kind === 'action' && r.id === 'new-task'));
});
