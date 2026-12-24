// New-task dialog render tests (web-premium-shell 4.4 WUX-24): essentials
// first, secondary fields folded under "More options", inline field errors,
// footer button order. Server-skips cleanly without react-dom.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BLANK_FIELDS,
  fillFieldsFromTemplate,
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

async function renderDialog(props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/task-dialog-view.ts');
  return renderToStaticMarkup(React.createElement(mod.NewTaskDialog, props));
}

const dialogProps = {
  fields: fillFieldsFromTemplate(BUGFIX, BLANK_FIELDS),
  templates: [BUGFIX],
  templateId: 'bugfix',
  submitting: false,
  error: null,
  onFieldChange: () => undefined,
  onTemplateChange: () => undefined,
  onSubmit: () => undefined,
  onSaveDraft: () => undefined,
  onClose: () => undefined,
};

// Essentials first: Title, Objective, Acceptance criteria render before the
// "More options" summary.
test('dialog renders essentials before More options', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderDialog(dialogProps);
  const titleIdx = html.indexOf('>Title<');
  const objectiveIdx = html.indexOf('>Objective<');
  const acceptanceIdx = html.indexOf('>Acceptance criteria<');
  const moreIdx = html.indexOf('<summary>More options</summary>');
  assert.ok(titleIdx >= 0 && objectiveIdx >= 0 && acceptanceIdx >= 0 && moreIdx >= 0);
  assert.ok(titleIdx < objectiveIdx, 'Title before Objective');
  assert.ok(objectiveIdx < acceptanceIdx, 'Objective before Acceptance criteria');
  assert.ok(acceptanceIdx < moreIdx, 'Acceptance criteria before More options');
});

// Secondary fields fold under the details element.
test('dialog folds Template and change picker under details', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderDialog(dialogProps);
  const detailsOpen = html.indexOf('<details');
  const detailsClose = html.indexOf('</details>');
  assert.ok(detailsOpen >= 0 && detailsClose > detailsOpen);
  // Everything between opening <details and </details> must contain Template,
  // OpenSpec change picker, scopes and Task id.
  const inside = html.slice(detailsOpen, detailsClose);
  assert.match(inside, /Template/);
  assert.match(inside, /OpenSpec change/);
  assert.match(inside, /Scope in/);
  assert.match(inside, /Scope out/);
  assert.match(inside, /Task id/);
  // Essentials are not inside the folded details.
  const before = html.slice(0, detailsOpen);
  assert.match(before, /Title/);
  assert.match(before, /Objective/);
  assert.match(before, /Acceptance criteria/);
});

// Details closed by default; open when templateId is set.
test('details closed by default and open when templateId set', { skip: available ? false : SKIP_MSG }, async () => {
  const closed = await renderDialog({ ...dialogProps, templateId: '' });
  assert.ok(!/<details[^>]*\bopen\b/.test(closed), 'details closed when no template');
  const open = await renderDialog({ ...dialogProps, templateId: 'bugfix' });
  assert.ok(/<details[^>]*\bopen\b/.test(open), 'details open when templateId set');
});

// Footer button order: Cancel, Save draft, Create.
test('footer button order Cancel, Save draft, Create', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderDialog(dialogProps);
  const cancelIdx = html.indexOf('Cancel');
  const draftIdx = html.indexOf('Save as draft');
  const createIdx = html.indexOf('Create task');
  assert.ok(cancelIdx >= 0 && draftIdx >= 0 && createIdx >= 0);
  assert.ok(cancelIdx < draftIdx, 'Cancel before Save as draft');
  assert.ok(draftIdx < createIdx, 'Save as draft before Create task');
  // Create is the submit button (primary action last).
  assert.match(html, /<button type="submit"[^>]*>Create task<\/button>/, 'Create task is the submit button');
});

// Missing title is marked inline on the field (Give the task a title.).
test('dialog marks missing title inline on the field', { skip: available ? false : SKIP_MSG }, async () => {
  const quiet = await renderDialog({ ...dialogProps, fields: { ...BLANK_FIELDS, title: '' } });
  assert.doesNotMatch(quiet, /Give the task a title\./, 'no error before a refused submit');
  const html = await renderDialog({ ...dialogProps, fields: { ...BLANK_FIELDS, title: '' }, error: 'Fill in the required fields.' });
  assert.match(html, /Give the task a title\./);
  // The error is attached to the title input via aria-describedby / field-error.
  assert.match(html, /id="new-task-title"/);
  assert.match(html, /aria-invalid/);
});
