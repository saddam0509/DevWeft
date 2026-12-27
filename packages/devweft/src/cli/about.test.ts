import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');
const PKG = join(REPO_ROOT, 'packages/devweft');

interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

function runMain(args: string[], cwd: string): Promise<RunResult> {
  return new Promise((resolvePromise) => {
    const child: ChildProcess = spawn(process.execPath, [MAIN, ...args], {
      cwd,
      env: { ...process.env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (c: Buffer) => { stdout += c.toString('utf8'); });
    child.stderr?.on('data', (c: Buffer) => { stderr += c.toString('utf8'); });
    child.on('close', (code) => resolvePromise({ code: code ?? -1, stdout, stderr }));
    child.stdin?.end();
  });
}

/**
 * A scratch copy of the package (src + package.json) so `about` reads the
 * fixture notices file shipped beside the CLI entry, never the repo's.
 */
function scratchPackage(noticesText: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-about-'));
  cpSync(join(PKG, 'src'), join(dir, 'src'), { recursive: true });
  cpSync(join(PKG, 'package.json'), join(dir, 'package.json'));
  writeFileSync(join(dir, 'THIRD-PARTY-NOTICES.md'), noticesText);
  return dir;
}

function runScratch(scratch: string, args: string[]): Promise<RunResult> {
  return new Promise((resolvePromise) => {
    const child: ChildProcess = spawn(process.execPath, [join(scratch, 'src/main.ts'), ...args], {
      cwd: scratch,
      env: { ...process.env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (c: Buffer) => { stdout += c.toString('utf8'); });
    child.stderr?.on('data', (c: Buffer) => { stderr += c.toString('utf8'); });
    child.on('close', (code) => resolvePromise({ code: code ?? -1, stdout, stderr }));
    child.stdin?.end();
  });
}

const TWO_ENTRIES = [
  '# Third-party notices',
  '',
  '| Name | Version | Licence | Source | Bundled |',
  '| --- | --- | --- | --- | --- |',
  '| alpha | 1.2.3 | MIT | https://example.test/alpha-1.2.3.tgz | true |',
  '| beta | 2.0.0 | Apache-2.0 | https://example.test/beta-2.0.0.tgz | true |',
  '',
].join('\n');

test('about --licences lists both fixture entries with name, version and licence', async () => {
  const scratch = scratchPackage(TWO_ENTRIES);
  try {
    const res = await runScratch(scratch, ['about', '--licences']);
    assert.equal(res.code, 0, res.stderr);
    assert.ok(res.stdout.includes('alpha'), res.stdout);
    assert.ok(res.stdout.includes('1.2.3'), res.stdout);
    assert.ok(res.stdout.includes('MIT'), res.stdout);
    assert.ok(res.stdout.includes('beta'), res.stdout);
    assert.ok(res.stdout.includes('2.0.0'), res.stdout);
    assert.ok(res.stdout.includes('Apache-2.0'), res.stdout);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('about --licences --json emits one JSON array line', async () => {
  const scratch = scratchPackage(TWO_ENTRIES);
  try {
    const res = await runScratch(scratch, ['about', '--licences', '--json']);
    assert.equal(res.code, 0, res.stderr);
    const lines = res.stdout.trim().split('\n').filter(Boolean);
    assert.equal(lines.length, 1);
    const parsed = JSON.parse(lines[0] as string) as Array<{ name: string; version: string; license: string }>;
    assert.ok(Array.isArray(parsed));
    assert.deepEqual(parsed.map((e) => e.name), ['alpha', 'beta']);
    assert.equal(parsed[0]?.version, '1.2.3');
    assert.equal(parsed[0]?.license, 'MIT');
    assert.equal(parsed[1]?.license, 'Apache-2.0');
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('an empty notices file gives the none-bundled message and exits 0', async () => {
  const empty = [
    '# Third-party notices',
    '',
    '| Name | Version | Licence | Source | Bundled |',
    '| --- | --- | --- | --- | --- |',
    '',
    'No third-party components are bundled.',
    '',
  ].join('\n');
  const scratch = scratchPackage(empty);
  try {
    const res = await runScratch(scratch, ['about', '--licences']);
    assert.equal(res.code, 0, res.stderr);
    assert.match(res.stdout, /No third-party components are bundled\./);

    const jsonRes = await runScratch(scratch, ['about', '--licences', '--json']);
    assert.equal(jsonRes.code, 0, jsonRes.stderr);
    assert.deepEqual(JSON.parse(jsonRes.stdout.trim()), []);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('about without --licences is a usage error; about --help documents exit codes', async () => {
  const scratch = scratchPackage(TWO_ENTRIES);
  try {
    const bare = await runScratch(scratch, ['about']);
    assert.equal(bare.code, 2, bare.stderr);
    assert.match(bare.stderr, /Usage: devweft about/);

    const help = await runScratch(scratch, ['about', '--help']);
    assert.equal(help.code, 0, help.stderr);
    assert.ok(help.stdout.includes('--licences'));
    assert.ok(help.stdout.includes('4 controller unreachable'));
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('unknown about flags are usage errors', async () => {
  const scratch = scratchPackage(TWO_ENTRIES);
  try {
    const res = await runScratch(scratch, ['about', '--licences', '--bogus']);
    assert.equal(res.code, 2, `${res.stdout} ${res.stderr}`);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('about --licences against the real package notices file exits 0', async () => {
  // The repo root notices file is the canonical copy; the package copy is
  // produced at pack time. In a source checkout the CLI falls back to the
  // repository root file when the package copy is absent.
  const res = await runMain(['about', '--licences'], REPO_ROOT);
  assert.equal(res.code, 0, res.stderr);
  // every component row of the real notices file is listed (or the file states none are bundled)
  const names = [...readFileSync(join(REPO_ROOT, 'THIRD-PARTY-NOTICES.md'), 'utf8').matchAll(/^\| (?!Name |--- )([^ |]+) \|/gm)]
    .map((m) => m[1] as string);
  if (names.length === 0) assert.match(res.stdout, /No third-party components are bundled\./);
  for (const name of names) assert.ok(res.stdout.includes(name), `${name} listed`);
  void existsSync;
  void mkdirSync;
});

test('about --licences lists a NOTICE-carrying entry and ignores the NOTICE section body', async () => {
  // M6-03: NOTICE sections (## <name> followed by verbatim text) are carried
  // below the table; the licence view lists the table entry once and does
  // not leak the NOTICE body into the name/version/licence line.
  const withNotice = [
    '# Third-party notices',
    '',
    'Every bundled component appears exactly once with its name, version, licence, source and bundled flag.',
    '',
    '| Name | Version | Licence | Source | Bundled |',
    '| --- | --- | --- | --- | --- |',
    '| alpha | 1.2.3 | Apache-2.0 | https://example.test/alpha-1.2.3.tgz | true |',
    '',
    '## alpha',
    '',
    'Alpha NOTICE text that must not appear as a licence line',
    '',
  ].join('\n');
  const scratch = scratchPackage(withNotice);
  try {
    const res = await runScratch(scratch, ['about', '--licences']);
    assert.equal(res.code, 0, res.stderr);
    const lines = res.stdout.trim().split('\n').filter(Boolean);
    assert.equal(lines.length, 1, res.stdout);
    assert.ok(lines[0]!.includes('alpha'), res.stdout);
    assert.ok(lines[0]!.includes('Apache-2.0'), res.stdout);
    assert.ok(!res.stdout.includes('must not appear'), res.stdout);

    const jsonRes = await runScratch(scratch, ['about', '--licences', '--json']);
    assert.equal(jsonRes.code, 0, jsonRes.stderr);
    const parsed = JSON.parse(jsonRes.stdout.trim()) as Array<{ name: string; notice?: string }>;
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0]?.name, 'alpha');
    assert.equal(parsed[0]?.notice, undefined);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

// --- app-e2e-sea-licences-notices-embed: the packaged executable carries
// the notices file embedded (SEA asset). The embedded provider is injected
// here (the node:sea probe needs a packaged binary to exercise directly);
// the SEA build test covers the asset's presence in the built executable.
test('about --licences lists entries from the embedded notices provider', async () => {
  const { runAbout } = await import('./about.ts');
  const out: string[] = [];
  const err: string[] = [];
  const code = await runAbout(
    { licences: true, json: false, noticesText: TWO_ENTRIES },
    { stdout: (t) => { out.push(t); }, stderr: (t) => { err.push(t); }, prompt: () => Promise.resolve(''), cwd: process.cwd(), env: process.env },
  );
  assert.equal(code, 0, err.join(''));
  assert.ok(out.join('').includes('alpha'), out.join(''));
  assert.ok(out.join('').includes('Apache-2.0'), out.join(''));
});

test('the embedded notices provider is preferred over the filesystem; readNoticesText is null when no embedded text and no file', async () => {
  const { readNoticesText, noticesPathFor: noticesPathForFn } = await import('./about.ts');
  const dir = mkdtempSync(join(tmpdir(), 'devweft-about-embedded-'));
  try {
    // No file on disk, embedded text present ⇒ embedded wins.
    assert.equal(noticesPathForFn(dir), undefined);
    assert.equal(readNoticesText({ noticesDir: dir, noticesText: TWO_ENTRIES }), TWO_ENTRIES);
    // No file, no embedded text ⇒ null (the honest missing-data case).
    assert.equal(readNoticesText({ noticesDir: dir }), null);
    // A filesystem file still reads when no embedded text is injected.
    writeFileSync(join(dir, 'THIRD-PARTY-NOTICES.md'), TWO_ENTRIES);
    assert.equal(readNoticesText({ noticesDir: dir }), TWO_ENTRIES);
    // Injected embedded text wins even when a filesystem file exists.
    assert.equal(readNoticesText({ noticesDir: dir, noticesText: '# embedded\n' }), '# embedded\n');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the packaged SEA asset adapter yields no embedded text outside a single executable', async () => {
  const isSea = (await import('node:sea')).isSea;
  // Source-mode run: isSea() is false, so the guard keeps the filesystem path.
  const { embeddedNoticesText } = await import('./notices-sea.ts');
  assert.equal(embeddedNoticesText({ isSea: () => false }), undefined);
  assert.equal(embeddedNoticesText({ isSea: () => true, getAsset: () => new TextEncoder().encode(TWO_ENTRIES).buffer }), TWO_ENTRIES);
  assert.equal(embeddedNoticesText({ isSea: () => true, getAsset: () => { throw new Error('no asset'); } }), undefined);
  assert.equal(typeof isSea, 'function');
});
