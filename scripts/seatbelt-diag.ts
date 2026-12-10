// TEMPORARY (M6-05b): print the generated profile, run it, and let the CI step dump sandbox denials.
import { mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { seatbeltProfile } from '../packages/devweft/src/sandbox/index.ts';
const wt = realpathSync(mkdtempSync(join(tmpdir(), 'dw-diag-')));
const profile = seatbeltProfile({ command: '/bin/sh', writablePaths: [wt] });
console.log(profile);
const sys = ['/usr', '/bin', '/sbin', '/System', '/Library'];
const mapExec = [...sys, wt].map((p) => `(allow file-map-executable (subpath "${p}"))`).join('\n');
const variants: Record<string, string> = {
  'allow-default': '(version 1)\n(allow default)',
  base: profile,
  'base+map-exec': `${profile}\n${mapExec}`,
  'base+map-exec+info': `${profile}\n${mapExec}\n(allow process-info* (target same-sandbox))\n(allow user-preference-read)\n(allow file-read* (literal "/"))\n(allow file-read* (subpath "/private/var/db") (subpath "/private/etc") (subpath "/dev"))`,
};
for (const [name, prof] of Object.entries(variants)) {
  for (const argv of [['/bin/echo', 'hi'], ['/bin/sh', '-c', `echo ok > ${wt}/f && cat ${wt}/f`]]) {
    const r = spawnSync('/usr/bin/sandbox-exec', ['-p', prof, ...argv], { encoding: 'utf8' });
    console.log(JSON.stringify({ variant: name, cmd: argv[0], status: r.status, signal: r.signal, stdout: r.stdout.trim(), stderr: r.stderr.trim().slice(0, 300) }));
  }
}
