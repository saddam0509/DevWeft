import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildReadiness } from './index.ts';

test('unreviewed tasks block ready status with exact pending counts and never auto-deploy', () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-readiness-'));
  try {
    mkdirSync(join(root, '.git'), { recursive: true });
    mkdirSync(join(root, 'openspec', 'changes', 'x'), { recursive: true });
    writeFileSync(join(root, '.git', 'HEAD'), 'ref: refs/heads/feature\n');
    writeFileSync(join(root, 'package.json'), JSON.stringify({ scripts: { test: 'node --test', build: 'tsc' } }));
    const report = buildReadiness({
      projectId: 'p1',
      repositoryPath: root,
      tasks: [
        { id: 't1', status: 'running' },
        { id: 't2', status: 'awaiting-review' },
        { id: 't3', status: 'integrated' },
      ],
      openspecChanges: [{ name: 'x', ticked: 2, total: 2, archived: false }],
    });
    assert.equal(report.ready, false);
    assert.equal(report.autoDeploy, false);
    assert.equal(report.counts.running, 1);
    assert.equal(report.counts.awaitingReview, 1);
    assert.equal(report.gates.find((g) => g.id === 'review')?.status, 'blocked');
    assert.equal(report.gates.find((g) => g.id === 'deploy')?.status, 'human-required');
    assert.equal(report.facts.hasGraphify, false);
    assert.equal(report.facts.branch, 'feature');
    assert.equal(report.facts.testCommand, 'node --test');
    assert.match(report.summary, /Not ready/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('clean reviewed project with graphify reports ready for human release steps', () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-readiness-ok-'));
  try {
    mkdirSync(join(root, '.git'), { recursive: true });
    mkdirSync(join(root, 'openspec', 'changes', 'x'), { recursive: true });
    mkdirSync(join(root, 'graphify-out'), { recursive: true });
    writeFileSync(join(root, 'graphify-out', 'graph.json'), '{}');
    const report = buildReadiness({
      projectId: 'p1',
      repositoryPath: root,
      tasks: [{ id: 't1', status: 'integrated' }],
      openspecChanges: [{ name: 'x', ticked: 3, total: 3, archived: false }],
    });
    assert.equal(report.ready, true);
    assert.equal(report.facts.hasGraphify, true);
    assert.equal(report.gates.find((g) => g.id === 'review')?.status, 'passed');
    assert.equal(report.autoDeploy, false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
