import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTRIBUTION_KINDS,
  attributeArtefact,
  attributeArtefacts,
  assessmentAttributionView,
  buildExportManifest,
  toExportManifestEntry,
} from './index.ts';

// Task 2.3 (DW-026/DW-023; ADR-026/022; design D4): contribution attribution
// per artefact from task and evidence provenance (task actor / tool
// evidence), never filename heuristics. Three kinds are kept separate
// end-to-end; unknown provenance is `unattributed`, never guessed learner;
// a purely AI-authored file attributes with learner contribution `none`.

test('closed contribution kinds are learner, ai-generated and tool-result', () => {
  assert.deepEqual([...CONTRIBUTION_KINDS], ['learner', 'ai-generated', 'tool-result']);
});

test('purely AI-authored file attributes with learner contribution none (scenario: AI work is not claimed as the learner\'s)', () => {
  const attribution = attributeArtefact('src/impl.ts', [
    { source: 'worker attempt wrote the file', actor: 'impl-worker-1', taskId: 't-1', taskRole: 'worker' },
  ]);

  assert.equal(attribution.artefactId, 'src/impl.ts');
  assert.deepEqual(attribution.learner, []);
  assert.equal(attribution.aiGenerated.length, 1);
  assert.equal(attribution.aiGenerated[0]!.kind, 'ai-generated');
  assert.equal(attribution.aiGenerated[0]!.taskId, 't-1');
  assert.deepEqual(attribution.toolResult, []);
  assert.deepEqual(attribution.unattributed, []);
  assert.equal(attribution.learnerContribution, 'none');
});

test('mixed-origin artefact lists learner, AI-generated and tool parts separately (scenario: Attribution shown per artefact)', () => {
  const attribution = attributeArtefact('src/mixed.ts', [
    { source: 'learner commit abc123', actor: 'learner' },
    { source: 'worker task t-2 attempt 1', actor: 'impl-worker-2', taskId: 't-2', taskRole: 'worker' },
    { source: 'node --test run 12/12', tool: 'node:test', engine: 'test-runner', evidenceHash: 'a'.repeat(64) },
  ]);

  assert.equal(attribution.learner.length, 1);
  assert.equal(attribution.learner[0]!.kind, 'learner');
  assert.equal(attribution.learner[0]!.source, 'learner commit abc123');
  assert.equal(attribution.aiGenerated.length, 1);
  assert.equal(attribution.toolResult.length, 1);
  assert.equal(attribution.toolResult[0]!.kind, 'tool-result');
  assert.equal(attribution.toolResult[0]!.tool, 'node:test');
  assert.equal(attribution.learnerContribution, 'some');
});

test('owner actor counts as the learner, as in the conversation actor label', () => {
  const attribution = attributeArtefact('notes.md', [
    { source: 'owner note', actor: 'owner' },
  ]);
  assert.equal(attribution.learner.length, 1);
  assert.equal(attribution.learnerContribution, 'some');
});

test('model output provenance attributes as AI-generated', () => {
  const attribution = attributeArtefact('draft.md', [
    { source: 'model explanation', actor: 'mentor-model', modelId: 'free-model-1' },
  ]);
  assert.equal(attribution.aiGenerated.length, 1);
  assert.equal(attribution.learnerContribution, 'none');
});

test('tool evidence provenance attributes as tool-result even without an actor task', () => {
  const attribution = attributeArtefact('run.log', [
    { source: 'check output', engine: 'registered-check:tests-pass', evidenceHash: 'b'.repeat(64) },
  ]);
  assert.equal(attribution.toolResult.length, 1);
  assert.equal(attribution.learnerContribution, 'none');
});

test('filename never decides attribution: learner-looking name with worker provenance is AI work', () => {
  const attribution = attributeArtefact('learner/My brilliant essay.ts', [
    { source: 'worker task t-9', actor: 'worker-9', taskId: 't-9', taskRole: 'worker' },
  ]);
  assert.equal(attribution.learnerContribution, 'none');
  assert.equal(attribution.aiGenerated.length, 1);
  assert.equal(attribution.learner.length, 0);
});

test('filename never decides attribution: AI-looking name with learner provenance is learner work', () => {
  const attribution = attributeArtefact('ai-generated-output.ts', [
    { source: 'learner text', actor: 'learner' },
  ]);
  assert.equal(attribution.learner.length, 1);
  assert.equal(attribution.aiGenerated.length, 0);
});

test('unknown provenance is unattributed, never guessed as learner', () => {
  const attribution = attributeArtefact('mystery.ts', [
    { source: 'found in the tree' },
  ]);
  assert.equal(attribution.learner.length, 0);
  assert.equal(attribution.aiGenerated.length, 0);
  assert.equal(attribution.toolResult.length, 0);
  assert.equal(attribution.unattributed.length, 1);
  assert.equal(attribution.unattributed[0]!.kind, 'unattributed');
  assert.equal(attribution.learnerContribution, 'unknown');
});

test('an artefact with no provenance parts attributes honestly as unknown', () => {
  const attribution = attributeArtefact('empty.ts', []);
  assert.equal(attribution.learnerContribution, 'unknown');
  assert.deepEqual(attribution.learner, []);
  assert.deepEqual(attribution.unattributed, []);
});

test('system-actor records alone do not prove authorship', () => {
  const attribution = attributeArtefact('recorded.ts', [
    { source: 'controller recorded evidence', actor: 'controller', taskId: 't-3' },
  ]);
  assert.equal(attribution.unattributed.length, 1);
  assert.equal(attribution.aiGenerated.length, 0);
  assert.equal(attribution.learnerContribution, 'unknown');
});

test('conflicting provenance signals stay unattributed rather than guessed', () => {
  const attribution = attributeArtefact('conflict.ts', [
    { source: 'learner or model?', actor: 'learner', modelId: 'free-model-1' },
  ]);
  assert.equal(attribution.unattributed.length, 1);
  assert.equal(attribution.learner.length, 0);
  assert.equal(attribution.aiGenerated.length, 0);
  assert.equal(attribution.learnerContribution, 'unknown');
});

test('worker-role task provenance attributes as AI-generated even when the controller recorded it', () => {
  const attribution = attributeArtefact('src/worker.ts', [
    { source: 'evidence recorded during worker attempt', actor: 'controller', taskId: 't-4', taskRole: 'worker' },
  ]);
  assert.equal(attribution.aiGenerated.length, 1);
  assert.equal(attribution.learnerContribution, 'none');
});

test('empty artefact id is refused', () => {
  assert.throws(() => attributeArtefact('  ', []), /artefactId/);
});

test('assessment view model shows the three kinds separately with sources', () => {
  const attributions = attributeArtefacts([
    {
      artefactId: 'src/a.ts',
      parts: [
        { source: 'learner edit', actor: 'learner' },
        { source: 'worker task t-5', actor: 'worker-5', taskId: 't-5', taskRole: 'worker' },
        { source: 'test run', tool: 'node:test' },
      ],
    },
    { artefactId: 'src/b.ts', parts: [{ source: 'worker task t-6', actor: 'worker-6', taskId: 't-6' }] },
  ]);

  const view = assessmentAttributionView(attributions);
  assert.equal(view.attributions.length, 2);
  const first = view.attributions[0]!;
  const second = view.attributions[1]!;
  assert.deepEqual(first.learner, ['learner edit']);
  assert.deepEqual(first.aiGenerated, ['worker task t-5']);
  assert.deepEqual(first.toolResult, ['test run']);
  assert.deepEqual(first.unattributed, []);
  assert.equal(first.learnerContribution, 'some');
  assert.equal(second.learnerContribution, 'none');
  assert.deepEqual(second.aiGenerated, ['worker task t-6']);
});

test('export manifest entry copies the attribution verbatim and field-stably', () => {
  const attribution = attributeArtefact('src/manifest.ts', [
    { source: 'worker task t-7', actor: 'worker-7', taskId: 't-7', taskRole: 'worker' },
    { source: 'learner fix', actor: 'learner' },
    { source: 'check output', tool: 'checker', evidenceHash: 'c'.repeat(64) },
    { source: 'unknown origin' },
  ]);

  const entry = toExportManifestEntry(attribution);
  assert.deepEqual(Object.keys(entry), [
    'artefactId', 'learnerContribution', 'learner', 'aiGenerated', 'toolResult', 'unattributed',
  ]);
  assert.equal(entry.artefactId, 'src/manifest.ts');
  assert.equal(entry.learnerContribution, 'some');
  assert.deepEqual(entry.learner, attribution.learner);
  assert.deepEqual(entry.aiGenerated, attribution.aiGenerated);
  assert.deepEqual(entry.toolResult, attribution.toolResult);
  assert.deepEqual(entry.unattributed, attribution.unattributed);

  // JSON-stable copy: serialising and parsing changes nothing.
  assert.deepEqual(JSON.parse(JSON.stringify(entry)), entry);
  // A second build is identical, field for field.
  assert.deepEqual(toExportManifestEntry(attribution), entry);
});

test('export manifest copy is detached from the assessment attribution', () => {
  const attribution = attributeArtefact('src/detached.ts', [
    { source: 'learner edit', actor: 'learner' },
  ]);
  const manifest = buildExportManifest([attribution]);
  assert.deepEqual(Object.keys(manifest), ['attributions']);
  assert.equal(manifest.attributions.length, 1);
  assert.equal(manifest.attributions[0]!.learner[0]!.source, 'learner edit');

  // Mutating the manifest copy must not rewrite the assessment record.
  manifest.attributions[0]!.learner[0]!.source = 'tampered';
  manifest.attributions[0]!.learnerContribution = 'none';
  assert.equal(attribution.learner[0]!.source, 'learner edit');
  assert.equal(attribution.learnerContribution, 'some');
});
