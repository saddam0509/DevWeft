import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspectSkill, treeDigest } from './index.ts';
import { BUILTIN_SCANNER_NAME } from './index.ts';
import type { InspectionLimits, SkillFinding } from './index.ts';

const LIMITS: InspectionLimits = { maxFileBytes: 1024, maxTotalBytes: 4096, maxEntries: 1000 };

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-skill-inspect-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

/** Create a skill folder `<base>/<folderName>` holding `files` (relative path -> content). */
function makeSkill(
  base: string,
  folderName: string,
  files: Record<string, string | Buffer>,
  extra?: (dir: string) => void,
): string {
  const dir = join(base, folderName);
  mkdirSync(dir, { recursive: true });
  for (const [rel, content] of Object.entries(files)) {
    const target = join(dir, rel);
    mkdirSync(join(target, '..'), { recursive: true });
    writeFileSync(target, content);
  }
  extra?.(dir);
  return dir;
}

function skillFiles(name: string, more: Record<string, string | Buffer> = {}): Record<string, string | Buffer> {
  return {
    'SKILL.md': `---\nname: ${name}\ndescription: Formats tables.\n---\nBody\n`,
    'references/a.md': 'ref\n',
    LICENSE: 'MIT License\n',
    ...more,
  };
}

function hasFinding(result: { findings: SkillFinding[] }, code: string, severity?: string): boolean {
  return result.findings.some((f) => f.code === code && (severity === undefined || f.severity === severity));
}

function findFinding(result: { findings: SkillFinding[] }, code: string): SkillFinding | undefined {
  return result.findings.find((f) => f.code === code);
}

test('clean skill has no findings and low provisional risk (scenario: No findings is low)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'table-format', skillFiles('table-format'));
    const result = inspectSkill(dir);
    assert.deepEqual(result.findings, []);
    assert.equal(result.provisionalRisk, 'low');
    assert.equal(result.licence, 'MIT');
    assert.match(result.treeDigest, /^[0-9a-f]{64}$/);
  } finally {
    cleanup(base);
  }
});

test('missing SKILL.md is high (scenario: Missing SKILL.md is high)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'nodesc', { 'x.md': 'x' });
    const result = inspectSkill(dir);
    assert.ok(hasFinding(result, 'no-skill-manifest', 'high'));
    assert.equal(result.provisionalRisk, 'high');
  } finally {
    cleanup(base);
  }
});

test('name not matching parent folder is high (scenario: Name not matching parent folder is high)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'wrong-dir', skillFiles('other-name'));
    const result = inspectSkill(dir);
    assert.ok(hasFinding(result, 'invalid-name', 'high'));
    assert.equal(result.provisionalRisk, 'high');
  } finally {
    cleanup(base);
  }
});

test('invalid name format is high (scenario: Invalid name format is high)', () => {
  const base = tmpDir();
  try {
    const longName = 'a'.repeat(65);
    const cases: [string, string][] = [
      ['UPPER', 'Upper_Name'],
      ['under_score', 'under_score'],
      ['double--hyphen', 'double--hyphen'],
    ];
    for (const [folder, name] of cases) {
      const dir = makeSkill(join(base, folder), folder, skillFiles(name));
      const result = inspectSkill(dir);
      assert.ok(hasFinding(result, 'invalid-name', 'high'), `expected invalid-name for ${name}`);
      assert.equal(result.provisionalRisk, 'high');
    }
    // 65 chars: folder name itself is invalid, so the name cannot match a legal folder.
    const dir65 = makeSkill(base, longName, skillFiles(longName));
    const result65 = inspectSkill(dir65);
    assert.ok(hasFinding(result65, 'invalid-name', 'high'));
    assert.equal(result65.provisionalRisk, 'high');
  } finally {
    cleanup(base);
  }
});

test('missing description is high (scenario: Missing description is high)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'nodesc', { 'SKILL.md': '---\nname: nodesc\n---\nBody\n' });
    const result = inspectSkill(dir);
    assert.ok(hasFinding(result, 'invalid-description', 'high'));
    assert.equal(result.provisionalRisk, 'high');
  } finally {
    cleanup(base);
  }
});

test('oversize description is high (scenario: Oversize description is high)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'bigdesc', {
      'SKILL.md': `---\nname: bigdesc\ndescription: ${'x'.repeat(1025)}\n---\nBody\n`,
    });
    const result = inspectSkill(dir);
    assert.ok(hasFinding(result, 'invalid-description', 'high'));
    assert.equal(result.provisionalRisk, 'high');
  } finally {
    cleanup(base);
  }
});

test('symlink escaping the skill folder is high (scenario: Symlink escaping the skill folder is high)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'esc', skillFiles('esc'), (d) => {
      symlinkSync('/etc/passwd', join(d, 'p'));
    });
    const result = inspectSkill(dir);
    assert.ok(hasFinding(result, 'symlink-escape', 'high'));
    assert.equal(findFinding(result, 'symlink-escape')?.filePath, 'p');
    assert.equal(result.provisionalRisk, 'high');
  } finally {
    cleanup(base);
  }
});

test('binary file is high (scenario: Binary file is high)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'bin', skillFiles('bin', { tool: Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0, 1]) }));
    const result = inspectSkill(dir);
    assert.ok(hasFinding(result, 'binary', 'high'));
    assert.equal(findFinding(result, 'binary')?.filePath, 'tool');
    assert.equal(result.provisionalRisk, 'high');
  } finally {
    cleanup(base);
  }
});

test('install script file is high (scenario: Install script file is high)', () => {
  const base = tmpDir();
  try {
    for (const name of ['setup.py', 'install.sh', 'install.ps1']) {
      const dir = makeSkill(base, `inst-${name}`, skillFiles(`inst-${name}`, { [name]: 'payload' }));
      const result = inspectSkill(dir);
      assert.ok(hasFinding(result, 'install-script', 'high'), `expected install-script for ${name}`);
      assert.equal(findFinding(result, 'install-script')?.filePath, name);
      assert.equal(result.provisionalRisk, 'high');
    }
  } finally {
    cleanup(base);
  }
});

test('npm lifecycle hook is high (scenario: npm lifecycle hook is high)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'hook', skillFiles('hook', {
      'package.json': JSON.stringify({ scripts: { postinstall: 'echo ran' } }),
    }));
    const result = inspectSkill(dir);
    const finding = findFinding(result, 'lifecycle-postinstall');
    assert.ok(finding, 'expected lifecycle-postinstall finding');
    assert.equal(finding.severity, 'high');
    assert.equal(finding.filePath, 'package.json');
    assert.equal(result.provisionalRisk, 'high');
  } finally {
    cleanup(base);
  }
});

test('unparsable package.json is high (scenario: Unparsable package.json is high)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'badjson', skillFiles('badjson', { 'package.json': '{nope' }));
    const result = inspectSkill(dir);
    assert.ok(hasFinding(result, 'unparsable-package-json', 'high'));
    assert.equal(result.provisionalRisk, 'high');
  } finally {
    cleanup(base);
  }
});

test('oversize single file is high (scenario: Oversize single file is high)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'big', skillFiles('big', { 'big.txt': 'a'.repeat(2048) }));
    // Caps sized so SKILL.md/licence stay under the per-file cap and only big.txt trips it.
    const result = inspectSkill(dir, { limits: { maxFileBytes: 1024, maxTotalBytes: 1 << 20, maxEntries: 1000 } });
    assert.ok(hasFinding(result, 'oversize-file', 'high'));
    assert.equal(findFinding(result, 'oversize-file')?.filePath, 'big.txt');
    assert.equal(result.provisionalRisk, 'high');
  } finally {
    cleanup(base);
  }
});

test('oversize total is high (scenario: Oversize total is high)', () => {
  const base = tmpDir();
  try {
    // Each file under the per-file cap, combined size over the total cap.
    const dir = makeSkill(base, 'bigtotal', skillFiles('bigtotal', {
      'a.txt': 'a'.repeat(1500),
      'b.txt': 'b'.repeat(1500),
      'c.txt': 'c'.repeat(1500),
    }));
    const result = inspectSkill(dir, { limits: { maxFileBytes: 4096, maxTotalBytes: 3000, maxEntries: 1000 } });
    assert.ok(hasFinding(result, 'oversize-total', 'high'));
    assert.equal(result.provisionalRisk, 'high');
  } finally {
    cleanup(base);
  }
});

test('executable script is medium (scenario: Executable script is medium)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'ex', skillFiles('ex'), (d) => {
      writeFileSync(join(d, 'run.sh'), 'echo hi\n');
      chmodSync(join(d, 'run.sh'), 0o755);
    });
    const result = inspectSkill(dir);
    assert.ok(hasFinding(result, 'executable', 'medium'));
    assert.equal(findFinding(result, 'executable')?.filePath, 'run.sh');
    assert.equal(result.provisionalRisk, 'medium');
  } finally {
    cleanup(base);
  }
});

test('internal symlink is medium (scenario: Internal symlink is medium)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'lk', skillFiles('lk', { 't1.md': 'one' }), (d) => {
      symlinkSync('t1.md', join(d, 'cur'));
    });
    const result = inspectSkill(dir);
    assert.ok(hasFinding(result, 'symlink', 'medium'));
    assert.ok(!hasFinding(result, 'symlink-escape'));
    assert.equal(findFinding(result, 'symlink')?.filePath, 'cur');
    assert.equal(result.provisionalRisk, 'medium');
  } finally {
    cleanup(base);
  }
});

test('allowed-tools is surfaced as medium (scenario: allowed-tools is surfaced as medium)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'tools', {
      'SKILL.md': '---\nname: tools\ndescription: d\nallowed-tools: Bash(git:*)\n---\nBody\n',
    });
    const result = inspectSkill(dir);
    const finding = findFinding(result, 'pre-approved-tools');
    assert.ok(finding, 'expected pre-approved-tools finding');
    assert.equal(finding.severity, 'medium');
    assert.match(finding.message, /Bash\(git:\*\)/);
    assert.equal(result.provisionalRisk, 'medium');
  } finally {
    cleanup(base);
  }
});

test('no allowed-tools declaration produces no pre-approved-tools finding (scenario: No allowed-tools declaration)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'plain', skillFiles('plain'));
    const result = inspectSkill(dir);
    assert.ok(!hasFinding(result, 'pre-approved-tools'));
  } finally {
    cleanup(base);
  }
});

test('unknown licence goes to human review (scenario: Unknown licence goes to human review)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'nolicense', {
      'SKILL.md': '---\nname: nolicense\ndescription: Formats tables.\n---\nBody\n',
      'references/a.md': 'ref\n',
    });
    const result = inspectSkill(dir);
    assert.equal(result.licence, null);
    assert.ok(hasFinding(result, 'unknown-licence', 'medium'));
    assert.equal(result.provisionalRisk, 'medium');
  } finally {
    cleanup(base);
  }
});

test('known licence is recorded (scenario: Known licence is recorded)', () => {
  const base = tmpDir();
  try {
    const fromFile = makeSkill(base, 'mitfile', skillFiles('mitfile', {
      LICENSE: 'MIT License\n\nPermission is hereby granted...\n',
    }));
    assert.equal(inspectSkill(fromFile).licence, 'MIT');

    const fromPackage = makeSkill(base, 'mitpkg', {
      'SKILL.md': '---\nname: mitpkg\ndescription: Formats tables.\n---\nBody\n',
      'package.json': JSON.stringify({ name: 'mitpkg', license: 'Apache-2.0' }),
    });
    assert.equal(inspectSkill(fromPackage).licence, 'Apache-2.0');
  } finally {
    cleanup(base);
  }
});

test('inspection never runs a postinstall hook (scenario: Lifecycle hook is not run during inspection)', () => {
  const base = tmpDir();
  try {
    const marker = join(base, 'HOOK-RAN');
    const dir = makeSkill(base, 'hookrun', skillFiles('hookrun', {
      'package.json': JSON.stringify({ scripts: { postinstall: `touch ${marker}` } }),
    }));
    inspectSkill(dir);
    assert.equal(existsSync(marker), false);
  } finally {
    cleanup(base);
  }
});

test('inspection never runs an install script (scenario: Install script is not run during inspection)', () => {
  const base = tmpDir();
  try {
    const marker = join(base, 'INSTALL-RAN');
    const dir = makeSkill(base, 'instscript', skillFiles('instscript', {
      'install.sh': `#!/bin/sh\ntouch ${marker}\n`,
    }));
    const result = inspectSkill(dir);
    assert.ok(hasFinding(result, 'install-script', 'high'));
    assert.equal(existsSync(marker), false);
  } finally {
    cleanup(base);
  }
});

test('built-in findings carry the builtin scanner name (scenario: All findings stored in the single skill_findings table)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'named', skillFiles('named', { 'setup.py': 'x' }));
    const result = inspectSkill(dir);
    assert.ok(result.findings.every((f) => f.scanner === BUILTIN_SCANNER_NAME));
    assert.ok(result.findings.every((f) => f.scannerVersion === null));
  } finally {
    cleanup(base);
  }
});

test('high finding dominates medium (scenario: High finding dominates)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'both', skillFiles('both', { 'setup.py': 'x' }), (d) => {
      writeFileSync(join(d, 'run.sh'), 'echo hi\n');
      chmodSync(join(d, 'run.sh'), 0o755);
    });
    const result = inspectSkill(dir);
    assert.ok(hasFinding(result, 'install-script', 'high'));
    assert.ok(hasFinding(result, 'executable', 'medium'));
    assert.equal(result.provisionalRisk, 'high');
  } finally {
    cleanup(base);
  }
});

test('digest is stable across copies (scenario: Digest is stable across copies)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'stable', skillFiles('stable'));
    const d0 = treeDigest(dir);
    assert.match(d0, /^[0-9a-f]{64}$/);
    assert.equal(treeDigest(dir), d0);
    const copy = join(base, 'copy', 'stable');
    mkdirSync(join(copy, '..'), { recursive: true });
    // Copy file bytes only (no symlink following semantics needed here).
    for (const rel of ['SKILL.md', 'LICENSE', 'references/a.md']) {
      mkdirSync(join(copy, rel, '..'), { recursive: true });
      writeFileSync(join(copy, rel), readFileSync(join(dir, rel)));
    }
    assert.equal(treeDigest(copy), d0);
    assert.equal(inspectSkill(copy).treeDigest, d0);
  } finally {
    cleanup(base);
  }
});

test('content edit changes digest (scenario: Content edit changes digest)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'edited', skillFiles('edited'));
    const before = inspectSkill(dir).treeDigest;
    writeFileSync(join(dir, 'references/a.md'), 'ref\nx');
    assert.notEqual(treeDigest(dir), before);
    assert.notEqual(inspectSkill(dir).treeDigest, before);
  } finally {
    cleanup(base);
  }
});

test('executable-bit change changes digest (scenario: Executable-bit change changes digest)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'execbit', skillFiles('execbit'));
    const before = inspectSkill(dir).treeDigest;
    chmodSync(join(dir, 'references/a.md'), 0o755);
    assert.notEqual(treeDigest(dir), before);
  } finally {
    cleanup(base);
  }
});

test('added file changes digest (scenario: Added file changes digest)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'grows', skillFiles('grows'));
    const before = inspectSkill(dir).treeDigest;
    writeFileSync(join(dir, 'new.md'), '');
    assert.notEqual(treeDigest(dir), before);
  } finally {
    cleanup(base);
  }
});

test('symlink retarget changes digest (scenario: Symlink retarget changes digest)', () => {
  const base = tmpDir();
  try {
    const dir = makeSkill(base, 'retarget', skillFiles('retarget', { 't1.md': 'one', 't2.md': 'one' }), (d) => {
      symlinkSync('t1.md', join(d, 'cur'));
    });
    const before = inspectSkill(dir).treeDigest;
    rmSync(join(dir, 'cur'), { force: true });
    symlinkSync('t2.md', join(dir, 'cur'));
    assert.notEqual(treeDigest(dir), before);
  } finally {
    cleanup(base);
  }
});
