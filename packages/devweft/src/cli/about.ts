// `devweft about --licences` (DW-001; ADR-028): reads the notices file
// shipped in the package, parses its table rows and prints name, version
// and licence — one line per entry, or a single `--json` array. With no
// entries it prints "No third-party components are bundled." and exits 0.
// Entries are untrusted data: rendered as plain text via `sanitize`.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sanitize } from './render.ts';
import { embeddedNoticesText } from './notices-sea.ts';
import { EXIT_OK, EXIT_FAILURE, EXIT_USAGE } from './client.ts';
import type { CliIo } from './index.ts';

export interface LicenceEntry {
  name: string;
  version: string;
  license: string;
}

export interface AboutOptions {
  licences: boolean;
  json: boolean;
  /** Directory holding THIRD-PARTY-NOTICES.md; defaults to the package root. */
  noticesDir?: string;
  /**
   * Embedded notices text (packaged SEA asset); preferred over the
   * filesystem when present. Tests inject it; production callers leave it
   * unset and `readNoticesText` probes the packaged asset itself.
   */
  noticesText?: string | undefined;
}

const NONE_BUNDLED_MESSAGE = 'No third-party components are bundled.';

/** The directory of the running package (two levels above `src/cli/`). */
function defaultNoticesDir(): string {
  return join(dirname(fileURLToPath(import.meta.url)), '..', '..');
}

/**
 * Locate the notices file: the copy shipped in the package root first; in
 * a source checkout (where the file lives at the repository root and is
 * copied into the package only at pack time) fall back to the repository
 * root, four levels above `src/cli/`.
 */
export function noticesPathFor(dir: string): string | undefined {
  const local = join(dir, 'THIRD-PARTY-NOTICES.md');
  if (existsSync(local)) return local;
  const repoRoot = join(dir, '..', '..');
  const repoCopy = join(repoRoot, 'THIRD-PARTY-NOTICES.md');
  if (existsSync(repoCopy)) return repoCopy;
  return undefined;
}

/**
 * Notices text provider (app-e2e-sea-licences-notices-embed): injected
 * embedded text first, then the packaged SEA asset, then the filesystem
 * copy via `noticesPathFor`. `undefined`/`noticesText` undefined in the
 * directory-only form probes the packaged asset itself, so both
 * `runAbout` and the serve licences seam share one precedence rule.
 * Returns null only when no source yields text (the honest missing-data
 * case: CLI exit 1, API 501 — never a fabricated list).
 */
export function readNoticesText(options: { noticesDir?: string | undefined; noticesText?: string | undefined } = {}): string | null {
  if (options.noticesText !== undefined) return options.noticesText;
  const embedded = embeddedNoticesText();
  if (embedded !== undefined) return embedded;
  const dir = options.noticesDir ?? defaultNoticesDir();
  const path = noticesPathFor(dir);
  if (!path) return null;
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null;
  }
}

/** Parse the notices table rows (`| name | version | licence | source | bundled |`). */
export function parseNoticesEntries(text: string): LicenceEntry[] {
  const out: LicenceEntry[] = [];
  for (const line of text.split('\n')) {
    const m = line.match(/^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|/);
    if (!m) continue;
    const name = (m[1] as string).trim();
    if (name === 'Name' || name.startsWith('---')) continue;
    out.push({
      name,
      version: (m[2] as string).trim(),
      license: (m[3] as string).trim(),
    });
  }
  return out;
}

export async function runAbout(options: AboutOptions, io: CliIo): Promise<number> {
  if (!options.licences) {
    io.stderr('Usage: devweft about --licences [--json]\n');
    return EXIT_USAGE;
  }
  const text = readNoticesText(options);
  if (text === null) {
    const dir = options.noticesDir ?? defaultNoticesDir();
    io.stderr(`devweft about: no THIRD-PARTY-NOTICES.md found in ${dir}\n`);
    return EXIT_FAILURE;
  }
  const entries = parseNoticesEntries(text);
  if (options.json) {
    io.stdout(`${JSON.stringify(entries)}\n`);
    return EXIT_OK;
  }
  if (entries.length === 0) {
    io.stdout(`${NONE_BUNDLED_MESSAGE}\n`);
    return EXIT_OK;
  }
  for (const entry of entries) {
    io.stdout(`${sanitize(entry.name)} ${sanitize(entry.version)} ${sanitize(entry.license)}\n`);
  }
  return EXIT_OK;
}
