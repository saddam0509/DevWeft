import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { builtinModules } from 'node:module';
import { fileURLToPath } from 'node:url';

// R-Q01f pack-manifest slice (task 3.2; ADR-028): confirm the new packs
// module adds no dependency, makes no network call and contains no YAML
// anywhere — a source-scan gate over every non-test `.ts` file in the
// module. The scan strips comments and string contents before matching
// code-shaped patterns, so prose mentioning a forbidden term cannot hide
// (or fake) a hit; import specifiers are read from the raw source instead,
// because a dependency would live inside a string literal.

const MODULE_DIR = dirname(fileURLToPath(import.meta.url));

function tsFiles(dir: string): string[] {
  return readdirSync(dir)
    .flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? tsFiles(path) : path.endsWith('.ts') ? [path] : [];
    })
    .sort();
}

function codeOnly(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
    .replace(/'(?:\\.|[^'\\\n])*'/g, "''")
    .replace(/"(?:\\.|[^"\\\n])*"/g, '""')
    .replace(/`(?:\\.|[^`\\])*`/g, '``');
}

const IMPORT_RE = /(?:import|export)\s[^'";]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g;

function specifiersOf(source: string): string[] {
  return [...source.matchAll(IMPORT_RE)].map((m) => (m[1] ?? m[2] ?? m[3]) as string);
}

const moduleSources = tsFiles(MODULE_DIR)
  .filter((file) => !file.endsWith('.test.ts'))
  .map((file) => ({ file, source: readFileSync(file, 'utf8') }));

test('packs module has production sources to scan (task 3.2)', () => {
  const names = moduleSources.map((s) => s.file.split('/').pop());
  assert.deepEqual(names, ['admission.ts', 'index.ts', 'lifecycle.ts', 'manifest.ts', 'profiles.ts', 'resolve.ts', 'semver.ts', 'trust.ts']);
});

test('no new dependency: every import is a Node builtin or a packs-relative path (task 3.2; ADR-028)', () => {
  const allowedBuiltins = new Set([...builtinModules, ...builtinModules.map((m) => `node:${m}`)]);
  for (const { file, source } of moduleSources) {
    for (const spec of specifiersOf(source)) {
      assert.ok(
        spec.startsWith('.') || allowedBuiltins.has(spec),
        `${file.split('/').pop()}: unapproved import ${spec} — the packs module adds no dependency (ADR-028)`,
      );
      assert.ok(!spec.startsWith('yaml') && !spec.startsWith('js-yaml'), `${file}: YAML parser import ${spec}`);
    }
  }
  // The module's own surface, pinned: fs/path/buffer reads for the folder
  // loader and the host VERSION re-export — nothing else is imported.
  const specs = new Set(moduleSources.flatMap(({ source }) => specifiersOf(source)));
  assert.deepEqual([...specs].sort(), [
    '../index.ts',
    '../platform/index.ts',
    '../store/index.ts',
    '../vault/index.ts',
    './admission.ts',
    './lifecycle.ts',
    './manifest.ts',
    './profiles.ts',
    './resolve.ts',
    './semver.ts',
    './trust.ts',
    'node:buffer',
    'node:crypto',
    'node:fs',
    'node:path',
  ]);
});

test('no network call and no process spawn anywhere in the packs module (task 3.2)', () => {
  const forbidden: Array<[RegExp, string]> = [
    [/\bfetch\s*\(/, 'fetch() call'],
    [/\bXMLHttpRequest\b/, 'XMLHttpRequest'],
    [/\bWebSocket\b/, 'WebSocket'],
    [/\bnode:https?\b/, 'node:http(s) import'],
    [/\bnode:net\b/, 'node:net import'],
    [/\bnode:dgram\b/, 'node:dgram import'],
    [/\bnode:dns\b/, 'node:dns import'],
    [/\bnode:tls\b/, 'node:tls import'],
    [/\bnode:child_process\b/, 'child_process import'],
    [/(?<![\w$.])spawn\s*\(/, 'spawn() call'],
    [/(?<![\w$.])exec\s*\(/, 'exec() call'],
    [/(?<![\w$.])execFile\s*\(/, 'execFile() call'],
    [/\bhttp\.request\s*\(/, 'http.request() call'],
    [/\bhttps\.request\s*\(/, 'https.request() call'],
    [/\bhttps?\s*:\s*\/\//, 'http(s) URL literal in code'],
  ];
  for (const { file, source } of moduleSources) {
    const code = codeOnly(source);
    for (const [pattern, label] of forbidden) {
      assert.ok(!pattern.test(code), `${file.split('/').pop()}: ${label} found — the packs module is offline data checks only`);
    }
  }
});

test('no YAML anywhere in the packs module: no .yaml/.yml files and no YAML parser use (task 3.2)', () => {
  const allFiles = tsFiles(MODULE_DIR).map((f) => f.split('/').pop() as string);
  assert.ok(!allFiles.some((n) => n.endsWith('.yaml') || n.endsWith('.yml')), 'a YAML file exists in the packs module');
  // Fixtures are JSON (`pack.json`); assert that from the fixture folders too.
  const fixtureFiles = readdirSync(join(MODULE_DIR, 'fixtures')).flatMap((dir) =>
    readdirSync(join(MODULE_DIR, 'fixtures', dir)),
  );
  assert.ok(fixtureFiles.length > 0 && fixtureFiles.every((n) => n === 'pack.json'), 'every fixture is a pack.json');

  for (const { file, source } of moduleSources) {
    const code = codeOnly(source);
    assert.ok(!/\byaml\b/i.test(code), `${file.split('/').pop()}: YAML reference in code`);
    assert.ok(!/\bjs-yaml\b/.test(code), `${file.split('/').pop()}: js-yaml reference`);
    for (const spec of specifiersOf(source)) {
      assert.ok(!/yaml/i.test(spec), `${file.split('/').pop()}: YAML import ${spec}`);
    }
  }
});
