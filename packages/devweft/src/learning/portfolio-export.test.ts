import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  attributeArtefact,
  createPortfolioExporter,
  reviewPortfolioSelection,
} from './index.ts';

// Task 3.1 (DW-023/DW-022; ADR-022/026/035; design D5; QA-16): local
// Markdown+JSON export of learner-selected artefacts only, with the
// pre-write review/redaction step over the shared redactor. A detected
// secret blocks by default and can NEVER be overridden (spec: "a detected
// secret SHALL never be exported"); private source blocks by default but
// MAY be included by an explicit per-item override recorded in the
// manifest. Nothing is written while any secret-blocked item remains.

function tempDir(label: string): { root: string; cleanup: () => void } {
  const root = mkdtempSync(join(tmpdir(), `devweft-portfolio-${label}-`));
  return { root, cleanup: () => rmSync(root, { recursive: true, force: true }) };
}

function writeFile(root: string, rel: string, content: string): string {
  const full = join(root, rel);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, content, 'utf8');
  return full;
}

const NOW = '2026-12-15T10:00:00.000Z';
const fakeApiKey = ['sk-', 'testkey1234567890'].join('');
const fakeGhToken = ['ghp_', 'testtoken1234567890abcd'].join('');

test('QA-16: a selected secret fixture blocks the export and nothing is written', () => {
  const { root, cleanup } = tempDir('qa16');
  try {
    const source = writeFile(root, 'src/notes.ts', `const note = 'hello';\n`);
    const secret = writeFile(root, 'src/leak.ts', `export const K = '${fakeApiKey}';\n`);
    const folder = join(root, 'out');
    const exporter = createPortfolioExporter({ clock: () => NOW });

    const review = reviewPortfolioSelection([
      { id: 'src/notes.ts', content: readFileSync(source, 'utf8') },
      { id: 'src/leak.ts', content: readFileSync(secret, 'utf8') },
    ]);
    const blocked = review.items.find((i) => i.id === 'src/leak.ts')!;
    assert.equal(blocked.verdict, 'blocked');
    assert.equal(blocked.blockKind, 'secret');
    assert.ok(blocked.findings.some((f) => f.kind === 'openai-key'));
    assert.ok((blocked.reason ?? '').length > 0);

    const outcome = exporter.exportPortfolio({
      folder,
      items: [
        { id: 'src/notes.ts', content: readFileSync(source, 'utf8') },
        { id: 'src/leak.ts', content: readFileSync(secret, 'utf8') },
      ],
    });
    assert.equal(outcome.status, 'refused');
    if (outcome.status === 'refused') {
      assert.equal(outcome.reason, 'blocked-items');
      assert.ok(outcome.review.items.some((i) => i.id === 'src/leak.ts' && i.verdict === 'blocked'));
    }
    assert.equal(existsSync(folder), false, 'nothing written: export folder must not exist');
    assert.deepEqual(readdirSync(root).sort(), ['src']);
  } finally {
    cleanup();
  }
});

test('override scenario: one private-source item overridden, recorded in manifest, others stay excluded', () => {
  const { root, cleanup } = tempDir('override');
  try {
    const clean = writeFile(root, 'src/clean.ts', 'export const a = 1;\n');
    const privateSource = writeFile(root, 'private/client.ts', "const client = 'Acme confidential roadmap';\n");
    const otherPrivate = writeFile(root, 'private/internal.ts', "const internal = 'internal only note';\n");
    const folder = join(root, 'bundle');
    const exporter = createPortfolioExporter({ clock: () => NOW });

    const outcome = exporter.exportPortfolio({
      folder,
      items: [
        { id: 'src/clean.ts', content: readFileSync(clean, 'utf8') },
        {
          id: 'private/client.ts',
          content: readFileSync(privateSource, 'utf8'),
          markedPrivate: true,
        },
        {
          id: 'private/internal.ts',
          content: readFileSync(otherPrivate, 'utf8'),
          markedPrivate: true,
        },
      ],
      overrides: [{ id: 'private/client.ts', reason: 'own source, publish anyway' }],
    });

    assert.equal(outcome.status, 'ok');
    if (outcome.status !== 'ok') return;
    assert.deepEqual(outcome.manifest.included.map((i) => i.id), ['src/clean.ts', 'private/client.ts']);
    assert.deepEqual(outcome.manifest.excluded.map((i) => i.id), ['private/internal.ts']);
    assert.equal(outcome.manifest.excluded[0]!.reason, 'private-source-not-overridden');

    const json = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8')) as typeof outcome.manifest;
    assert.deepEqual(json.overrides, [
      {
        id: 'private/client.ts',
        reason: 'own source, publish anyway',
        at: NOW,
        findings: [],
      },
    ]);

    // Markdown lists included items only, with the override noted.
    const md = readFileSync(join(folder, 'portfolio.md'), 'utf8');
    assert.ok(md.includes('src/clean.ts'));
    assert.ok(md.includes('private/client.ts'));
    assert.ok(!md.includes('internal only note'), 'excluded content never appears');
    assert.ok(existsSync(join(folder, 'private', 'client.ts')));
    assert.equal(existsSync(join(folder, 'private', 'internal.ts')), false);
  } finally {
    cleanup();
  }
});

test('a detected secret can never be overridden: override attempt stays refused and writes nothing', () => {
  const { root, cleanup } = tempDir('secret-override');
  try {
    const secret = writeFile(root, 'src/leak.ts', `token = '${fakeGhToken}';\n`);
    const folder = join(root, 'out');
    const exporter = createPortfolioExporter({ clock: () => NOW });

    const outcome = exporter.exportPortfolio({
      folder,
      items: [{ id: 'src/leak.ts', content: readFileSync(secret, 'utf8') }],
      overrides: [{ id: 'src/leak.ts', reason: 'I really mean it' }],
    });

    assert.equal(outcome.status, 'refused');
    if (outcome.status === 'refused') assert.equal(outcome.reason, 'blocked-items');
    assert.equal(existsSync(folder), false);

    // The review itself already reports it cannot be overridden.
    const review = reviewPortfolioSelection([
      { id: 'src/leak.ts', content: readFileSync(secret, 'utf8') },
    ]);
    assert.equal(review.items[0]!.blockKind, 'secret');
    assert.equal(review.items[0]!.overridable, false);
  } finally {
    cleanup();
  }
});

test('export writes selected artefacts only, unselected project files never read into the bundle', () => {
  const { root, cleanup } = tempDir('selected');
  try {
    const one = writeFile(root, 'src/one.ts', 'export const one = 1;\n');
    const two = writeFile(root, 'src/two.ts', 'export const two = 2;\n');
    writeFile(root, 'src/three.ts', 'export const three = 3;\n'); // not selected
    writeFile(root, 'README-other.md', 'unselected readme\n');
    const folder = join(root, 'bundle');
    const exporter = createPortfolioExporter({ clock: () => NOW });

    const outcome = exporter.exportPortfolio({
      folder,
      items: [
        { id: 'src/one.ts', content: readFileSync(one, 'utf8') },
        { id: 'src/two.ts', content: readFileSync(two, 'utf8') },
      ],
    });

    assert.equal(outcome.status, 'ok');
    const md = readFileSync(join(folder, 'portfolio.md'), 'utf8');
    const manifest = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8')) as {
      included: Array<{ id: string }>;
    };
    assert.ok(!md.includes('three'), 'unselected file content absent');
    assert.ok(!md.includes('unselected readme'));
    assert.deepEqual(manifest.included.map((i) => i.id), ['src/one.ts', 'src/two.ts']);
    assert.equal(existsSync(join(folder, 'src', 'three.ts')), false);
    assert.equal(existsSync(join(folder, 'README-other.md')), false);
  } finally {
    cleanup();
  }
});

test('manifest copies attribution field-stably (task 2.3 shape)', () => {
  const { root, cleanup } = tempDir('attribution');
  try {
    const file = writeFile(root, 'src/work.ts', 'export const x = 1;\n');
    const attribution = attributeArtefact('src/work.ts', [
      { source: 'worker attempt wrote the file', actor: 'impl-worker-1', taskId: 't-1', taskRole: 'worker' },
    ]);
    const folder = join(root, 'bundle');
    const exporter = createPortfolioExporter({ clock: () => NOW });

    const outcome = exporter.exportPortfolio({
      folder,
      items: [{ id: 'src/work.ts', content: readFileSync(file, 'utf8'), attribution }],
    });

    assert.equal(outcome.status, 'ok');
    if (outcome.status !== 'ok') return;
    const entry = outcome.manifest.attributions[0]!;
    assert.equal(entry.artefactId, 'src/work.ts');
    assert.equal(entry.learnerContribution, 'none');
    assert.deepEqual(entry.aiGenerated.map((p) => p.taskId), ['t-1']);
    assert.deepEqual(
      Object.keys(entry),
      ['artefactId', 'learnerContribution', 'learner', 'aiGenerated', 'toolResult', 'unattributed'],
    );
    // Detached copy: mutating the returned manifest cannot rewrite the source.
    entry.aiGenerated[0]!.source = 'tampered';
    assert.equal(attribution.aiGenerated[0]!.source, 'worker attempt wrote the file');
  } finally {
    cleanup();
  }
});

test('registered secret values block by exact value kind (shared redactor)', () => {
  const review = reviewPortfolioSelection(
    [{ id: 'a.txt', content: 'the password is hunter2-super-secret-value here' }],
    { secrets: ['hunter2-super-secret-value'] },
  );
  assert.equal(review.items[0]!.verdict, 'blocked');
  assert.equal(review.items[0]!.blockKind, 'secret');
  assert.ok(review.items[0]!.findings.some((f) => f.kind === 'secret'));
  // Finding names kind/lines only, never the secret value.
  assert.ok(!JSON.stringify(review).includes('hunter2-super-secret-value'));
});

test('clean items pass review with no findings', () => {
  const review = reviewPortfolioSelection([
    { id: 'src/clean.ts', content: 'export const ok = true;\n' },
  ]);
  assert.equal(review.items[0]!.verdict, 'clean');
  assert.deepEqual(review.items[0]!.findings, []);
  assert.equal(review.items[0]!.blockKind, null);
  assert.equal(review.items[0]!.overridable, true);
});

test('empty selection is refused and nothing is written', () => {
  const { root, cleanup } = tempDir('empty');
  try {
    const folder = join(root, 'out');
    const exporter = createPortfolioExporter({ clock: () => NOW });
    const outcome = exporter.exportPortfolio({ folder, items: [] });
    assert.equal(outcome.status, 'refused');
    if (outcome.status === 'refused') assert.equal(outcome.reason, 'empty-selection');
    assert.equal(existsSync(folder), false);
  } finally {
    cleanup();
  }
});

test('duplicate item ids are refused before any write', () => {
  const { root, cleanup } = tempDir('dup');
  try {
    const folder = join(root, 'out');
    const exporter = createPortfolioExporter({ clock: () => NOW });
    const outcome = exporter.exportPortfolio({
      folder,
      items: [
        { id: 'src/a.ts', content: 'one' },
        { id: 'src/a.ts', content: 'two' },
      ],
    });
    assert.equal(outcome.status, 'refused');
    if (outcome.status === 'refused') assert.equal(outcome.reason, 'invalid-input');
    assert.equal(existsSync(folder), false);
  } finally {
    cleanup();
  }
});

test('artefact ids that escape the export folder are refused', () => {
  const { root, cleanup } = tempDir('escape');
  try {
    const folder = join(root, 'bundle');
    const exporter = createPortfolioExporter({ clock: () => NOW });
    for (const bad of ['../evil.ts', '/abs/evil.ts', 'src/../../evil.ts', '']) {
      const outcome = exporter.exportPortfolio({
        folder,
        items: [{ id: bad, content: 'x' }],
      });
      assert.equal(outcome.status, 'refused', `id ${JSON.stringify(bad)}`);
      assert.equal(existsSync(folder), false);
    }
  } finally {
    cleanup();
  }
});

test('manifest JSON lists included/excluded with reasons and override records, and is byte-stable', () => {
  const { root, cleanup } = tempDir('manifest');
  try {
    const clean = writeFile(root, 'src/clean.ts', 'export const ok = true;\n');
    const priv = writeFile(root, 'private/thing.ts', 'confidential\n');
    const folderA = join(root, 'a');
    const folderB = join(root, 'b');
    const exporter = createPortfolioExporter({ clock: () => NOW });
    const input = {
      items: [
        { id: 'src/clean.ts', content: readFileSync(clean, 'utf8') },
        { id: 'private/thing.ts', content: readFileSync(priv, 'utf8'), markedPrivate: true },
      ],
      overrides: [{ id: 'private/thing.ts', reason: 'mine to share' }],
    };
    assert.equal(exporter.exportPortfolio({ ...input, folder: folderA }).status, 'ok');
    assert.equal(exporter.exportPortfolio({ ...input, folder: folderB }).status, 'ok');
    const a = readFileSync(join(folderA, 'manifest.json'), 'utf8');
    const b = readFileSync(join(folderB, 'manifest.json'), 'utf8');
    assert.equal(a, b, 'same inputs produce a byte-identical manifest');
    const manifest = JSON.parse(a) as {
      kind: string;
      version: number;
      exportedAt: string;
      excluded: unknown[];
      overrides: Array<{ at: string }>;
    };
    assert.equal(manifest.kind, 'devweft-portfolio-export');
    assert.equal(manifest.version, 1);
    assert.equal(manifest.exportedAt, NOW);
    assert.deepEqual(manifest.excluded, []);
    assert.ok(manifest.overrides[0]!.at === NOW);
  } finally {
    cleanup();
  }
});

test('secret-named files block by name as private source (env file, key file)', () => {
  const review = reviewPortfolioSelection([
    { id: '.env', content: 'APP_NAME=demo\n' },
    { id: 'certs/server.key', content: 'not really a key body\n' },
    { id: '.env.example', content: 'APP_NAME=\n' },
  ]);
  const env = review.items[0]!;
  assert.equal(env.verdict, 'blocked');
  assert.equal(env.blockKind, 'private-source');
  assert.equal(env.overridable, true);
  const key = review.items[1]!;
  assert.equal(key.blockKind, 'private-source');
  // `.env.example` is the inert template shape (the isContentRefusedName
  // exemption): it does not block by name.
  const example = review.items[2]!;
  assert.equal(example.verdict, 'clean');
});
