// default-quality-stack: the quality card renders the three tools and their actions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const skip = dependencyAvailable('react-dom') ? false : 'SKIP: react-dom not installed';

test('quality stack card offers Init, Install/Build and the level select', { skip }, async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { QualityStackView } = await import('../src/quality-stack.ts');
  const render = (installed: boolean, canWrite = true): string => renderToStaticMarkup(createElement(QualityStackView, {
    status: {
      openspec: { installed: true, version: '2.4.2', initialised: false },
      graphify: { installed, version: null, graphAgeMs: null },
      ponytail: { level: 'full', installed: true },
    },
    projects: [], projectId: 'p', canWrite, busy: false, message: null,
    onProject() {}, onChange() {}, onInstallGraphify() {},
  }));
  const html = render(false);
  assert.match(html, /Init OpenSpec/);
  assert.match(html, /Install Graphify/);
  assert.match(html, /aria-label="Ponytail level"/);
  for (const level of ['off', 'lite', 'full', 'ultra']) assert.match(html, new RegExp(`value="${level}"`));
  assert.match(render(true), /Build graph/);
  assert.doesNotMatch(html.replace(/<button type="button" class="btn /g, ''), /<button/);
  assert.match(render(false, false), /read-only/);
});

test('training consent shows as a checkbox, off unless the project allowed it, disabled read-only', { skip }, async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { QualityStackView } = await import('../src/quality-stack.ts');
  const render = (trainingConsent: boolean | undefined, canWrite = true): string => renderToStaticMarkup(createElement(QualityStackView, {
    status: {
      openspec: { installed: true, version: '2.4.2', initialised: true },
      graphify: { installed: true, version: null, graphAgeMs: 0 },
      ponytail: { level: 'full', installed: true },
      ...(trainingConsent === undefined ? {} : { trainingConsent }),
    },
    projects: [], projectId: 'p', canWrite, busy: false, message: null,
    onProject() {}, onChange() {}, onInstallGraphify() {},
  }));
  assert.match(render(undefined), /Not allowed/);
  assert.doesNotMatch(render(false), /checked=""/);
  assert.match(render(true), /Allowed[\s\S]*checked=""/);
  assert.match(render(true, false), /type="checkbox"[^>]*disabled=""/);
});
