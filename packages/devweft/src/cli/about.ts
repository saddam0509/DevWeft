// `devweft about --licences` (DW-001; ADR-028): reads the notices file
// shipped in the package, parses its table rows and prints name, version
// and licence — one line per entry, or a single `--json` array. With no
// entries it prints "No third-party components are bundled." and exits 0.
// Entries are untrusted data: rendered as plain text via `sanitize`.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sanitize } from './render.ts';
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
  const dir = options.noticesDir ?? defaultNoticesDir();
  const path = noticesPathFor(dir);
  if (!path) {
    io.stderr(`devweft about: no THIRD-PARTY-NOTICES.md found in ${dir}\n`);
    return EXIT_FAILURE;
  }
  const entries = parseNoticesEntries(readFileSync(path, 'utf8'));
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
