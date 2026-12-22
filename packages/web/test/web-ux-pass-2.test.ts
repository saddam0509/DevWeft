// web-ux-pass-2 (V01-V06): pure checks, no DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { contrastRatio } from '../src/tokens-contrast.ts';
import { buildLearningPathsView, packUsers, sharedPackRows } from '../src/learning-paths-view.ts';
import { getMissionProgress } from '../src/api.ts';
import { companionEvidenceText, companionReason } from '../src/companions.ts';
import { HistoryPanel } from '../src/history-view.ts';

const src = (name: string): string => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');

test('V01: a pack shared by several paths is one row naming every user', () => {
  const pack = (packId: string, sharedWith: string[]) => ({ packId, version: '1.0.0', sharedWith });
  const view = buildLearningPathsView({ paths: [
    { pathId: 'a', packs: [pack('own', []), pack('shared', ['b'])] },
    { pathId: 'b', packs: [pack('shared', ['a'])] },
  ] });
  const rows = sharedPackRows(view.paths);
  assert.deepEqual(rows.map((r) => r.packId), ['shared']);
  assert.deepEqual(packUsers(view.paths, rows[0]!), ['a', 'b']);
});

test('V01: not enrolled reads as a 200 and classifies as no enrolment', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('{"snapshot":null}', { status: 200, headers: { 'content-type': 'application/json' } }));
  const result = await getMissionProgress('p1', 'm1');
  assert.equal(result.ok, false);
  assert.match(result.ok ? '' : result.failure.message, /no enrolment/);
});

test('V02: no web source calls a knowledge sync endpoint', () => {
  for (const name of readdirSync(new URL('../src', import.meta.url))) {
    if (!/\.tsx?$/.test(name)) continue;
    assert.doesNotMatch(src(name), /knowledge\/(sync|rebuild)/, name);
  }
  assert.doesNotMatch(src('knowledge-search.ts'), /POST/);
});

test('V03: detection shows one short reason and ~ paths', () => {
  const detection = { verdict: 'not-found', evidence: [
    { target: 'http://127.0.0.1:47457', detail: 'not-found: connection refused on loopback' },
    { target: '/home/someone/.local/share/x', detail: 'not-found: no install at this path' },
  ] } as never;
  assert.equal(companionReason(detection), 'nothing listening on 127.0.0.1:47457');
  assert.match(companionEvidenceText(detection), /~\/\.local\/share\/x/);
  assert.doesNotMatch(companionEvidenceText(detection), /\/home\//);
});

test('V04: a segment narrower than its label draws no label', () => {
  const hour = 3600_000;
  const now = 100 * hour;
  const html = (ago: number): string => renderToStaticMarkup(createElement(HistoryPanel, {
    projectId: 'p', failure: null, onWindow: () => {}, windowMs: 24 * hour, now,
    transitions: [{ taskId: 't', from: 'ready', to: 'failed', at: now - ago }],
  } as never));
  const label = /history-seg-failed">Failed</;
  assert.match(html(12 * hour), label);
  assert.doesNotMatch(html(0.5 * hour), label);
});

test('V06: availability badge text meets 4.5:1 on the light surfaces', () => {
  const css = src('styles.css');
  const light = src('tokens.css').split('[data-theme="dark"] {')[0]!;
  const surfaces = ['bg-base', 'bg-surface'].map((n) => light.match(new RegExp(`--${n}: (#[0-9a-f]{6})`))![1]!);
  for (const badge of ['missing-local', 'partial', 'planned', 'installed']) {
    const text = css.match(new RegExp(`\\[data-theme="light"\\] \\.lp-badge-${badge} \\{[^}]*color: (#[0-9a-f]{6})`))
      ?? css.match(new RegExp(`\\[data-theme="light"\\] \\.lp-badge-${badge},[^{]*\\{[^}]*color: (#[0-9a-f]{6})`));
    assert.ok(text, `light colour for ${badge}`);
    const tint = css.match(new RegExp(`^[^[\\n]*\\.lp-badge-${badge}\\b[^{]*\\{[^}]*background: rgb\\((\\d+) (\\d+) (\\d+) / ([\\d.]+)\\)`, 'm'))!;
    assert.ok(tint, `tint for ${badge}`);
    const alpha = Number(tint[4]);
    for (const surface of surfaces) {
      const bg = '#' + [0, 1, 2].map((i) => Math.round(Number(tint[i + 1]) * alpha + parseInt(surface.slice(1 + 2 * i, 3 + 2 * i), 16) * (1 - alpha)).toString(16).padStart(2, '0')).join('');
      const ratio = contrastRatio(text[1]!, bg);
      assert.ok(ratio >= 4.5, `${badge}: ${ratio.toFixed(2)} on ${surface}`);
    }
  }
});
