import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

import {
  createUserTemplate, getAnyTemplate, listAllTemplates, MAX_TEMPLATE_FIELD_CHARS, removeUserTemplate, TemplateRefusal, updateUserTemplate,
} from './user.ts';

const body = (id: string, extra: Record<string, unknown> = {}) => ({
  id, title: 'T', description: 'D', objective: 'O', acceptanceCriteria: 'A', ...extra,
});

function withFile(fn: (path: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'dw-utpl-'));
  try { fn(join(dir, 'sub', 'task-templates.json')); } finally { rmSync(dir, { recursive: true, force: true }); }
}

function refusal(fn: () => unknown, code: string, re?: RegExp): void {
  assert.throws(fn, (e: unknown) => e instanceof TemplateRefusal && e.code === code && (re === undefined || re.test(e.message)));
}

test('a created template is listed after the four bundled ones, tagged user, and survives a re-read', () => {
  withFile((path) => {
    const made = createUserTemplate(path, body('release-notes', { scopeIn: 'docs/' }));
    assert.equal(made.version, 1);
    const all = listAllTemplates(path);
    assert.deepEqual(all.map((t) => t.source), ['bundled', 'bundled', 'bundled', 'bundled', 'user']);
    assert.equal(getAnyTemplate(path, 'release-notes')?.scopeIn, 'docs/');
    assert.equal(getAnyTemplate(path, 'nope'), null);
  });
});

test('create refuses bundled ids, duplicates and invalid shapes', () => {
  withFile((path) => {
    refusal(() => createUserTemplate(path, body('bugfix')), 'conflict', /bundled/);
    createUserTemplate(path, body('mine'));
    refusal(() => createUserTemplate(path, body('mine')), 'conflict', /already exists/);
    refusal(() => createUserTemplate(path, body('Bad Id')), 'invalid', /slug/);
    refusal(() => createUserTemplate(path, { ...body('x1'), extra: 1 }), 'invalid', /unknown key/);
    refusal(() => createUserTemplate(path, body('x2', { title: '' })), 'invalid', /title/);
    refusal(() => createUserTemplate(path, body('x3', { objective: 'o'.repeat(MAX_TEMPLATE_FIELD_CHARS + 1) })), 'invalid', /longer than/);
    refusal(() => createUserTemplate(path, 'text'), 'invalid');
    assert.equal(listAllTemplates(path).filter((t) => t.source === 'user').length, 1);
  });
});

test('update replaces the fields and raises the version; bundled and unknown ids are refused', () => {
  withFile((path) => {
    createUserTemplate(path, body('mine'));
    const next = updateUserTemplate(path, 'mine', body('mine', { title: 'New title', version: 99 }));
    assert.equal(next.title, 'New title');
    assert.equal(next.version, 2, 'the server owns the version');
    refusal(() => updateUserTemplate(path, 'feature', body('feature')), 'read-only');
    refusal(() => updateUserTemplate(path, 'ghost', body('ghost')), 'not-found');
    refusal(() => updateUserTemplate(path, 'mine', body('other')), 'invalid', /match the path/);
  });
});

test('remove deletes a user template; bundled and unknown ids are refused', () => {
  withFile((path) => {
    createUserTemplate(path, body('mine'));
    removeUserTemplate(path, 'mine');
    assert.equal(getAnyTemplate(path, 'mine'), null);
    refusal(() => removeUserTemplate(path, 'docs'), 'read-only');
    refusal(() => removeUserTemplate(path, 'mine'), 'not-found');
    assert.equal(listAllTemplates(path).length, 4);
  });
});

test('a damaged or hand-edited file never hides the bundled templates', () => {
  withFile((path) => {
    createUserTemplate(path, body('mine'));
    writeFileSync(path, '{ not json');
    assert.equal(listAllTemplates(path).length, 4);
    writeFileSync(path, JSON.stringify({ templates: [body('bugfix', { version: 1 }), { id: 'bad' }, body('ok', { version: 1 })] }));
    assert.deepEqual(listAllTemplates(path).map((t) => t.id), ['bugfix', 'feature', 'docs', 'investigate', 'ok']);
    assert.equal(listAllTemplates(path)[0]?.source, 'bundled', 'a user row with a bundled id never shadows it');
  });
});

test('the file is written as JSON with owner-only mode and no temp file left', () => {
  withFile((path) => {
    createUserTemplate(path, body('mine'));
    assert.equal((JSON.parse(readFileSync(path, 'utf8')) as { templates: unknown[] }).templates.length, 1);
    assert.deepEqual(readdirSync(dirname(path)), ['task-templates.json'], 'no temp file is left');
    if (process.platform !== 'win32') assert.equal(statSync(path).mode & 0o777, 0o600);
  });
});
