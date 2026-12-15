// Knowledge search view-model (R-N04, DW-013; ADR-025/018/023): query
// building, kind set, highlight segmentation, keyboard selection, and
// the no-index/empty/error state classification. Pure functions —
// scenarios mirror the web-knowledge-catalogue delta spec.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  KNOWLEDGE_KINDS,
  KNOWLEDGE_NO_INDEX_HINT,
  buildKnowledgeSearchPath,
  classifyKnowledgeOutcome,
  highlightSegments,
  moveSelection,
  searchStateCopy,
  type KnowledgeSearchRow,
} from '../src/knowledge-search.ts';

test('the kind set matches the server contract (doc, spec, adr, task, code)', () => {
  assert.deepEqual([...KNOWLEDGE_KINDS], ['doc', 'spec', 'adr', 'task', 'code']);
});

test('the search path carries q, kind and bounded limit (scenario: Search returns highlighted results)', () => {
  assert.equal(
    buildKnowledgeSearchPath('proj a', { query: 'quokka routing', kind: 'doc', limit: 25 }),
    '/v1/projects/proj%20a/knowledge/search?q=quokka+routing&kind=doc&limit=25',
  );
  assert.equal(
    buildKnowledgeSearchPath('p1', { query: 'x' }),
    '/v1/projects/p1/knowledge/search?q=x',
  );
});

test('an unknown kind is dropped, never sent (the server would 400)', () => {
  assert.equal(buildKnowledgeSearchPath('p1', { query: 'x', kind: 'bogus' }), '/v1/projects/p1/knowledge/search?q=x');
});

test('highlightSegments splits on every case-insensitive match, keeping text inert', () => {
  assert.deepEqual(highlightSegments('The QUOKKA routing and quokkaHelper', 'quokka'), [
    { text: 'The ', match: false },
    { text: 'QUOKKA', match: true },
    { text: ' routing and ', match: false },
    { text: 'quokka', match: true },
    { text: 'Helper', match: false },
  ]);
});

test('highlightSegments with a blank query returns one plain segment', () => {
  assert.deepEqual(highlightSegments('anything', '  '), [{ text: 'anything', match: false }]);
  assert.deepEqual(highlightSegments('anything', ''), [{ text: 'anything', match: false }]);
});

test('highlightSegments treats regex metacharacters literally', () => {
  assert.deepEqual(highlightSegments('a.b acb a.b', 'a.b'), [
    { text: '', match: false },
    { text: 'a.b', match: true },
    { text: ' acb ', match: false },
    { text: 'a.b', match: true },
    { text: '', match: false },
  ]);
});

test('moveSelection walks results and clamps at both ends (keyboard arrows)', () => {
  assert.equal(moveSelection(0, 1, 3), 1);
  assert.equal(moveSelection(1, 1, 3), 2);
  assert.equal(moveSelection(2, 1, 3), 2);
  assert.equal(moveSelection(0, -1, 3), 0);
  assert.equal(moveSelection(2, -1, 3), 1);
  assert.equal(moveSelection(-1, 1, 3), 0);
  assert.equal(moveSelection(-1, -1, 3), -1);
  assert.equal(moveSelection(0, 1, 0), -1);
});

test('503 knowledge-unavailable classifies as no-index with the CLI next action (scenario: No index yet state)', () => {
  const state = classifyKnowledgeOutcome({
    ok: false,
    failure: { kind: 'error', message: 'knowledge index unavailable; a rebuild may be needed', retryable: false },
  });
  assert.equal(state.kind, 'no-index');
  assert.match(KNOWLEDGE_NO_INDEX_HINT, /devweft knowledge/);
});

test('501 not-implemented also classifies as no-index', () => {
  const state = classifyKnowledgeOutcome({
    ok: false,
    failure: { kind: 'error', message: 'not implemented', retryable: false },
  });
  assert.equal(state.kind, 'no-index');
});

test('other failures stay errors; empty results are an explicit empty state', () => {
  const err = classifyKnowledgeOutcome({
    ok: false,
    failure: { kind: 'unreachable', message: 'Controller unreachable. Is `devweft serve` running?', retryable: true },
  });
  assert.equal(err.kind, 'error');
  const row: KnowledgeSearchRow = { path: 'README.md', kind: 'doc', snippet: 'quokka', score: 1.5 };
  assert.deepEqual(classifyKnowledgeOutcome({ ok: true, rows: [row] }), { kind: 'results', rows: [row], total: undefined });
  assert.deepEqual(classifyKnowledgeOutcome({ ok: true, rows: [] }), { kind: 'empty' });
});

test('rk20 F5: never-synced empty classifies as nothing-indexed, synced empty stays no-matches', () => {
  assert.deepEqual(
    classifyKnowledgeOutcome({ ok: true, rows: [], synced: false }),
    { kind: 'nothing-indexed' },
  );
  assert.deepEqual(
    classifyKnowledgeOutcome({ ok: true, rows: [], synced: true }),
    { kind: 'empty' },
  );
  // Results always win, synced or not.
  const row: KnowledgeSearchRow = { path: 'README.md', kind: 'doc', snippet: 'quokka', score: 1 };
  assert.deepEqual(
    classifyKnowledgeOutcome({ ok: true, rows: [row], synced: false }),
    { kind: 'results', rows: [row], total: undefined },
  );
  const copy = searchStateCopy({ kind: 'nothing-indexed' }, 'quokka');
  assert.match(copy.title, /Nothing indexed yet/);
  assert.match(copy.body, /registered|devweft knowledge/);
});

test('state copy names the query for the empty state and never promises a build button', () => {
  assert.match(searchStateCopy({ kind: 'empty' }, 'quokka').title, /quokka/);
  assert.match(searchStateCopy({ kind: 'no-index' }, 'quokka').body, /devweft knowledge/);
  assert.match(searchStateCopy({ kind: 'results', rows: [] }, 'x').title, /results/i);
});

test('paging: offset rides in the path and total flows to the results copy (web-ui-consistency 3.15)', () => {
  assert.equal(
    buildKnowledgeSearchPath('p1', { query: 'x', limit: 10, offset: 20 }),
    '/v1/projects/p1/knowledge/search?q=x&limit=10&offset=20',
  );
  // offset 0 is the first page — the server default already covers it.
  assert.equal(
    buildKnowledgeSearchPath('p1', { query: 'x', limit: 10, offset: 0 }),
    '/v1/projects/p1/knowledge/search?q=x&limit=10',
  );
  const row: KnowledgeSearchRow = { path: 'README.md', kind: 'doc', snippet: 'quokka', score: 1 };
  assert.deepEqual(
    classifyKnowledgeOutcome({ ok: true, rows: [row], total: 37 }),
    { kind: 'results', rows: [row], total: 37 },
  );
  assert.match(searchStateCopy({ kind: 'results', rows: [row], total: 37 }, 'quokka').title, /37 results/);
  // Without a total the page length is the honest count.
  assert.match(searchStateCopy({ kind: 'results', rows: [row] }, 'quokka').title, /1 result$/);
});
