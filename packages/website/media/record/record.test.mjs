// website-v2-story 4.1 prep tests: plan shape, dry-run safety, scrub leaks.
// Run: node --test packages/website/media/record/record.test.mjs
// These tests never launch a browser and never write outside temp dirs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { CHAPTERS, formatPlan, validatePlan } from './plan.mjs';
import { checkHome, parseArgs as parseSeedArgs, seedCommand } from './seed-demo.mjs';
import { checkLoopback, parseArgs as parseRecordArgs } from './record.mjs';
import { findLeaks } from './scrub-check.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const node = process.execPath;

test('plan covers the five tour chapters in order with verified steps', () => {
  assert.deepEqual(CHAPTERS.map((c) => c.id), ['overview', 'tasks', 'review', 'agents', 'providers']);
  assert.deepEqual(validatePlan(), []);
  for (const chapter of CHAPTERS) {
    const total = chapter.steps.reduce((s, step) => s + step.pauseMs, 0);
    assert.ok(total >= 10_000 && total <= 20_000, `${chapter.id} total ${total}ms in 10-20s`);
    for (const step of chapter.steps) {
      assert.ok(step.expectText.length > 0, `${step.id} verifies visible text`);
    }
  }
  assert.match(formatPlan(), /\[overview\] Overview/);
  assert.match(formatPlan(), /\[providers\] Providers/);
});

test('validatePlan rejects empty, duplicate and unverified plans', () => {
  assert.ok(validatePlan([]).length > 0);
  const dup = [CHAPTERS[0], CHAPTERS[0]];
  assert.ok(validatePlan(dup).some((e) => e.includes('duplicate')));
  const unverified = [{ id: 'x', title: 'X', steps: [{ id: 's', actions: [], pauseMs: 12000, expectText: [] }] }];
  assert.ok(validatePlan(unverified).some((e) => e.includes('expectText')));
  const cssClick = [{ id: 'x', title: 'X', steps: [{ id: 's', actions: [{ click: { selector: '.nav' } }], pauseMs: 12000, expectText: ['X'] }] }];
  assert.ok(validatePlan(cssClick).some((e) => e.includes('role+name')));
});

test('seed wrapper is deterministic and refuses in-repo homes', () => {
  const cmd = seedCommand('/tmp/example-home');
  assert.deepEqual(cmd.args.slice(1), ['--home', '/tmp/example-home', '--seed', '1', '--epoch', '2026-12-15T08:00:00Z']);
  assert.match(cmd.args[0], /scripts\/demo\/seed\.ts$/);
  assert.equal(parseSeedArgs(['--home', '/tmp/x']).home, '/tmp/x');
  assert.ok(parseSeedArgs(['--bogus']).error);
  assert.equal(checkHome('relative/path') !== null, true);
  assert.equal(checkHome(join(here, 'home')) !== null, true, 'in-repo home refused');
  assert.equal(checkHome('/tmp/opencode/example-home'), null);
});

test('loopback guard refuses non-loopback and non-http bases', () => {
  assert.equal(checkLoopback('http://127.0.0.1:1234/ui?t=x'), null);
  assert.equal(checkLoopback('http://localhost:1234/ui'), null);
  assert.ok(checkLoopback('http://example.com/ui'));
  assert.ok(checkLoopback('https://127.0.0.1/ui'));
  assert.ok(checkLoopback('not a url'));
  assert.equal(parseRecordArgs(['--dry-run']).dryRun, true);
  assert.ok(parseRecordArgs(['--bogus']).error);
});

test('scrub scan flags home paths, tokens and external URLs only', () => {
  assert.deepEqual(findLeaks('Overview demo-alpha tasks awaiting-review'), []);
  const leaks = findLeaks('see /home/alice/project and https://example.com/x?token=abcdefgh1234 Bearer abcdefghij');
  const ids = leaks.map((l) => l.id);
  assert.ok(ids.includes('home-path'));
  assert.ok(ids.includes('bootstrap-token'));
  assert.ok(ids.includes('bearer-token'));
  assert.ok(ids.includes('non-loopback-url'));
});

test('scripts --dry-run write nothing', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'devweft-rj08-'));
  try {
    const home = join(scratch, 'home');
    const out = join(scratch, 'out');
    const seedRun = spawnSync(node, [join(here, 'seed-demo.mjs'), '--dry-run', '--home', home], { encoding: 'utf8' });
    assert.equal(seedRun.status, 0, seedRun.stderr);
    assert.match(seedRun.stdout, /dry-run: would run:/);
    assert.equal(existsSync(home), false, 'seed dry-run created no home');

    const recRun = spawnSync(node, [join(here, 'record.mjs'), '--dry-run', '--home', home, '--out', out], { encoding: 'utf8' });
    assert.equal(recRun.status, 0, recRun.stderr);
    assert.match(recRun.stdout, /Recording plan: 5 chapters/);
    assert.match(recRun.stdout, /nothing recorded, nothing written/);
    assert.equal(existsSync(out), false, 'record dry-run created no out dir');

    const badRun = spawnSync(node, [join(here, 'record.mjs'), '--dry-run', '--home', join(here, 'home')], { encoding: 'utf8' });
    assert.equal(badRun.status, 2, 'in-repo home refused with usage exit');
    assert.deepEqual(readdirSync(scratch), [], 'no artefacts left in scratch');
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});
