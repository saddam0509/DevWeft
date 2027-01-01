import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  mkdtempSync, mkdirSync, rmSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  check1, check2, check3, check4, check5, check6, check7, check8,
  type Args,
} from './worker-gate.ts';

function gitArgs(root: string, ...argv: string[]): { status: number; stdout: string } {
  const res = spawnSync('git', argv, { cwd: root, encoding: 'utf8' });
  return { status: res.status ?? 1, stdout: res.stdout ?? '' };
}

function initFixture(root: string): void {
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, 'WORKER-TASK.md'), [
    '# Task',
    '',
    '## Files allowed',
    'scripts/ops/worker-gate.ts',
    'scripts/ops/worker-gate.test.ts',
    'scripts/ops/worker-gate-allow.txt',
    'openspec/changes/worker-gate/tasks.md',
    '',
  ].join('\n'));
  mkdirSync(join(root, 'scripts', 'ops'), { recursive: true });
  writeFileSync(join(root, 'scripts', 'ops', 'worker-gate-allow.txt'), '# allow\nnode\nnpm\n');
  gitArgs(root, 'init');
  gitArgs(root, 'config', 'user.email', 'test@test.invalid');
  gitArgs(root, 'config', 'user.name', 'test');
  gitArgs(root, 'add', 'WORKER-TASK.md', 'scripts/ops/worker-gate-allow.txt');
  gitArgs(root, 'commit', '-m', 'initial');
}

function baseArgs(): Args {
  return { worktree: undefined, base: 'dev', ci: false };
}

function freshFixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-wg-'));
  initFixture(dir);
  gitArgs(dir, 'checkout', '-b', 'dev');
  gitArgs(dir, 'checkout', '-b', 'feature');
  return dir;
}

test('allowed-files fails on disallowed file and passes on allowed', () => {
  const root = freshFixture();
  try {
    // good case: only allowed files changed
    const good = check3(baseArgs(), root);
    assert.ok(good.some((x) => x.name === 'allowed-files' && x.ok), JSON.stringify(good));

    // bad case: add a disallowed file
    writeFileSync(join(root, 'scripts', 'ops', 'disallowed.ts'), 'export const x = 1;\n');
    const bad = check3(baseArgs(), root);
    assert.ok(bad.some((x) => x.name === 'allowed-files' && !x.ok && x.lines[0].startsWith('FAIL allowed-files:')), JSON.stringify(bad));

    // WORKER-REPORT.md and WORKER-CORRECTIONS.md are always allowed alongside the disallowed file
    writeFileSync(join(root, 'WORKER-REPORT.md'), '# report\nSkills applied: none\n');
    writeFileSync(join(root, 'WORKER-CORRECTIONS.md'), '# corrections\nnone\n');
    const bad2 = check3(baseArgs(), root);
    assert.ok(bad2.some((x) => x.name === 'allowed-files' && !x.ok && x.lines[0].includes('disallowed.ts')), JSON.stringify(bad2));
    assert.ok(!bad2.some((x) => x.name === 'allowed-files' && !x.ok && (x.lines[0].includes('WORKER-REPORT.md') || x.lines[0].includes('WORKER-CORRECTIONS.md'))), JSON.stringify(bad2));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('allowed-files skipped with --ci and when WORKER-TASK.md absent', () => {
  const root = freshFixture();
  try {
    const ci = baseArgs(); ci.ci = true;
    assert.ok(check3(ci, root).some((x) => x.ok && x.lines[0].includes('(skipped in CI)')));
    rmSync(join(root, 'WORKER-TASK.md'), { recursive: true, force: true });
    const noTask = baseArgs();
    assert.ok(check3(noTask, root).some((x) => x.ok && x.lines[0].includes('(skipped: no WORKER-TASK.md)')), JSON.stringify(check3(noTask, root)));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('docs-strings catches invented bold text', () => {
  const root = freshFixture();
  try {
    mkdirSync(join(root, 'docs', 'user'), { recursive: true });
    writeFileSync(join(root, 'docs', 'user', 'page.md'), '# Page\nClick **FrobnicateWidget** to proceed.\n');
    mkdirSync(join(root, 'packages', 'p', 'src'), { recursive: true });
    writeFileSync(join(root, 'packages', 'p', 'src', 'api.ts'), "export const createApiServer = () => {};\n");
    gitArgs(root, 'add', 'docs/user/page.md');
    gitArgs(root, 'commit', '-m', 'add page');
    const r = check4(baseArgs(), root);
    assert.ok(r.some((x) => x.name === 'docs-strings' && !x.ok && x.lines[0].includes('FrobnicateWidget')), JSON.stringify(r));

    // good case: bold text that exists in source
    writeFileSync(join(root, 'docs', 'user', 'page.md'), '# Page\nClick **createApiServer** to proceed.\n');
    const r2 = check4(baseArgs(), root);
    assert.ok(r2.some((x) => x.name === 'docs-strings' && x.ok), JSON.stringify(r2));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('docs-strings checks only added lines of a tracked doc', () => {
  const root = freshFixture();
  try {
    mkdirSync(join(root, 'packages', 'p', 'src'), { recursive: true });
    writeFileSync(join(root, 'packages', 'p', 'src', 'api.ts'), "export const createApiServer = () => {};\n");
    writeFileSync(join(root, 'README.md'), '# R\n**Old marketing line**\n');
    gitArgs(root, 'add', '-A');
    gitArgs(root, 'commit', '-m', 'old readme');
    const args = baseArgs(); args.base = 'HEAD';
    writeFileSync(join(root, 'README.md'), '# R\n**Old marketing line**\nUse **createApiServer**.\n');
    assert.ok(check4(args, root).some((x) => x.name === 'docs-strings' && x.ok), 'old bold text is not re-checked');
    writeFileSync(join(root, 'README.md'), '# R\n**Old marketing line**\nClick **FrobnicateWidget**.\n');
    const r = check4(args, root);
    assert.ok(r.some((x) => x.name === 'docs-strings' && !x.ok && x.lines[0].includes('FrobnicateWidget') && !x.lines[0].includes('Old marketing')), JSON.stringify(r));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('docs-strings ignores bold strings in graphify-out', () => {
  const root = freshFixture();
  try {
    mkdirSync(join(root, 'graphify-out'), { recursive: true });
    writeFileSync(join(root, 'graphify-out', 'x.md'), '# Graph\nClick **FrobnicateWidget** to proceed.\n');
    mkdirSync(join(root, 'packages', 'p', 'src'), { recursive: true });
    gitArgs(root, 'add', 'graphify-out/x.md');
    gitArgs(root, 'commit', '-m', 'add graph doc');
    const r = check4(baseArgs(), root);
    assert.ok(r.some((x) => x.name === 'docs-strings' && x.ok), JSON.stringify(r));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('routes catches unregistered route', () => {
  const root = freshFixture();
  try {
    mkdirSync(join(root, 'packages', 'devweft', 'src', 'api'), { recursive: true });
    writeFileSync(join(root, 'packages', 'devweft', 'src', 'api', 'api.ts'),
      "const ROUTES = [\n  { method: 'GET', segments: ['v1', 'version'], scope: 'read', kind: 'version' },\n];\n");
    writeFileSync(join(root, 'packages', 'devweft', 'src', 'api', 'handler.ts'),
      "export const head = 'frobnicate';\nconst x = { segments: ['v1', 'frobnicate'] };\n");
    gitArgs(root, 'add', 'packages/devweft/src/api/api.ts', 'packages/devweft/src/api/handler.ts');
    gitArgs(root, 'commit', '-m', 'add handler');
    const r = check5(baseArgs(), root);
    assert.ok(r.some((x) => x.name === 'routes' && !x.ok && x.lines[0].includes('frobnicate')), JSON.stringify(r));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('routes: handler head without table entry FAILs; with entry + test PASSes', () => {
  const root = freshFixture();
  try {
    mkdirSync(join(root, 'packages', 'devweft', 'src', 'api'), { recursive: true });
    // BASE on dev: route table already has 'users' (pre-existing)
    writeFileSync(join(root, 'packages', 'devweft', 'src', 'api', 'api.ts'),
      "const ROUTES = [\n  { method: 'GET', segments: ['v1', 'router', 'users'], scope: 'read', kind: 'router' },\n];\n");
    // BASE on dev: router.ts handles 'users' head (pre-existing)
    writeFileSync(join(root, 'packages', 'devweft', 'src', 'api', 'router.ts'),
      "export function createRouterApi(deps: any) {\n  return {\n    handle({ head, id, method }: any) {\n      if (head === 'users' && id === undefined && method === 'GET') return users();\n      return notFound('Unknown router path');\n    },\n  };\n  function users() { return { status: 200, body: { users: [] } };\n  }\n  function notFound(msg: string) { return { status: 404, body: { error: msg } };\n  }\n}\n");
    gitArgs(root, 'checkout', 'dev');
    gitArgs(root, 'add', 'packages/devweft/src/api/api.ts', 'packages/devweft/src/api/router.ts');
    gitArgs(root, 'commit', '-m', 'add existing users route+handler on dev');

    // Bring feature up to dev, then add the models head on feature (without table entry)
    gitArgs(root, 'checkout', 'feature');
    gitArgs(root, 'reset', '--hard', 'dev');
    writeFileSync(join(root, 'packages', 'devweft', 'src', 'api', 'router.ts'),
      "export function createRouterApi(deps: any) {\n  return {\n    handle({ head, id, method }: any) {\n      if (head === 'users' && id === undefined && method === 'GET') return users();\n      if (head === 'models' && id === undefined && method === 'GET') return models();\n      return notFound('Unknown router path');\n    },\n  };\n  function users() { return { status: 200, body: { users: [] } };\n  }\n  function models() { return { status: 200, body: { models: [] } };\n  }\n  function notFound(msg: string) { return { status: 404, body: { error: msg } };\n  }\n}\n");
    gitArgs(root, 'add', 'packages/devweft/src/api/router.ts');
    gitArgs(root, 'commit', '-m', 'add models handler without table entry');

    // BAD: missing table entry → FAIL routes naming models
    const bad = check5(baseArgs(), root);
    assert.ok(bad.some((x) => x.name === 'routes' && !x.ok && x.lines[0].includes('models')), JSON.stringify(bad));

    // GOOD: add table entry + test referencing /v1/router/models via createApiServer
    writeFileSync(join(root, 'packages', 'devweft', 'src', 'api', 'api.ts'),
      "const ROUTES = [\n  { method: 'GET', segments: ['v1', 'router', 'users'], scope: 'read', kind: 'router' },\n  { method: 'GET', segments: ['v1', 'router', 'models'], scope: 'read', kind: 'router' },\n];\n");
    writeFileSync(join(root, 'packages', 'devweft', 'src', 'api', 'router.test.ts'),
      "import { test } from 'node:test';\nimport assert from 'node:assert';\nimport { createApiServer } from './index.ts';\ntest('GET /v1/router/models via createApiServer', async () => {\n  const api = createApiServer({});\n  const res = await api.handle({ method: 'GET', segments: ['router', 'models'], body: null });\n  assert.equal(res.status, 200);\n});\n");
    gitArgs(root, 'add', 'packages/devweft/src/api/api.ts', 'packages/devweft/src/api/router.test.ts');
    gitArgs(root, 'commit', '-m', 'add table entry and test');

    const good = check5(baseArgs(), root);
    assert.ok(good.some((x) => x.name === 'routes' && x.ok), JSON.stringify(good));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('test mapping: packages/p/src/a/b.ts maps to packages/p/src/a/b.test.ts', () => {
  const root = freshFixture();
  try {
    mkdirSync(join(root, 'packages', 'p', 'src', 'a'), { recursive: true });
    writeFileSync(join(root, 'packages', 'p', 'src', 'a', 'b.ts'), 'export const x = 1;\n');
    writeFileSync(join(root, 'packages', 'p', 'src', 'a', 'b.test.ts'),
      "import { test } from 'node:test';\nimport assert from 'node:assert';\ntest('b', () => { assert.equal(1, 1); });\n");
    gitArgs(root, 'add', 'packages/p/src/a/b.ts', 'packages/p/src/a/b.test.ts');
    gitArgs(root, 'commit', '-m', 'add nested src+test');
    const r = check2(baseArgs(), root);
    assert.ok(r.some((x) => x.name === 'tests' && x.ok && x.lines[0].includes('test file(s)')), JSON.stringify(r));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('--worktree honoured: run from a different cwd', () => {
  const fixtureDir = freshFixture();
  const cwdDir = mkdtempSync(join(tmpdir(), 'devweft-wg-cwd-'));
  try {
    // running from a different cwd with --worktree must still scan the fixture
    writeFileSync(join(fixtureDir, 'scripts', 'ops', 'disallowed.ts'), 'export const x = 1;\n');
    const args = baseArgs(); args.worktree = fixtureDir;
    const r = check3(args, cwdDir);
    assert.ok(r.some((x) => x.name === 'allowed-files' && !x.ok && x.lines[0].includes('disallowed.ts')), JSON.stringify(r));
  } finally {
    rmSync(fixtureDir, { recursive: true, force: true });
    rmSync(cwdDir, { recursive: true, force: true });
  }
});

test('secrets flags a secret by file and line only', () => {
  const root = freshFixture();
  try {
    writeFileSync(join(root, 'clean.ts'), 'export const x = 1;\n');
    gitArgs(root, 'add', 'clean.ts');
    gitArgs(root, 'commit', '-m', 'clean');
    // Assembled at run time so the repository's own secret scan never sees a literal.
    writeFileSync(join(root, 'leaky.ts'), ['export const tok', 'en = "sk', '-ant-', 'a'.repeat(20), '";\n'].join(''));
    const r = check6(baseArgs(), root);
    assert.ok(r.some((x) => x.name === 'secrets' && !x.ok && x.lines[0].includes('leaky.ts')), JSON.stringify(r));
    for (const x of r) {
      for (const line of x.lines) {
        assert.ok(!line.includes('sk-ant-'), `leaked value in ${line}`);
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('report requires WORKER-REPORT.md with Skills applied', () => {
  const root = freshFixture();
  try {
    const r = check7(baseArgs(), root);
    assert.ok(r.some((x) => x.name === 'report' && !x.ok && x.lines[0].includes('missing')), JSON.stringify(r));
    writeFileSync(join(root, 'WORKER-REPORT.md'), '# report\nSkills applied: none\n');
    const r2 = check7(baseArgs(), root);
    assert.ok(r2.some((x) => x.name === 'report' && x.ok), JSON.stringify(r2));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('check1 injectable runner: pass on ok, fail on nonzero', () => {
  const root = freshFixture();
  try {
    const ok = (() => ({ code: 0, output: 'PASS\n' })) as (cmd: string[]) => { code: number; output: string };
    const r = check1(baseArgs(), root, ok);
    assert.ok(r.every((x) => x.ok), JSON.stringify(r));
    const bad = (() => ({ code: 1, output: 'boom\n' })) as (cmd: string[]) => { code: number; output: string };
    const r2 = check1(baseArgs(), root, bad);
    assert.ok(r2.every((x) => !x.ok), JSON.stringify(r2));
    assert.ok(r2.every((x) => x.lines[0].startsWith('FAIL')), JSON.stringify(r2));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('browser --no-browser skips on any platform', async () => {
  const root = freshFixture();
  try {
    const args = baseArgs(); args.noBrowser = true;
    const r = await check8(args, root);
    assert.ok(r.some((x) => x.name === 'browser' && x.ok && x.lines[0].includes('(skipped: --no-browser)')));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('browser SKIPs when chromium is unavailable (non-CI)', async () => {
  const root = freshFixture();
  try {
    const args = baseArgs(); args.ci = false;
    const r = await check8(args, root, () => null);
    assert.ok(r.some((x) => x.name === 'browser' && x.ok && x.lines[0].includes('chromium not installed (CI runs it)')));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('browser FAILs when chromium is unavailable with --ci', async () => {
  const root = freshFixture();
  try {
    const args = baseArgs(); args.ci = true;
    const r = await check8(args, root, () => null);
    assert.ok(r.some((x) => x.name === 'browser'), JSON.stringify(r));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
