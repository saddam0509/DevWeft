// project-browse-model: breadcrumb segments + folder choice (web-premium-shell 4.4 WUX-34)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { breadcrumbSegments, folderChoice, type FolderChoice } from '../src/project-browse-model.ts';
import type { BrowseEntryView } from '../src/api.ts';

const entry = (overrides: Partial<BrowseEntryView> = {}): BrowseEntryView => ({
  name: 'Projects',
  path: '/home/sadi/Projects',
  hasGit: false,
  hasOpenSpec: false,
  hasPackageJson: false,
  hasDocs: false,
  suggestedId: null,
  defaultBranch: null,
  alreadyRegistered: false,
  ...overrides,
});

test('breadcrumbSegments: /home/sadi/Projects gives 4 segments with cumulative paths', () => {
  const segs = breadcrumbSegments('/home/sadi/Projects');
  assert.equal(segs.length, 4);
  assert.deepEqual(segs, [
    { label: '/', path: '/' },
    { label: 'home', path: '/home' },
    { label: 'sadi', path: '/home/sadi' },
    { label: 'Projects', path: '/home/sadi/Projects' },
  ]);
});

test('breadcrumbSegments: / is one segment', () => {
  assert.deepEqual(breadcrumbSegments('/'), [{ label: '/', path: '/' }]);
});

test('breadcrumbSegments: trailing slash is ignored', () => {
  assert.deepEqual(breadcrumbSegments('/home/sadi/'), breadcrumbSegments('/home/sadi'));
});

test('breadcrumbSegments: Windows-style path does not throw', () => {
  assert.doesNotThrow(() => breadcrumbSegments('C:\\Users\\me'));
});

test('folderChoice: with entry uses suggestedId, entry path and defaultBranch', () => {
  const e = entry({ suggestedId: 'proj-1', defaultBranch: 'develop' });
  const c: FolderChoice = folderChoice('/home/sadi/Projects', e);
  assert.deepEqual(c, {
    id: 'proj-1',
    repositoryPath: '/home/sadi/Projects',
    targetBranch: 'develop',
  });
});

test('folderChoice: with entry but no suggestedId slugs the folder name', () => {
  const e = entry({ name: 'My Projects', suggestedId: null });
  const c = folderChoice('/some/other/Path', e);
  assert.equal(c.id, 'path');
  assert.equal(c.repositoryPath, '/some/other/Path');
  assert.equal(c.targetBranch, 'main');
});

test('folderChoice: without entry slugs the folder name and defaults branch to main', () => {
  const c = folderChoice('/home/sadi/Projects', null);
  assert.deepEqual(c, { id: 'projects', repositoryPath: '/home/sadi/Projects', targetBranch: 'main' });
});

test('folderChoice: without entry and empty path yields empty id and main', () => {
  const c = folderChoice('', null);
  assert.deepEqual(c, { id: '', repositoryPath: '', targetBranch: 'main' });
});
