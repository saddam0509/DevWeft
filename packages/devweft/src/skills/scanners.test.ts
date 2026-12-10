import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import {
  inspectIntake,
  landSkill,
  normaliseJsonFindings,
  normaliseSarifFindings,
  runScanners,
} from './index.ts';
import type { ScanOutcome, SkillScannerPort } from './index.ts';

// M3-04 (ADR-024): external scanners behind the port. JSON/SARIF output is
// normalised into the single skill_findings row shape; a missing scanner
// completes the intake on built-in findings alone; crashes record incomplete
// runs — never clean.

function tmpDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

function makeSource(base: string, name: string, withLicence = true): string {
  const dir = join(base, name);
  mkdirSync(join(dir, 'references'), { recursive: true });
  writeFileSync(join(dir, 'SKILL.md'), `---\nname: ${name}\ndescription: Formats tables.\n---\nBody\n`);
  writeFileSync(join(dir, 'references', 'a.md'), 'ref\n');
  if (withLicence) writeFileSync(join(dir, 'LICENSE'), 'MIT License\n');
  return dir;
}

function openTestStore(base: string): Store {
  return openStore(join(base, 'devweft.db'));
}

function fakeScanner(name: string, version: string | null, outcome: ScanOutcome): SkillScannerPort {
  return {
    name,
    version,
    async scan(): Promise<ScanOutcome> {
      return outcome;
    },
  };
}

const crashingScanner: SkillScannerPort = {
  name: 'crasher',
  version: '9.9',
  async scan(): Promise<ScanOutcome> {
    throw new Error('scanner process exploded');
  },
};

test('JSON scanner output is normalised with scanner name and version', () => {
  const out = normaliseJsonFindings(
    JSON.stringify([
      { severity: 'high', code: 'prompt-injection', file_path: 'SKILL.md', line: 3, message: 'ignore previous instructions' },
      { severity: 'medium', code: 'network-call', filePath: 'scripts/run.py', message: 'outbound request' },
      { severity: 'weird', message: 'unrecognised severity clamps to medium' },
    ]),
  );
  assert.equal(out.length, 3);
  assert.deepEqual(out[0], {
    severity: 'high',
    code: 'prompt-injection',
    filePath: 'SKILL.md',
    line: 3,
    message: 'ignore previous instructions',
  });
  assert.equal(out[1]?.filePath, 'scripts/run.py');
  assert.equal(out[1]?.line, null);
  assert.equal(out[2]?.severity, 'medium');
  assert.equal(out[2]?.code, 'finding');
});

test('SARIF scanner output is normalised into the same row shape', () => {
  const sarif = {
    version: '2.1.0',
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    runs: [
      {
        tool: { driver: { rules: [{ id: 'SK001', defaultConfiguration: { level: 'error' } }] } },
        results: [
          {
            ruleId: 'SK001',
            level: 'error',
            message: { text: 'embedded instruction override' },
            locations: [
              {
                physicalLocation: {
                  artifactLocation: { uri: 'references/guide.md' },
                  region: { startLine: 7 },
                },
              },
            ],
          },
          {
            ruleId: 'SK002',
            level: 'note',
            message: { text: 'minor note' },
            locations: [],
          },
        ],
      },
    ],
  };
  const out = normaliseSarifFindings(JSON.stringify(sarif));
  assert.equal(out.length, 2);
  assert.deepEqual(out[0], {
    severity: 'high',
    code: 'SK001',
    filePath: 'references/guide.md',
    line: 7,
    message: 'embedded instruction override',
  });
  assert.equal(out[1]?.severity, 'low');
  assert.equal(out[1]?.code, 'SK002');
  assert.equal(out[1]?.filePath, null);
  assert.equal(out[1]?.line, null);
});

test('runScanners stores JSON findings as skill_findings rows carrying scanner name and version', async () => {
  const base = tmpDir('devweft-skill-scan-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'table-format');
    const { intakeId } = landSkill(store, { dataRoot: base, sourceDir: src, intakeId: 'intake-json', actor: 'test' });
    inspectIntake(store, { dataRoot: base, intakeId });
    const scanner = fakeScanner('extscan', '1.2.3', {
      scanner: 'extscan',
      scannerVersion: '1.2.3',
      completed: true,
      findings: [
        { severity: 'high', code: 'prompt-injection', filePath: 'SKILL.md', line: 3, message: 'bad instruction' },
      ],
    });
    await runScanners(store, { dataRoot: base, intakeId, scanners: [scanner], actor: 'test' });
    const findings = store.listSkillFindings(intakeId).filter((f) => f.scanner === 'extscan');
    assert.equal(findings.length, 1);
    assert.equal(findings[0]?.scannerVersion, '1.2.3');
    assert.equal(findings[0]?.code, 'prompt-injection');
    const runs = store.listSkillScanRuns(intakeId);
    assert.equal(runs.length, 1);
    assert.equal(runs[0]?.completed, true);
    assert.equal(runs[0]?.findingCount, 1);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('runScanners with no external scanner installed completes on built-in findings alone', async () => {
  const base = tmpDir('devweft-skill-noscan-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'table-format');
    const { intakeId } = landSkill(store, { dataRoot: base, sourceDir: src, intakeId: 'intake-noscan', actor: 'test' });
    inspectIntake(store, { dataRoot: base, intakeId });
    const result = await runScanners(store, { dataRoot: base, intakeId, scanners: [], actor: 'test' });
    assert.equal(result.runs.length, 0);
    assert.equal(store.listSkillScanRuns(intakeId).length, 0);
    assert.equal(result.risk, 'low');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('scanner reports incomplete is recorded incomplete, never clean', async () => {
  const base = tmpDir('devweft-skill-incomplete-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'table-format');
    const { intakeId } = landSkill(store, { dataRoot: base, sourceDir: src, intakeId: 'intake-inc', actor: 'test' });
    inspectIntake(store, { dataRoot: base, intakeId });
    const scanner = fakeScanner('extscan', '1.0', {
      scanner: 'extscan',
      scannerVersion: '1.0',
      completed: false,
      findings: [],
    });
    const result = await runScanners(store, { dataRoot: base, intakeId, scanners: [scanner], actor: 'test' });
    const runs = store.listSkillScanRuns(intakeId);
    assert.equal(runs.length, 1);
    assert.equal(runs[0]?.completed, false);
    assert.equal(result.incompleteScanners.includes('extscan'), true);
    assert.equal(store.getSkillIntake(intakeId)?.status, 'review');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('scanner crashes before output is recorded incomplete', async () => {
  const base = tmpDir('devweft-skill-crash-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'table-format');
    const { intakeId } = landSkill(store, { dataRoot: base, sourceDir: src, intakeId: 'intake-crash', actor: 'test' });
    inspectIntake(store, { dataRoot: base, intakeId });
    const result = await runScanners(store, { dataRoot: base, intakeId, scanners: [crashingScanner], actor: 'test' });
    const runs = store.listSkillScanRuns(intakeId);
    assert.equal(runs.length, 1);
    assert.equal(runs[0]?.scanner, 'crasher');
    assert.equal(runs[0]?.completed, false);
    assert.equal(result.incompleteScanners.includes('crasher'), true);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('completed scan with zero findings is recorded complete with zero findings', async () => {
  const base = tmpDir('devweft-skill-clean-');
  const store = openTestStore(base);
  try {
    const src = makeSource(base, 'table-format');
    const { intakeId } = landSkill(store, { dataRoot: base, sourceDir: src, intakeId: 'intake-clean', actor: 'test' });
    inspectIntake(store, { dataRoot: base, intakeId });
    const scanner = fakeScanner('extscan', '2.0', {
      scanner: 'extscan',
      scannerVersion: '2.0',
      completed: true,
      findings: [],
    });
    await runScanners(store, { dataRoot: base, intakeId, scanners: [scanner], actor: 'test' });
    const runs = store.listSkillScanRuns(intakeId);
    assert.equal(runs.length, 1);
    assert.equal(runs[0]?.completed, true);
    assert.equal(runs[0]?.findingCount, 0);
    assert.equal(store.listSkillFindings(intakeId).filter((f) => f.scanner === 'extscan').length, 0);
  } finally {
    store.close();
    cleanup(base);
  }
});
