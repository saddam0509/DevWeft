// SPDX-License-Identifier: Apache-2.0
// Web bundle size gate (release hardening, Item 18): fail if the built
// web UI JavaScript exceeds a budget. Run after `npm run web:build`.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const distAssets = join(process.cwd(), 'packages', 'web', 'dist', 'assets');
const maxTotalBytes = Number(process.env.WEB_BUNDLE_MAX_BYTES ?? 7_500_000);
const maxEntryBytes = Number(process.env.WEB_ENTRY_MAX_BYTES ?? 1_000_000);

let total = 0;
let entry = { name: '', size: 0 };
for (const name of readdirSync(distAssets)) {
  if (!name.endsWith('.js')) continue;
  const size = statSync(join(distAssets, name)).size;
  total += size;
  if (name.startsWith('index-') && size > entry.size) entry = { name, size };
}
const largest = entry.size > 0 ? entry : { name: 'index-*.js (missing)', size: 0 };

console.log(`web bundle: total JS ${(total / 1024).toFixed(1)} KiB, largest ${largest.name} ${(largest.size / 1024).toFixed(1)} KiB`);

let failed = false;
if (total > maxTotalBytes) {
  console.error(`FAIL: total JS ${total} > budget ${maxTotalBytes}`);
  failed = true;
}
if (largest.size > maxEntryBytes) {
  console.error(`FAIL: main entry ${largest.name} ${largest.size} > budget ${maxEntryBytes}`);
  failed = true;
}
if (failed) process.exit(1);
console.log('web bundle size: ok');
