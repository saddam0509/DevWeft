import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGitignore, GitignoreMatcher } from './gitignore.ts';

test('basename patterns match any segment', () => {
  const m = new GitignoreMatcher(parseGitignore('*.log\n', ''));
  assert.equal(m.isIgnored('a/b/c.log', false), true);
  assert.equal(m.isIgnored('c.log', false), true);
  assert.equal(m.isIgnored('a/b/c.txt', false), false);
});

test('anchored patterns match only from the base directory', () => {
  const m = new GitignoreMatcher(parseGitignore('/build\n', ''));
  assert.equal(m.isIgnored('build', true), true);
  assert.equal(m.isIgnored('src/build', true), false);
});

test('patterns containing a slash are anchored', () => {
  const m = new GitignoreMatcher(parseGitignore('doc/*.txt\n', ''));
  assert.equal(m.isIgnored('doc/a.txt', false), true);
  assert.equal(m.isIgnored('x/doc/a.txt', false), false);
});

test('directory-only patterns do not match files', () => {
  const m = new GitignoreMatcher(parseGitignore('temp/\n', ''));
  assert.equal(m.isIgnored('temp', true), true);
  assert.equal(m.isIgnored('temp', false), false);
});

test('comments and blank lines are skipped', () => {
  const m = new GitignoreMatcher(parseGitignore('# comment\n\n*.tmp\n', ''));
  assert.equal(m.isIgnored('a.tmp', false), true);
  assert.equal(m.isIgnored('# comment', false), false);
});

test('negation re-includes a file', () => {
  const m = new GitignoreMatcher(parseGitignore('*.log\n!important.log\n', ''));
  assert.equal(m.isIgnored('error.log', false), true);
  assert.equal(m.isIgnored('important.log', false), false);
});

test('double-star matches across segments', () => {
  const m = new GitignoreMatcher(parseGitignore('**/gen/**\n', ''));
  assert.equal(m.isIgnored('a/b/gen/c/d.ts', false), true);
  assert.equal(m.isIgnored('gen/x.ts', false), true);
  assert.equal(m.isIgnored('a/b/other.ts', false), false);
});

test('nested gitignore rules apply under their directory only', () => {
  const m = new GitignoreMatcher([
    ...parseGitignore('*.log\n', ''),
    ...parseGitignore('scratch/\n', 'sub'),
  ]);
  assert.equal(m.isIgnored('sub/scratch', true), true);
  assert.equal(m.isIgnored('other/scratch', true), false);
  assert.equal(m.isIgnored('anything.log', false), true);
});

test('later rules override earlier rules (deeper file wins)', () => {
  const m = new GitignoreMatcher([
    ...parseGitignore('*.md\n', ''),
    ...parseGitignore('!keep.md\n', ''),
  ]);
  assert.equal(m.isIgnored('keep.md', false), false);
  assert.equal(m.isIgnored('drop.md', false), true);
});

test('single-star does not cross segment boundaries', () => {
  const m = new GitignoreMatcher(parseGitignore('a/*/c.txt\n', ''));
  assert.equal(m.isIgnored('a/b/c.txt', false), true);
  assert.equal(m.isIgnored('a/b/d/c.txt', false), false);
});

test('character classes work', () => {
  const m = new GitignoreMatcher(parseGitignore('file[0-9].txt\n', ''));
  assert.equal(m.isIgnored('file3.txt', false), true);
  assert.equal(m.isIgnored('filex.txt', false), false);
});

test('empty matcher ignores nothing', () => {
  const m = new GitignoreMatcher([]);
  assert.equal(m.isIgnored('anything.log', false), false);
});
