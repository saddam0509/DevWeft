// Website tour recorder (website-v2-story task 4.1 prep; recording is 4.2).
//
// Drives the real Web UI (packages/web) served from a seeded demo home with
// Playwright video recording: one WebM per chapter, at 1440x900 dark, with
// each scripted step verified against visible page text before it counts.
//
//   node record.mjs --dry-run                     print the plan, touch nothing
//   node record.mjs [--home <dir>] [--out <dir>]  record chapters (task 4.2 use)
//
// Hard safety properties:
// - Loopback only: the base URL is built from the serve bootstrap file of the
//   given home and must be 127.0.0.1/localhost; anything else is refused.
// - Secrets never recorded: the bootstrap token lives only in this process;
//   logs and transcripts strip query strings and the home path.
// - Deterministic seed: delegate to seed-demo.mjs (seed 1, fixed epoch).
//   This task does NOT run a full recording; --dry-run is the prep proof.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHAPTERS, DEFERRED, VIEWPORT, formatPlan, validatePlan } from './plan.mjs';
import { checkHome, defaultHome, seedCommand } from './seed-demo.mjs';
import { findLeaks } from './scrub-check.mjs';

const recordDir = resolve(dirname(fileURLToPath(import.meta.url)));
const repoRoot = resolve(recordDir, '..', '..', '..', '..');
const defaultOut = () => join(recordDir, 'out');

export function usage() {
  return [
    'Usage: node record.mjs --dry-run | [--home <dir>] [--out <dir>] [--serve]',
    'Records one WebM per chapter from a seeded demo home (1440x900, dark).',
    '--dry-run prints the exact plan and commands, writes nothing.',
    '--serve starts `devweft serve` against the home and stops it afterwards (default: reuse <home>/data/ui-url.txt).',
  ].join('\n');
}

export function parseArgs(argv) {
  const opts = { home: defaultHome(), out: defaultOut(), dryRun: false, serve: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--home') {
      const v = argv[++i];
      if (v === undefined) return { error: '--home needs a value' };
      opts.home = v;
    } else if (arg === '--out') {
      const v = argv[++i];
      if (v === undefined) return { error: '--out needs a value' };
      opts.out = v;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--serve') {
      opts.serve = true;
    } else if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else {
      return { error: `unknown argument "${arg}"` };
    }
  }
  return opts;
}

/** Loopback guard: only 127.0.0.1 / localhost base URLs may be recorded. */
export function checkLoopback(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return `not a valid URL: ${String(url).slice(0, 60)}`;
  }
  if (parsed.protocol !== 'http:') return `refusing non-http base URL: ${parsed.protocol}`;
  if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') {
    return `refusing non-loopback host "${parsed.hostname}" (recordings must stay on loopback)`;
  }
  return null;
}

/** Strip query strings and the home path from anything headed for a log. */
export function redact(text, home) {
  return String(text)
    .replace(/\?[^ \t\r\n"']*/g, '?REDACTED')
    .replaceAll(home, '<home>');
}

function serveCommandArgs() {
  return [join(repoRoot, 'packages', 'devweft', 'src', 'main.ts'), 'serve', '--port', '0'];
}

function bootstrapUrl(home) {
  const file = join(home, 'data', 'ui-url.txt');
  if (!existsSync(file)) return null;
  return readFileSync(file, 'utf8').trim() || null;
}

/**
 * Mint a FRESH one-time bootstrap URL for this chapter. The startup link in
 * ui-url.txt is single-use (api.ts mintUiBootstrapToken replaces it): reusing
 * it for a second chapter would fail admission. Mirrors `devweft ui`:
 * POST /v1/ui/bootstrap with the home's API token, loopback only.
 */
async function mintBootstrapUrl(baseUrl, home) {
  const tokenFile = join(home, 'config', 'api-token');
  if (!existsSync(tokenFile)) {
    throw new Error(`no API token at ${tokenFile}; seed the demo home first (seed-demo.mjs)`);
  }
  const token = readFileSync(tokenFile, 'utf8').trim();
  const url = new URL(baseUrl);
  const endpoint = `${url.protocol}//${url.host}/v1/ui/bootstrap`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: '{}',
  });
  if (!res.ok) throw new Error(`bootstrap mint refused (${res.status}) at ${endpoint}`);
  const body = await res.json();
  if (typeof body?.url !== 'string' || !body.url) throw new Error('bootstrap mint returned no url');
  return body.url;
}

async function startServe(home) {
  const child = spawn(process.execPath, serveCommandArgs(), {
    cwd: repoRoot,
    env: { ...process.env, DEVWEFT_HOME: home },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`serve exited early with code ${child.exitCode}`);
    const url = bootstrapUrl(home);
    if (url) return { child, url };
    await new Promise((r) => setTimeout(r, 500));
  }
  child.kill('SIGTERM');
  throw new Error('serve did not write <home>/data/ui-url.txt within 60s');
}

async function delay(ms) {
  await new Promise((r) => setTimeout(r, ms));
}

/** Execute one chapter against an open page; verifies expectations. */
async function runChapter(page, chapter, log) {
  const stepLog = [];
  for (const step of chapter.steps) {
    for (const action of step.actions) {
      const { role, name } = action.click;
      const locator = page.getByRole(role, { name, exact: true });
      const count = await locator.count();
      if (count !== 1) {
        throw new Error(`step ${step.id}: expected exactly one ${role} "${name}", found ${count}`);
      }
      await locator.click();
      log(`  click ${role} "${name}"`);
    }
    await page.waitForTimeout(step.pauseMs);
    const body = await page.locator('body').innerText();
    for (const expected of step.expectText) {
      if (!body.includes(expected)) {
        throw new Error(`step ${step.id}: expected visible text "${expected}" after actions`);
      }
    }
    stepLog.push({ step: step.id, pauseMs: step.pauseMs, expectText: step.expectText });
  }
  return stepLog;
}

export async function main(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  if (opts.error) {
    process.stderr.write(`record: ${opts.error}\n${usage()}\n`);
    return 2;
  }
  if (opts.help) {
    process.stdout.write(`${usage()}\n`);
    return 0;
  }
  const homeError = checkHome(opts.home);
  if (homeError) {
    process.stderr.write(`record: ${homeError}\n`);
    return 2;
  }
  const planErrors = validatePlan();
  if (planErrors.length > 0) {
    for (const e of planErrors) process.stderr.write(`record: invalid plan: ${e}\n`);
    return 2;
  }

  if (opts.dryRun) {
    const seed = seedCommand(opts.home);
    process.stdout.write(`${formatPlan()}\n\n`);
    process.stdout.write(`dry-run: seed command: ${seed.file} ${seed.args.join(' ')}\n`);
    if (opts.serve) {
      process.stdout.write(
        `dry-run: serve command: DEVWEFT_HOME=${opts.home} ${process.execPath} ${serveCommandArgs().join(' ')}\n`,
      );
    } else {
      process.stdout.write(`dry-run: base URL read from ${join(opts.home, 'data', 'ui-url.txt')} (must be loopback; a fresh one-time link is minted per chapter via POST /v1/ui/bootstrap; tokens never logged)\n`);
    }
    const webDist = join(repoRoot, 'packages', 'web', 'dist', 'index.html');
    process.stdout.write(
      existsSync(webDist)
        ? `dry-run: Web UI build found at ${webDist}\n`
        : `dry-run: WARNING no Web UI build at ${webDist} — run npm run web:build before recording (serve refuses otherwise)\n`,
    );
    process.stdout.write(
      `dry-run: Playwright chromium viewport ${VIEWPORT.width}x${VIEWPORT.height}, colorScheme dark, recordVideo -> ${opts.out}\n`,
    );
    process.stdout.write('dry-run: nothing recorded, nothing written\n');
    return 0;
  }

  // Real run path (task 4.2). Kept runnable now, but this prep task does not
  // execute it end to end; see README.md limitations.
  let playwright;
  try {
    playwright = await import('playwright');
  } catch {
    process.stderr.write(
      'record: the `playwright` package is not resolvable from this checkout. ' +
        'It is an existing dependency of packages/devweft (1.65.2); run from a checkout with node_modules installed (see README.md).\n',
    );
    return 1;
  }
  const { chromium } = playwright;

  let server = null;
  let browser = null;
  const results = [];
  try {
    if (opts.serve) {
      server = await startServe(opts.home);
    }
    const baseUrl = server?.url ?? bootstrapUrl(opts.home);
    if (!baseUrl) {
      process.stderr.write(
        `record: no bootstrap URL at ${join(opts.home, 'data', 'ui-url.txt')}. Seed first (seed-demo.mjs) or pass --serve.\n`,
      );
      return 1;
    }
    const loopbackError = checkLoopback(baseUrl);
    if (loopbackError) {
      process.stderr.write(`record: ${loopbackError}\n`);
      return 1;
    }
    if (!existsSync(join(repoRoot, 'packages', 'web', 'dist', 'index.html'))) {
      process.stderr.write(
        'record: no built Web UI at packages/web/dist/index.html — serve has nothing to record. ' +
          'Build it first: npm run web:build (see README.md step 2).\n',
      );
      return 1;
    }
    mkdirSync(opts.out, { recursive: true });
    browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
    for (const chapter of CHAPTERS) {
      const chapterDir = join(opts.out, chapter.id);
      mkdirSync(chapterDir, { recursive: true });
      const context = await browser.newContext({
        viewport: VIEWPORT,
        colorScheme: 'dark',
        recordVideo: { dir: chapterDir, size: VIEWPORT },
      });
      const page = await context.newPage();
      const log = (line) => process.stdout.write(`[${chapter.id}] ${redact(line, opts.home)}\n`);
      const chapterUrl = await mintBootstrapUrl(baseUrl, opts.home);
      const chapterLoopbackError = checkLoopback(chapterUrl);
      if (chapterLoopbackError) throw new Error(chapterLoopbackError);
      log(`goto ${redact(chapterUrl, opts.home)}`);
      await page.goto(chapterUrl, { waitUntil: 'domcontentloaded', timeout: 60_000 });
      await page.waitForTimeout(3000);
      const steps = await runChapter(page, chapter, log);
      await context.close(); // flushes the chapter video
      const videoFile = `${chapter.id}.webm`;
      const transcript = { chapter: chapter.id, title: chapter.title, steps, videoFile };
      const transcriptPath = join(chapterDir, 'transcript.json');
      writeFileSync(transcriptPath, `${JSON.stringify(transcript, null, 2)}\n`);
      const leaks = findLeaks(JSON.stringify(transcript));
      if (leaks.length > 0) {
        throw new Error(`scrub check failed for chapter ${chapter.id}: ${leaks.map((l) => l.id).join(', ')}`);
      }
      results.push({ chapter: chapter.id, videoFile, transcript: 'transcript.json' });
      log(`done: ${videoFile} + transcript.json (scrub-clean)`);
    }
    process.stdout.write(`record: wrote ${results.length} chapter videos under ${opts.out}\n`);
    return 0;
  } catch (err) {
    process.stderr.write(`record: ${redact(err instanceof Error ? err.message : String(err), opts.home)}\n`);
    return 1;
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (server?.child) {
      server.child.kill('SIGTERM');
      await delay(500);
      if (server.child.exitCode === null) server.child.kill('SIGKILL');
    }
  }
}

const invokedAsScript =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedAsScript) {
  process.exitCode = await main();
}
