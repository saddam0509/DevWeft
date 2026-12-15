import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  checkCoreCompatibility,
  loadPackManifest,
  resolvePacks,
  validatePackManifest,
  type PackManifest,
} from './index.ts';

// R-Q01f tasks 3.1+3.2 (DW-026; ADR-028, ADR-034): example fixtures on disk
// under fixtures/<case>/pack.json plus the no-network / no-YAML /
// no-new-dependency source scan for this module. Fixtures are data only:
// nothing here is executed, fetched or imported beyond JSON text.

const packsDir = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(packsDir, 'fixtures');

function fixturePath(caseName: string): string {
  return join(fixturesDir, caseName);
}

function loadValid(caseName: string): PackManifest {
  const result = loadPackManifest(fixturePath(caseName));
  assert.equal(result.ok, true, `${caseName}: ${JSON.stringify(result)}`);
  if (!result.ok) throw new Error('unreachable');
  return result.pack;
}

function issuePaths(caseName: string): string[] {
  const result = loadPackManifest(fixturePath(caseName));
  assert.equal(result.ok, false, `${caseName} must be refused`);
  return result.ok ? [] : result.issues.map((i) => i.path);
}

// --- Task 3.1 valid fixtures -------------------------------------------------

test('Valid mission fixture carries the brief §3.2 apartment-management shape (task 3.1)', () => {
  const pack = loadValid('valid-mission');
  assert.equal(pack.schemaVersion, 1);
  assert.equal(pack.id, 'example-publisher.apartment-management');
  assert.equal(pack.version, '1.2.0');
  assert.equal(pack.name, 'A Better Place to Live');
  assert.equal(pack.type, 'mission');
  assert.equal(pack.publisher, 'example-publisher');
  assert.equal(pack.license, 'CC-BY-4.0');
  assert.equal(pack.compatibility.core, '>=0.1.0 <1.0.0');
  assert.equal(pack.compatibility.learningRuntime, '^1.0.0');
  assert.deepEqual(pack.locales, ['en', 'bn']);
  assert.equal(pack.level, 'beginner');
  assert.equal(pack.estimatedMinutes, 1200);
  assert.equal(pack.entrypoint, 'content/introduction.md');
  assert.deepEqual(pack.dependencies, [
    { id: 'official.git-fundamentals', version: '^1.0.0', optional: false },
  ]);
  assert.deepEqual(pack.requiresCapabilities, ['research', 'openspec', 'git', 'browser-testing']);
  assert.deepEqual(pack.resources, [{ id: 'synthetic-resident-messages', path: 'fixtures/messages.json' }]);
  assert.deepEqual(pack.offline, { reading: true, deterministicExercises: true, remoteAI: false });
  assert.deepEqual(pack.permissionsRequested, {
    network: false,
    shell: false,
    externalWrite: false,
    modelUse: 'none',
  });
});

test('Valid path fixture references the shared course instead of copying it (task 3.1)', () => {
  const path = loadValid('valid-path');
  assert.equal(path.type, 'path');
  assert.deepEqual(path.dependencies, [
    { id: 'official.git-fundamentals', version: '^1.0.0', optional: false },
  ]);
  assert.deepEqual(path.resources, []);
});

test('Fixtures are pure data: loading twice is identical and validation does not mutate its input (task 3.1)', () => {
  const first = loadValid('valid-mission');
  const second = loadValid('valid-mission');
  assert.deepEqual(first, second);
  const raw = JSON.parse(readFileSync(join(fixturePath('valid-mission'), 'pack.json'), 'utf8')) as unknown;
  const snapshot = JSON.stringify(raw);
  assert.equal(validatePackManifest(raw).ok, true);
  assert.equal(JSON.stringify(raw), snapshot, 'validate must not mutate the parsed fixture');
});

test('Mission + path resolve against the shared course pinned once (task 3.1)', () => {
  const catalog = [loadValid('valid-mission'), loadValid('valid-path'), loadValid('valid-course')];
  const result = resolvePacks(
    ['example-publisher.apartment-management', 'example-publisher.apartment-path'],
    catalog,
  );
  assert.equal(result.ok, true, JSON.stringify(result));
  if (!result.ok) return;
  const course = result.lock.packs.filter((p) => p.id === 'official.git-fundamentals');
  assert.equal(course.length, 1, 'one pinned version per id across the whole graph');
  assert.equal(course[0]?.version, '1.0.0');
  assert.deepEqual(result.lock.dependencies['example-publisher.apartment-management'], [
    'official.git-fundamentals',
  ]);
  assert.deepEqual(result.lock.dependencies['example-publisher.apartment-path'], [
    'official.git-fundamentals',
  ]);
});

// --- Task 3.1 negative fixtures, one per refusal class -----------------------

const INVALID_FIXTURES: Array<{ caseName: string; expectedPaths: string[] }> = [
  { caseName: 'invalid-future-schema', expectedPaths: ['schemaVersion'] },
  { caseName: 'invalid-missing-schema-version', expectedPaths: ['schemaVersion'] },
  { caseName: 'invalid-non-object', expectedPaths: ['$'] },
  { caseName: 'invalid-unknown-field', expectedPaths: ['verified'] },
  { caseName: 'invalid-host-metadata', expectedPaths: ['digest', 'sizeBytes', 'reviewState'] },
  { caseName: 'invalid-hook-field', expectedPaths: ['onInstall'] },
  { caseName: 'invalid-unknown-kind', expectedPaths: ['type'] },
  { caseName: 'invalid-non-semver-version', expectedPaths: ['version'] },
  { caseName: 'invalid-malformed-core-range', expectedPaths: ['compatibility.core'] },
  { caseName: 'invalid-escaping-entrypoint', expectedPaths: ['entrypoint'] },
  { caseName: 'invalid-unknown-permission', expectedPaths: ['permissionsRequested.credentials'] },
  { caseName: 'invalid-data-pack-shell', expectedPaths: ['permissionsRequested.shell'] },
  { caseName: 'invalid-dependency-url', expectedPaths: ['dependencies[0].url'] },
];

for (const { caseName, expectedPaths } of INVALID_FIXTURES) {
  test(`Negative fixture ${caseName} is refused at ${expectedPaths.join(', ')} (task 3.1)`, () => {
    const paths = issuePaths(caseName);
    for (const expected of expectedPaths) {
      assert.ok(paths.includes(expected), `${caseName}: expected ${expected} in ${paths.join(', ')}`);
    }
  });
}

test('Host-excluded core range validates structurally but is refused by compatibility + resolver (task 3.1)', () => {
  const pack = loadValid('invalid-host-excluded-core');
  const check = checkCoreCompatibility(pack.compatibility.core);
  assert.equal(check.ok, false);
  if (!check.ok) {
    assert.equal(check.declaredRange, '>=2.0.0');
    assert.match(check.reason, /0\.1\.0|host/i);
  }
  const resolved = resolvePacks([pack.id], [pack]);
  assert.equal(resolved.ok, false);
  if (!resolved.ok) {
    assert.ok(resolved.issues.some((i) => i.code === 'core'), JSON.stringify(resolved.issues));
  }
});

test('Resolver refusal classes over the fixtures: missing, cycle, range conflict, declared conflict, depth (task 3.1)', () => {
  const mission = loadValid('valid-mission');
  const course = loadValid('valid-course');

  const missing = resolvePacks([mission.id], [mission]);
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.ok(missing.issues.some((i) => i.code === 'missing'), JSON.stringify(missing.issues));

  const cyclicCourse: PackManifest = {
    ...course,
    dependencies: [{ id: mission.id, version: '>=1.0.0', optional: false }],
  };
  const cycle = resolvePacks([mission.id], [mission, cyclicCourse]);
  assert.equal(cycle.ok, false);
  if (!cycle.ok) assert.ok(cycle.issues.some((i) => i.code === 'cycle'), JSON.stringify(cycle.issues));

  const otherMission: PackManifest = {
    ...mission,
    id: 'example-publisher.other-mission',
    dependencies: [{ id: 'official.git-fundamentals', version: '^2.0.0', optional: false }],
  };
  const courseV2: PackManifest = { ...course, version: '2.0.0' };
  const conflictRanges = resolvePacks([mission.id, otherMission.id], [mission, otherMission, course, courseV2]);
  assert.equal(conflictRanges.ok, false);
  if (!conflictRanges.ok) {
    assert.ok(conflictRanges.issues.some((i) => i.code === 'range'), JSON.stringify(conflictRanges.issues));
  }

  const conflicting: PackManifest = {
    ...mission,
    conflicts: [{ id: 'official.git-fundamentals' }],
  };
  const declared = resolvePacks([conflicting.id], [conflicting, course]);
  assert.equal(declared.ok, false);
  if (!declared.ok) assert.ok(declared.issues.some((i) => i.code === 'conflict'), JSON.stringify(declared.issues));

  const depth = resolvePacks([mission.id], [mission, course], { maxDepth: 1 });
  assert.equal(depth.ok, false);
  if (!depth.ok) assert.ok(depth.issues.some((i) => i.code === 'depth'), JSON.stringify(depth.issues));
});

// --- Task 3.2 no-network / no-YAML / no-new-dependency surface scan ---------

function packSourceFiles(): string[] {
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith('.ts') && !name.endsWith('.test.ts')) files.push(path);
    }
  };
  walk(packsDir);
  return files.sort();
}

// Patterns are assembled so this test file cannot match its own scan.
const NETWORK_PATTERNS: RegExp[] = [
  /\bfetch\s*\(/,
  /\bXMLHttpRequest\b/,
  /\bWebSocket\b/,
  new RegExp('node:' + '(http|https|net|dns|tls|dgram)' + '\\b'),
  new RegExp('https?' + '://'),
  /\bchild_process\b/,
  /\beval\s*\(/,
  /\bnew Function\b/,
];
const YAML_PATTERNS: RegExp[] = [
  new RegExp('\\b' + 'ya' + 'ml\\b', 'i'),
  new RegExp('js' + '-' + 'ya' + 'ml'),
  /\.ya?mle?\b/i,
  /^\s*---\s*$/m,
];
const IMPORT_SPEC_RE = /(?:import|export)\s[^'";]*?from\s*['"]([^'"]+)['"]|import\s+['"]([^'"]+)['"]/g;

test('No network call, no YAML and no new dependency anywhere in the packs module (task 3.2; ADR-028)', () => {
  const files = packSourceFiles();
  assert.ok(files.length >= 4, `expected module sources, found ${files.length}`);
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    for (const pattern of NETWORK_PATTERNS) {
      assert.doesNotMatch(source, pattern, `${file} matches network/execution pattern ${pattern}`);
    }
    for (const pattern of YAML_PATTERNS) {
      assert.doesNotMatch(source, pattern, `${file} matches YAML pattern ${pattern}`);
    }
    // No new dependency: every import is a Node builtin or a relative .ts path.
    for (const match of source.matchAll(IMPORT_SPEC_RE)) {
      const spec = match[1] ?? match[2] ?? '';
      assert.ok(
        spec.startsWith('node:') || spec.startsWith('./') || spec.startsWith('../'),
        `${file}: bare import ${spec} would be a new dependency`,
      );
      if (!spec.startsWith('node:')) {
        assert.ok(spec.endsWith('.ts'), `${file}: relative import ${spec} must name its .ts file`);
      }
    }
  }
});

test('Every fixture file on disk is pack.json data — no YAML manifests anywhere (task 3.2)', () => {
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else found.push(name);
    }
  };
  walk(fixturesDir);
  assert.ok(found.length > 0, 'fixture tree must not be empty');
  for (const name of found) {
    assert.equal(name, 'pack.json', `unexpected fixture file "${name}": fixtures are pack.json data only`);
  }
});
