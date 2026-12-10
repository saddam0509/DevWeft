// TEMPORARY (M6-05b): print the generated profile, run it, and let the CI step dump sandbox denials.
import { mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { seatbeltProfile } from '../packages/devweft/src/sandbox/index.ts';
const wt = realpathSync(mkdtempSync(join(tmpdir(), 'dw-diag-')));
const profile = seatbeltProfile({ command: '/bin/sh', writablePaths: [wt] });
console.log(profile);
for (const argv of [['/bin/echo', 'hi'], ['/bin/sh', '-c', `echo ok > ${wt}/f && cat ${wt}/f`]]) {
  const r = spawnSync('/usr/bin/sandbox-exec', ['-p', profile, ...argv], { encoding: 'utf8' });
  console.log(JSON.stringify({ argv, status: r.status, signal: r.signal, stdout: r.stdout, stderr: r.stderr }));
}
