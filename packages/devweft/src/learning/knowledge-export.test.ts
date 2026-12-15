import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  KNOWLEDGE_EXPORT_KIND,
  KNOWLEDGE_EXPORT_VERSION,
  KNOWLEDGE_KINDS,
  createKnowledgeExportItem,
  createKnowledgeExporter,
  reviewKnowledgeSelection,
} from './knowledge-export.ts';
import type { KnowledgeEntryProvenance } from './knowledge-export.ts';

// Task 2.3 (EDU-18; DW-026/DW-023; AC-31; ADR-022/026; design D2/D8):
// Markdown knowledge export through the existing shared redactor path
// (portfolio-export.ts precedent) — selected entries only, provenance
// headers, a detected secret blocks its entry (listed with the redaction
// reason, never overridden, never written), no network. Unselected
// entries are never read into the bundle: only entries the caller hands
// in are touched.

const NOW = '2026-12-15T10:00:00.000Z';
const fakeApiKey = ['sk-', 'testkey1234567890'].join('');
const fakeGhToken = ['ghp_', 'testtoken1234567890abcd'].join('');

function tempDir(label: string): { root: string; cleanup: () => void } {
  const root = mkdtempSync(join(tmpdir(), `devweft-knowledge-export-${label}-`));
  return { root, cleanup: () => rmSync(root, { recursive: true, force: true }) };
}

const PROV: KnowledgeEntryProvenance = {
  origin: 'lesson-from-failed-check',
  assistanceMode: 'practice-with-hints',
  createdAt: '2026-12-01T09:00:00.000Z',
  updatedAt: '2026-12-02T09:00:00.000Z',
  projectRef: 'project-alpha',
  instanceRef: 'instance-alpha-1',
  primitiveRef: 'git-branching-01',
  evidenceRef: 'evidence-check-42',
};

function entry(overrides: Record<string, unknown> = {}) {
  return {
    id: 'entry-1',
    kind: 'note' as const,
    title: 'Git branch lesson',
    body: 'Always rebase before merging.\n',
    provenance: PROV,
    ...overrides,
  };
}

test('AC-31 selected-only: two selected entries export with provenance headers, the unselected entry is never read in', () => {
  const { root, cleanup } = tempDir('selected');
  try {
    const selected = [
      entry({ id: 'entry-1' }),
      entry({
        id: 'entry-2',
        kind: 'decision' as const,
        title: 'Chose SQLite',
        body: 'SQLite behind one Store port.\n',
        provenance: { ...PROV, origin: 'learner-authored', assistanceMode: 'independent' },
      }),
    ];
    // Built lazily: the unselected entry is never handed to the exporter.
    const unselectedBody = () => 'UNSELECTED-SECRET-BODY-SHOULD-NEVER-APPEAR';
    const folder = join(root, 'out');
    const exporter = createKnowledgeExporter({ clock: () => NOW });

    const outcome = exporter.exportKnowledge({
      folder,
      items: selected.map((e) => createKnowledgeExportItem(e)),
    });

    assert.equal(outcome.status, 'ok');
    if (outcome.status !== 'ok') return;
    assert.deepEqual(outcome.manifest.included.map((i) => i.id), ['entry-1', 'entry-2']);
    // Provenance retained per entry in the manifest.
    const prov1 = outcome.manifest.provenance.find((p) => p.id === 'entry-1')!;
    assert.equal(prov1.origin, 'lesson-from-failed-check');
    assert.equal(prov1.assistanceMode, 'practice-with-hints');
    assert.equal(prov1.projectRef, 'project-alpha');
    assert.equal(prov1.instanceRef, 'instance-alpha-1');
    assert.equal(prov1.primitiveRef, 'git-branching-01');
    assert.equal(prov1.evidenceRef, 'evidence-check-42');
    assert.equal(prov1.createdAt, PROV.createdAt);
    assert.equal(prov1.updatedAt, PROV.updatedAt);

    const md = readFileSync(join(folder, 'knowledge.md'), 'utf8');
    assert.ok(md.includes('## entry-1.md'));
    assert.ok(md.includes('Always rebase before merging.'));
    assert.ok(md.includes('Chose SQLite'));
    // Per-entry files carry the title + provenance header.
    const entryFile = readFileSync(join(folder, 'entry-1.md'), 'utf8');
    assert.ok(entryFile.includes('# Git branch lesson'));
    // Provenance headers present in the Markdown.
    assert.ok(md.includes('- origin: lesson-from-failed-check'));
    assert.ok(md.includes('- assistanceMode: practice-with-hints'));
    assert.ok(md.includes('- project: project-alpha'));
    assert.ok(md.includes('- createdAt: 2026-12-01T09:00:00.000Z'));
    assert.ok(md.includes('- evidence: evidence-check-42'));
    // Unselected entry never read into the bundle.
    assert.ok(!md.includes(unselectedBody()), 'unselected body absent');
    assert.ok(!md.includes('entry-3'));
    assert.equal(existsSync(join(folder, 'entry-3.md')), false);

    const manifest = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8'));
    assert.equal(manifest.kind, KNOWLEDGE_EXPORT_KIND);
    assert.equal(manifest.version, KNOWLEDGE_EXPORT_VERSION);
    assert.equal(JSON.stringify(manifest).includes(unselectedBody()), false);
  } finally {
    cleanup();
  }
});

test('AC-31 blocked-secret: a selected entry with a detected secret is listed with the reason, stays out, and blocks the whole export with nothing written', () => {
  const { root, cleanup } = tempDir('blocked');
  try {
    const clean = entry({ id: 'entry-1' });
    const leaky = entry({
      id: 'entry-leak',
      title: 'Leaked key note',
      body: `my key is ${fakeApiKey} oops\n`,
    });
    const folder = join(root, 'out');
    const exporter = createKnowledgeExporter({ clock: () => NOW });

    // Pre-write review names the block kind + reason, never the secret value.
    const review = reviewKnowledgeSelection([clean, leaky].map((e) => createKnowledgeExportItem(e)));
    const blocked = review.items.find((i) => i.id === 'entry-leak')!;
    assert.equal(blocked.verdict, 'blocked');
    assert.equal(blocked.blockKind, 'secret');
    assert.equal(blocked.overridable, false);
    assert.ok((blocked.reason ?? '').includes('secret'));
    assert.ok(blocked.findings.some((f) => f.kind === 'openai-key'));
    assert.ok(!JSON.stringify(review).includes(fakeApiKey), 'secret value never echoed');

    const outcome = exporter.exportKnowledge({
      folder,
      items: [clean, leaky].map((e) => createKnowledgeExportItem(e)),
    });
    assert.equal(outcome.status, 'refused');
    if (outcome.status === 'refused') {
      assert.equal(outcome.reason, 'blocked-items');
      assert.ok(outcome.review.items.some((i) => i.id === 'entry-leak' && i.verdict === 'blocked'));
      assert.ok(!JSON.stringify(outcome).includes(fakeApiKey));
    }
    assert.equal(existsSync(folder), false, 'nothing written while a secret is selected');
  } finally {
    cleanup();
  }
});

test('AC-31 blocked-secret cannot be overridden: an override attempt stays refused and writes nothing', () => {
  const { root, cleanup } = tempDir('no-override');
  try {
    const leaky = entry({ id: 'entry-leak', body: `token = '${fakeGhToken}';\n` });
    const folder = join(root, 'out');
    const exporter = createKnowledgeExporter({ clock: () => NOW });

    const outcome = exporter.exportKnowledge({
      folder,
      items: [createKnowledgeExportItem(leaky)],
      overrides: [{ id: 'entry-leak', reason: 'I really mean it' }],
    });

    assert.equal(outcome.status, 'refused');
    if (outcome.status === 'refused') assert.equal(outcome.reason, 'blocked-items');
    assert.equal(existsSync(folder), false);
  } finally {
    cleanup();
  }
});

test('a registered exact secret value blocks its entry by shared-redactor kind', () => {
  const e = entry({ id: 'entry-1', body: 'the password is hunter2-super-secret-value here\n' });
  const review = reviewKnowledgeSelection([createKnowledgeExportItem(e)], {
    secrets: ['hunter2-super-secret-value'],
  });
  assert.equal(review.items[0]!.verdict, 'blocked');
  assert.equal(review.items[0]!.blockKind, 'secret');
  assert.ok(review.items[0]!.findings.some((f) => f.kind === 'secret'));
  assert.ok(!JSON.stringify(review).includes('hunter2-super-secret-value'));
});

test('clean entries pass review with no findings', () => {
  const review = reviewKnowledgeSelection([createKnowledgeExportItem(entry())]);
  assert.equal(review.items[0]!.verdict, 'clean');
  assert.deepEqual(review.items[0]!.findings, []);
  assert.equal(review.items[0]!.blockKind, null);
});

test('empty selection is refused and nothing is written', () => {
  const { root, cleanup } = tempDir('empty');
  try {
    const folder = join(root, 'out');
    const exporter = createKnowledgeExporter({ clock: () => NOW });
    const outcome = exporter.exportKnowledge({ folder, items: [] });
    assert.equal(outcome.status, 'refused');
    if (outcome.status === 'refused') assert.equal(outcome.reason, 'empty-selection');
    assert.equal(existsSync(folder), false);
  } finally {
    cleanup();
  }
});

test('duplicate entry ids are refused before any write', () => {
  const { root, cleanup } = tempDir('dup');
  try {
    const folder = join(root, 'out');
    const exporter = createKnowledgeExporter({ clock: () => NOW });
    const outcome = exporter.exportKnowledge({
      folder,
      items: [createKnowledgeExportItem(entry()), createKnowledgeExportItem(entry())],
    });
    assert.equal(outcome.status, 'refused');
    if (outcome.status === 'refused') assert.equal(outcome.reason, 'invalid-input');
    assert.equal(existsSync(folder), false);
  } finally {
    cleanup();
  }
});

test('entry ids that escape the export folder are refused', () => {
  const { root, cleanup } = tempDir('escape');
  try {
    const folder = join(root, 'bundle');
    const exporter = createKnowledgeExporter({ clock: () => NOW });
    for (const bad of ['../evil', '/abs/evil', 'src/../../evil', '']) {
      const outcome = exporter.exportKnowledge({
        folder,
        items: [{ id: bad, content: 'x', kind: null, provenance: null }],
      });
      assert.equal(outcome.status, 'refused', `id ${JSON.stringify(bad)}`);
      assert.equal(existsSync(folder), false);
    }
  } finally {
    cleanup();
  }
});

test('an entry without provenance is refused fail-closed before any write', () => {
  const { root, cleanup } = tempDir('no-prov');
  try {
    const folder = join(root, 'out');
    const exporter = createKnowledgeExporter({ clock: () => NOW });
    const outcome = exporter.exportKnowledge({
      folder,
      items: [{ id: 'entry-1', content: 'body\n', kind: null, provenance: null }],
    });
    assert.equal(outcome.status, 'refused');
    if (outcome.status === 'refused') assert.equal(outcome.reason, 'invalid-input');
    assert.equal(existsSync(folder), false);
  } finally {
    cleanup();
  }
});

test('the export is local-only: no network-shaped file appears and the folder holds only local Markdown + manifest', () => {
  const { root, cleanup } = tempDir('local');
  try {
    const folder = join(root, 'out');
    const exporter = createKnowledgeExporter({ clock: () => NOW });
    const outcome = exporter.exportKnowledge({
      folder,
      items: [createKnowledgeExportItem(entry())],
    });
    assert.equal(outcome.status, 'ok');
    assert.deepEqual(readdirSync(folder).sort(), ['entry-1.md', 'knowledge.md', 'manifest.json']);
  } finally {
    cleanup();
  }
});

test('knowledge kinds are the closed EDU-18 set', () => {
  assert.deepEqual([...KNOWLEDGE_KINDS], ['note', 'decision', 'debugging-history', 'command', 'reference']);
});
