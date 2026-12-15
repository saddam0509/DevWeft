// Leak scan for recorded tour artefacts (website-v2-story 4.1, design step 3).
//
// Scans text artefacts produced by a recording run (chapter logs, transcripts
// written next to the WebM outputs by record.mjs) for things that must never
// be published: real home paths, bootstrap/API tokens, and non-loopback URLs.
//
//   node scrub-check.mjs <file...>   (exit 1 if any leak is found)
//
// Patterns are deliberately simple and biased to false positives: a flagged
// staging transcript can be inspected and cleaned by re-recording. Binary
// video files are NOT scanned here; the 4.2 scrub step spot-checks frames
// visually (OCR where available) before anything is encoded for publication.

const PATTERNS = [
  { id: 'home-path', re: /\/home\/[A-Za-z0-9._-]+/g, why: 'real user home path (recordings must use the demo home only)' },
  { id: 'bootstrap-token', re: /[?&](?:token|t)=[A-Za-z0-9_-]{8,}/g, why: 'URL token query parameter' },
  { id: 'bearer-token', re: /Bearer\s+[A-Za-z0-9._-]{8,}/gi, why: 'Authorization bearer value' },
  { id: 'non-loopback-url', re: /https?:\/\/(?!127\.0\.0\.1(?:[:/?#]|$))(?!localhost(?:[:/?#]|$))[^\s"'<>]+/gi, why: 'non-loopback URL (recordings are loopback-only)' },
];

/** Return leak findings for one text blob: [{ id, match, why }]. */
export function findLeaks(text) {
  const findings = [];
  for (const { id, re, why } of PATTERNS) {
    for (const match of String(text).matchAll(re)) {
      findings.push({ id, match: match[0].slice(0, 80), why });
    }
  }
  return findings;
}

export function usage() {
  return 'Usage: node scrub-check.mjs <file...>\nScans text artefacts for home paths, tokens and non-loopback URLs. Exit 1 on any leak.';
}

export async function main(argv = process.argv.slice(2)) {
  if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
    process.stdout.write(`${usage()}\n`);
    return argv.length === 0 ? 2 : 0;
  }
  const { readFile } = await import('node:fs/promises');
  let leaks = 0;
  for (const file of argv) {
    let text;
    try {
      text = await readFile(file, 'utf8');
    } catch (err) {
      process.stderr.write(`scrub-check: cannot read ${file}: ${err instanceof Error ? err.message : String(err)}\n`);
      leaks += 1;
      continue;
    }
    const findings = findLeaks(text);
    for (const f of findings) {
      leaks += 1;
      process.stderr.write(`LEAK ${file}: ${f.id} "${f.match}" — ${f.why}\n`);
    }
    if (findings.length === 0) process.stdout.write(`clean: ${file}\n`);
  }
  return leaks > 0 ? 1 : 0;
}

const isMain =
  process.argv[1] !== undefined &&
  (await import('node:path')).resolve(process.argv[1]) ===
    (await import('node:url')).fileURLToPath(import.meta.url);
if (isMain) {
  process.exitCode = await main();
}
