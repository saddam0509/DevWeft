import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VERSION } from './index.ts';
import { runCli } from './cli/index.ts';

// M8-04 item 2 (DW-003): one version string everywhere — the package root
// `VERSION` is the single source for the CLI output, the API default
// (`GET /v1/version` devweftVersion), both MCP `serverInfo` literals and
// `package.json`. No network; the CLI version command needs no controller.

const PKG = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };

function captureIo() {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    io: {
      stdout: (s: string) => { out.push(s); },
      stderr: (s: string) => { err.push(s); },
      cwd: '/tmp',
      env: {},
      prompt: async () => '',
    },
  };
}

test('package version and VERSION agree (scenario: One version string everywhere)', () => {
  assert.equal(VERSION, '0.1.0');
  assert.equal(PKG.version, VERSION, 'package.json version matches the single source');
});

test('CLI version command prints VERSION (scenario: One version string everywhere)', async () => {
  const human = captureIo();
  assert.equal((await runCli(['version'], human.io)).code, 0);
  assert.equal(human.out.join(''), `devweft ${VERSION}\n`);

  const json = captureIo();
  assert.equal((await runCli(['version', '--json'], json.io)).code, 0);
  const body = JSON.parse(json.out.join('').trim()) as { devweft: string; api: string };
  assert.equal(body.devweft, VERSION);
  assert.match(body.api, /^1\./);
});

// A01: when no devweft.commit.json exists next to the bundle (source
// checkout, unstamped build), COMMIT is empty and version prints without a
// commit. --json omits the commit field.
test('version prints without commit when unstamped (scenario: A01 unstamped build)', async () => {
  const human = captureIo();
  assert.equal((await runCli(['version'], human.io)).code, 0);
  assert.equal(human.out.join(''), `devweft ${VERSION}\n`);
  const json = captureIo();
  assert.equal((await runCli(['version', '--json'], json.io)).code, 0);
  const body = JSON.parse(json.out.join('').trim()) as { devweft: string; api: string; commit?: string };
  assert.equal(body.devweft, VERSION);
  assert.equal(body.commit, undefined, 'commit field omitted when unstamped');
});

// ubuntu-packaged-install-cli-version-help: the bare `--version` flag
// (the documented packaged smoke form, `devweft --version`) must print
// the version string, never help text. `--json` keeps its one-object
// form in either position relative to the flag.
test('bare --version prints VERSION, never help (scenario: Bare `--version` flag prints the version)', async () => {
  const human = captureIo();
  assert.equal((await runCli(['--version'], human.io)).code, 0);
  assert.equal(human.out.join(''), `devweft ${VERSION}\n`);
  assert.equal(human.err.join(''), '');

  const jsonAfter = captureIo();
  assert.equal((await runCli(['--version', '--json'], jsonAfter.io)).code, 0);
  const body = JSON.parse(jsonAfter.out.join('').trim()) as { devweft: string; api: string };
  assert.equal(body.devweft, VERSION);
  assert.match(body.api, /^1\./);

  const jsonBefore = captureIo();
  assert.equal((await runCli(['--json', '--version'], jsonBefore.io)).code, 0);
  assert.equal(jsonBefore.out.join(''), jsonAfter.out.join(''));
});

test('MCP serverInfo literals read VERSION, never a hardcoded copy (scenario: One version string everywhere)', () => {
  const src = readFileSync(new URL('./mcp/index.ts', import.meta.url), 'utf8');
  const infos = [...src.matchAll(/serverInfo: \{ name: 'devweft', version: ([^}]+) \}/g)].map((m) => m[1]?.trim());
  assert.ok(infos.length >= 2, 'both initialize responses found');
  for (const expr of infos) assert.equal(expr, 'VERSION', `serverInfo uses VERSION (found: ${expr})`);
  assert.equal(src.includes(`version: '${VERSION}'`), false, 'no hardcoded version literal remains');
});
