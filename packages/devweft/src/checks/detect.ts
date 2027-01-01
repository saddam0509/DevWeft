// Detect project test/lint/build/typecheck commands from read-only file inspection
// (task-acceptance-gate task 1.1). Pure: no command execution, no network, no throws.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface ProposedCheck {
  name: 'test' | 'lint' | 'build' | 'typecheck';
  command: string[];
  source: string;
}

const DEFAULT_NPM_TEST = 'echo "Error: no test specified" && exit 1';

function packageManager(root: string): string {
  if (existsSync(join(root, 'pnpm-lock.yaml'))) return 'pnpm';
  if (existsSync(join(root, 'yarn.lock'))) return 'yarn';
  return 'npm';
}

function readText(file: string): string {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return '';
  }
}

function readJson(file: string): unknown {
  try {
    return JSON.parse(readText(file));
  } catch {
    return undefined;
  }
}

function hasTestPyFiles(dir: string): boolean {
  try {
    return readdirSync(dir).some((e) => e.startsWith('test_') && e.endsWith('.py'));
  } catch {
    return false;
  }
}

function hasPytestInSetupCfg(file: string): boolean {
  return /\[tool:pytest\]/m.test(readText(file));
}

function hasRuff(file: string): boolean {
  return /ruff/i.test(readText(file));
}

function hasTestTarget(file: string): boolean {
  return /^\s*test\s*:/m.test(readText(file));
}

function addIfMissing(
  checks: ProposedCheck[],
  name: ProposedCheck['name'],
  command: string[],
  source: string,
): void {
  if (!checks.some((c) => c.name === name)) {
    checks.push({ name, command, source });
  }
}

function npmTestCommand(pm: string): string[] {
  return [pm, 'test'];
}

function npmRunCommand(pm: string, script: string): string[] {
  return [pm, 'run', script];
}

/** Detect proposed checks for a project root. Read-only; missing/unreadable files never throw. */
export function detectChecks(root: string): ProposedCheck[] {
  const checks: ProposedCheck[] = [];
  const pm = packageManager(root);

  // --- package.json scripts ---
  const pkg = readJson(join(root, 'package.json')) as
    | { scripts?: Record<string, string> }
    | undefined;
  const scripts = pkg?.scripts;
  if (scripts) {
    if (scripts.test && scripts.test !== DEFAULT_NPM_TEST) {
      addIfMissing(checks, 'test', npmTestCommand(pm), 'package.json scripts.test');
    }
    if (scripts.lint) addIfMissing(checks, 'lint', npmRunCommand(pm, 'lint'), 'package.json scripts.lint');
    if (scripts.build) addIfMissing(checks, 'build', npmRunCommand(pm, 'build'), 'package.json scripts.build');
    if (scripts.typecheck) addIfMissing(checks, 'typecheck', npmRunCommand(pm, 'typecheck'), 'package.json scripts.typecheck');
  }

  // --- Python: pyproject.toml / pytest.ini / setup.cfg / tests/ ---
  const pyproject = existsSync(join(root, 'pyproject.toml'));
  const pytestIni = existsSync(join(root, 'pytest.ini'));
  const setupCfg = existsSync(join(root, 'setup.cfg')) && hasPytestInSetupCfg(join(root, 'setup.cfg'));
  const testsDir = existsSync(join(root, 'tests')) && hasTestPyFiles(join(root, 'tests'));

  if (!checks.some((c) => c.name === 'test') && (pyproject || pytestIni || setupCfg || testsDir)) {
    addIfMissing(checks, 'test', ['python3', '-m', 'pytest', '-q'], 'pyproject.toml/pytest.ini/setup.cfg/tests/');
  }
  if (pyproject && hasRuff(join(root, 'pyproject.toml')) && !checks.some((c) => c.name === 'lint')) {
    addIfMissing(checks, 'lint', ['ruff', 'check', '.'], 'pyproject.toml ruff');
  }

  // --- Go ---
  if (existsSync(join(root, 'go.mod'))) {
    if (!checks.some((c) => c.name === 'test')) addIfMissing(checks, 'test', ['go', 'test', './...'], 'go.mod');
    if (!checks.some((c) => c.name === 'build')) addIfMissing(checks, 'build', ['go', 'build', './...'], 'go.mod');
  }

  // --- Rust ---
  if (existsSync(join(root, 'Cargo.toml'))) {
    if (!checks.some((c) => c.name === 'test')) addIfMissing(checks, 'test', ['cargo', 'test'], 'Cargo.toml');
    if (!checks.some((c) => c.name === 'build')) addIfMissing(checks, 'build', ['cargo', 'build'], 'Cargo.toml');
  }

  // --- Makefile: test target only if no other test was found ---
  if (!checks.some((c) => c.name === 'test')) {
    const mk = join(root, 'Makefile');
    if (existsSync(mk) && hasTestTarget(mk)) {
      addIfMissing(checks, 'test', ['make', 'test'], 'Makefile test target');
    }
  }

  // Order: typecheck, lint, test, build
  const rank: Record<ProposedCheck['name'], number> = { typecheck: 0, lint: 1, test: 2, build: 3 };
  return checks.sort((a, b) => rank[a.name] - rank[b.name]);
}
