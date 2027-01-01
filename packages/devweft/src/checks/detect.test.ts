import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectChecks } from './detect.ts';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function tmp(name: string): string {
  const dir = mkdtempSync(join(tmpdir(), `checks-detect-${name}-`));
  return dir;
}

test('empty folder -> []', () => {
  const dir = tmp('empty');
  try {
    assert.deepStrictEqual(detectChecks(dir), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('package.json scripts: npm default test skipped', () => {
  const dir = tmp('npm-scripts');
  try {
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { test: 'echo "Error: no test specified" && exit 1' } }));
    assert.deepStrictEqual(detectChecks(dir), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('package.json scripts: test, lint, build, typecheck', () => {
  const dir = tmp('npm-all');
  try {
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({
        scripts: { test: 'vitest run', lint: 'eslint .', build: 'vite build', typecheck: 'tsc --noEmit' },
      }),
    );
    const got = detectChecks(dir);
    assert.deepStrictEqual(got.map((c) => c.name), ['typecheck', 'lint', 'test', 'build']);
    const testCheck = got.find((c) => c.name === 'test');
    assert.deepStrictEqual(testCheck?.command, ['npm', 'test']);
    assert.equal(testCheck?.source, 'package.json scripts.test');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('pnpm lockfile -> pnpm commands', () => {
  const dir = tmp('pnpm');
  try {
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { test: 'vitest run' } }));
    writeFileSync(join(dir, 'pnpm-lock.yaml'), '');
    const got = detectChecks(dir);
    const testCheck = got.find((c) => c.name === 'test');
    assert.deepStrictEqual(testCheck?.command, ['pnpm', 'test']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('yarn lockfile -> yarn commands', () => {
  const dir = tmp('yarn');
  try {
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { test: 'vitest run' } }));
    writeFileSync(join(dir, 'yarn.lock'), '');
    const got = detectChecks(dir);
    const testCheck = got.find((c) => c.name === 'test');
    assert.deepStrictEqual(testCheck?.command, ['yarn', 'test']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('bad package.json -> skipped, no throw', () => {
  const dir = tmp('bad-json');
  try {
    writeFileSync(join(dir, 'package.json'), '{not json');
    assert.deepStrictEqual(detectChecks(dir), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Python: pyproject.toml -> pytest', () => {
  const dir = tmp('py');
  try {
    writeFileSync(join(dir, 'pyproject.toml'), '[project]\nname = "x"\n');
    const got = detectChecks(dir);
    assert.deepStrictEqual(got.map((c) => c.name), ['test']);
    assert.deepStrictEqual(got[0]?.command, ['python3', '-m', 'pytest', '-q']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Python: pytest.ini only -> pytest', () => {
  const dir = tmp('pytest-ini');
  try {
    writeFileSync(join(dir, 'pytest.ini'), '[pytest]\n');
    const got = detectChecks(dir);
    assert.deepStrictEqual(got.map((c) => c.name), ['test']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Python: tests/ folder with test_*.py -> pytest', () => {
  const dir = tmp('tests-py');
  try {
    mkdirSync(join(dir, 'tests'), { recursive: true });
    writeFileSync(join(dir, 'tests', 'test_x.py'), 'def test_x(): pass\n');
    const got = detectChecks(dir);
    assert.deepStrictEqual(got.map((c) => c.name), ['test']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Python: pyproject mentions ruff -> ruff lint', () => {
  const dir = tmp('ruff');
  try {
    writeFileSync(join(dir, 'pyproject.toml'), '[tool.ruff]\nselect = ["E"]\n');
    const got = detectChecks(dir);
    const lint = got.find((c) => c.name === 'lint');
    assert.ok(lint);
    assert.deepStrictEqual(lint.command, ['ruff', 'check', '.']);
    assert.equal(lint.source, 'pyproject.toml ruff');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Go: go.mod -> go test and go build', () => {
  const dir = tmp('go');
  try {
    writeFileSync(join(dir, 'go.mod'), 'module example.com/x\ngo 1.23\n');
    const got = detectChecks(dir);
    assert.deepStrictEqual(got.map((c) => c.name), ['test', 'build']);
    const testCheck = got.find((c) => c.name === 'test');
    assert.deepStrictEqual(testCheck?.command, ['go', 'test', './...']);
    const buildCheck = got.find((c) => c.name === 'build');
    assert.deepStrictEqual(buildCheck?.command, ['go', 'build', './...']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Rust: Cargo.toml -> cargo test and cargo build', () => {
  const dir = tmp('rust');
  try {
    writeFileSync(join(dir, 'Cargo.toml'), '[package]\nname = "x"\nversion = "0.1.0"\nedition = "2021"\n');
    const got = detectChecks(dir);
    assert.deepStrictEqual(got.map((c) => c.name), ['test', 'build']);
    const testCheck = got.find((c) => c.name === 'test');
    assert.deepStrictEqual(testCheck?.command, ['cargo', 'test']);
    const buildCheck = got.find((c) => c.name === 'build');
    assert.deepStrictEqual(buildCheck?.command, ['cargo', 'build']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Makefile test target only when no other test found', () => {
  const dir = tmp('make-only');
  try {
    writeFileSync(join(dir, 'Makefile'), 'test:\n\trun\n');
    const got = detectChecks(dir);
    assert.deepStrictEqual(got.map((c) => c.name), ['test']);
    assert.deepStrictEqual(got[0]?.command, ['make', 'test']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Makefile ignored when package.json test exists', () => {
  const dir = tmp('make-plus-npm');
  try {
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { test: 'vitest run' } }));
    writeFileSync(join(dir, 'Makefile'), 'test:\n\trun\n');
    const got = detectChecks(dir);
    const tests = got.filter((c) => c.name === 'test');
    assert.equal(tests.length, 1);
    assert.equal(tests[0]?.source, 'package.json scripts.test');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('at most one per name - first ecosystem wins', () => {
  const dir = tmp('mixed');
  try {
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { test: 'vitest run' } }));
    writeFileSync(join(dir, 'go.mod'), 'module example.com/x\ngo 1.23\n');
    const got = detectChecks(dir);
    const tests = got.filter((c) => c.name === 'test');
    assert.equal(tests.length, 1);
    assert.equal(tests[0]?.source, 'package.json scripts.test');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
