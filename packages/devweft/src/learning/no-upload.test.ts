// R-Q10e task 3.2 (learning-assessment-portfolio; DW-023/DW-026; ADR-035):
// the portfolio no-upload guarantee — export makes no network call and
// works with GitHub declined/absent (QA-09 decline scenario). The 3.1
// export writer is dispatched in parallel and does not exist in this
// base, so the guarantee is proven here as an offline-verification
// harness: a counting network seam (every egress primitive records an
// attempt and throws) driven around the landed local assessment /
// attribution functions, with zero attempts asserted. The seam is a
// live trap, not an inert stub: each primitive independently proves it
// counts and refuses.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createLearningAssessments } from './assessment.ts';
import {
  attributeArtefact,
  buildExportManifest,
} from './attribution.ts';
import {
  createCountingNetworkSeam,
  exportPortfolioOffline,
  NetworkDisabledError,
} from './no-upload.ts';
import type { OfflineExportInput, OfflineExportReport } from './no-upload.ts';

const HASH_A = 'a'.repeat(64);
const NOW = 1767225600000; // fixed clock: deterministic bytes

const dirs: string[] = [];

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function tmpDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-noupload-'));
  dirs.push(dir);
  return dir;
}

function okValue<T>(outcome: { status: string; value?: T }): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused`);
  return (outcome as { value: T }).value;
}

// Record one assessment through the landed 2.1 store port and one
// attribution through the landed 2.3 port — the local functions the
// offline export envelope carries.
function seed(store: Store) {
  const assessments = createLearningAssessments(store);
  const recorded = assessments.record({
    assessmentId: 'assess-1',
    competencyId: 'competency.git-basics',
    criterionId: 'criterion.explains-commit',
    level: 'developing',
    evidenceHashes: [HASH_A],
    productCheckStatus: 'passed',
  });
  if (recorded.status !== 'ok') assert.fail(`seed record refused: ${recorded.detail}`);
  const attribution = attributeArtefact('src/impl.ts', [
    { source: 'worker attempt wrote the file', actor: 'impl-worker-1', taskId: 't-1', taskRole: 'worker' },
    { source: 'learner commit abc123', actor: 'learner' },
  ]);
  return { assessment: recorded.value, attribution };
}

function exportInput(dir: string, over: Partial<OfflineExportInput> = {}): OfflineExportInput {
  const store = openStore(join(dir, 'devweft.db'));
  try {
    const { assessment, attribution } = seed(store);
    return {
      assessments: [assessment],
      attributions: [attribution],
      markdownPath: join(dir, 'bundle', 'portfolio.md'),
      jsonPath: join(dir, 'bundle', 'portfolio.json'),
      network: createCountingNetworkSeam(() => NOW),
      github: 'declined',
      now: () => NOW,
      ...over,
    };
  } finally {
    store.close();
  }
}

test('QA-09: learner declines GitHub entirely — export completes locally, zero network attempts', () => {
  const dir = tmpDir();
  const input = exportInput(dir, { github: 'declined' });
  const report = okValue(exportPortfolioOffline(input)) as OfflineExportReport;

  assert.equal(report.status, 'exported');
  assert.equal(report.github, 'declined');
  assert.equal(report.githubActionRequired, false, 'no GitHub action is offered as required');
  assert.equal(report.sharingPromptForced, false, 'no sharing prompt is forced');
  assert.equal(report.networkAttempts, 0, 'zero egress attempts through the counting seam');
  assert.equal(report.laterPushRequiresSeparateApproval, true);
  assert.deepEqual(report.destinations, []);
  assert.ok(existsSync(report.markdownPath), 'local Markdown written');
  assert.ok(existsSync(report.jsonPath), 'local JSON written');
  assert.deepEqual(report.includedArtefactIds, ['src/impl.ts']);
});

test('scenario: export makes no external call — completes with the network seam throwing on any attempt', () => {
  const dir = tmpDir();
  const input = exportInput(dir, { github: 'absent' });
  // Every egress primitive on the seam throws; if the export path touched
  // any of them the export could not complete.
  const report = okValue(exportPortfolioOffline(input)) as OfflineExportReport;

  assert.equal(report.github, 'absent');
  assert.equal(report.networkAttempts, 0);
  assert.equal(input.network!.count(), 0);
  const markdown = readFileSync(report.markdownPath, 'utf8');
  assert.match(markdown, /src\/impl\.ts/);
  assert.match(markdown, /developing/);
});

test('GitHub connected still uploads nothing: local files only, zero attempts, later push needs separate approval', () => {
  const dir = tmpDir();
  const input = exportInput(dir, { github: 'connected' });
  const report = okValue(exportPortfolioOffline(input)) as OfflineExportReport;

  assert.equal(report.github, 'connected');
  assert.equal(report.networkAttempts, 0);
  assert.equal(report.laterPushRequiresSeparateApproval, true);
  assert.deepEqual(report.destinations, []);
});

test('the counting seam is a live trap: every egress primitive records an attempt and refuses', async () => {
  const seam = createCountingNetworkSeam(() => NOW);

  await assert.rejects(() => seam.fetch('https://example.invalid/x'), NetworkDisabledError);
  assert.throws(() => seam.connect('example.invalid', 443), NetworkDisabledError);
  assert.throws(() => seam.lookup('example.invalid'), NetworkDisabledError);
  await assert.rejects(() => seam.providerCall('acme', 'free-1', 'prompt'), NetworkDisabledError);
  assert.throws(() => seam.gitPush('https://github.com/x/y.git', 'main'), NetworkDisabledError);
  assert.throws(() => seam.runCommand('curl', ['https://example.invalid']), NetworkDisabledError);

  assert.equal(seam.count(), 6);
  assert.deepEqual(
    seam.attempts().map((a) => a.kind),
    ['http-request', 'tcp-connect', 'dns-lookup', 'provider-call', 'git-push', 'shell-run'],
  );
  assert.ok(seam.attempts().every((a) => a.at === NOW), 'attempts stamped by the injected clock');
});

test('export writes only the selected artefacts: manifest copy matches the JSON bundle field-for-field', () => {
  const dir = tmpDir();
  const store = openStore(join(dir, 'devweft.db'));
  let unselected: ReturnType<typeof attributeArtefact>;
  try {
    const { assessment, attribution } = seed(store);
    unselected = attributeArtefact('src/secret-plan.ts', [
      { source: 'worker attempt wrote the file', actor: 'impl-worker-9', taskId: 't-9', taskRole: 'worker' },
    ]);
    const input: OfflineExportInput = {
      assessments: [assessment],
      attributions: [attribution], // unselected artefact is NOT in the input
      markdownPath: join(dir, 'portfolio.md'),
      jsonPath: join(dir, 'portfolio.json'),
      network: createCountingNetworkSeam(() => NOW),
      github: 'absent',
      now: () => NOW,
    };
    const report = okValue(exportPortfolioOffline(input)) as OfflineExportReport;
    const json = JSON.parse(readFileSync(report.jsonPath, 'utf8')) as {
      manifest: ReturnType<typeof buildExportManifest>;
      assessments: Array<{ level: string; criterionId: string; evidenceHashes: string[] }>;
    };

    assert.deepEqual(json.manifest, buildExportManifest([attribution]), 'attribution copied field-stably (2.3)');
    assert.equal(json.assessments[0]!.level, 'developing');
    assert.equal(json.assessments[0]!.criterionId, 'criterion.explains-commit');
    assert.deepEqual(json.assessments[0]!.evidenceHashes, [HASH_A]);
    const markdown = readFileSync(report.markdownPath, 'utf8');
    assert.match(markdown, /src\/impl\.ts/);
    assert.doesNotMatch(markdown + JSON.stringify(json), /secret-plan/, 'unselected artefact appears nowhere');
    assert.equal(unselected!.artefactId, 'src/secret-plan.ts');
  } finally {
    store.close();
  }
});

test('identical inputs export byte-identical files (fixed clock): nothing time- or network-dependent leaks in', () => {
  const dir = tmpDir();
  const store = openStore(join(dir, 'devweft.db'));
  try {
    const { assessment, attribution } = seed(store);
    const base: OfflineExportInput = {
      assessments: [assessment],
      attributions: [attribution],
      markdownPath: join(dir, 'a', 'p.md'),
      jsonPath: join(dir, 'a', 'p.json'),
      network: createCountingNetworkSeam(() => NOW),
      github: 'declined',
      now: () => NOW,
    };
    const r1 = okValue(exportPortfolioOffline(base)) as OfflineExportReport;
    const r2 = okValue(
      exportPortfolioOffline({
        ...base,
        markdownPath: join(dir, 'b', 'p.md'),
        jsonPath: join(dir, 'b', 'p.json'),
        network: createCountingNetworkSeam(() => NOW),
      }),
    ) as OfflineExportReport;

    assert.equal(readFileSync(r1.markdownPath, 'utf8'), readFileSync(r2.markdownPath, 'utf8'));
    assert.equal(readFileSync(r1.jsonPath, 'utf8'), readFileSync(r2.jsonPath, 'utf8'));
  } finally {
    store.close();
  }
});

test('invalid export input is refused and nothing is written', () => {
  const dir = tmpDir();
  const base = exportInput(dir);
  const same = join(dir, 'same.out');

  const refused = exportPortfolioOffline({ ...base, markdownPath: same, jsonPath: same });
  assert.equal(refused.status, 'refused');
  assert.equal(refused.reason, 'invalid-input');
  assert.equal(existsSync(same), false, 'refused export writes nothing');

  const noPath = exportPortfolioOffline({ ...base, markdownPath: '' });
  assert.equal(noPath.status, 'refused');
  assert.equal(noPath.reason, 'invalid-input');
});

test('the export module itself imports no egress primitive (source-level guard, ADR-035)', () => {
  const source = readFileSync(new URL('./no-upload.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /from\s+['"](?:node:)?(?:https?|net|dns|child_process)['"]/, 'no network/child-process imports');
  assert.doesNotMatch(source, /globalThis\.fetch/, 'no global fetch');
  assert.doesNotMatch(source, /node:https?|node:net|node:dns/, 'no raw egress module references');
});
