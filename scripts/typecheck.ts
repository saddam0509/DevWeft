// Typecheck runner: `tsc --noEmit` over the root tsconfig when TypeScript
// is installed, a clean skip (exit 0) when it is not — so `npm test` and
// `npm run check` keep working on a fresh clone with no installed packages.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface TypecheckResult {
  code: number;
  output: string;
  skipped: boolean;
}

export function tscPath(root: string): string {
  return join(root, 'node_modules', 'typescript', 'bin', 'tsc');
}

/** Run `tsc --noEmit` under `root`, or report a skip when tsc is absent. */
export function runTypecheck(root: string): TypecheckResult {
  const tsc = tscPath(root);
  if (!existsSync(tsc)) {
    return {
      code: 0,
      skipped: true,
      output: 'typecheck: skipped (typescript not installed; run `npm install`)\n',
    };
  }
  const res = spawnSync(process.execPath, [tsc, '--noEmit'], {
    cwd: root,
    encoding: 'utf8',
  });
  let output = `${res.stdout ?? ''}${res.stderr ?? ''}`;
  if (res.error) {
    return { code: 2, skipped: false, output: `${output}typecheck: failed to run tsc: ${res.error.message}\n` };
  }
  if ((res.status ?? 2) !== 0) {
    return { code: res.status ?? 2, skipped: false, output };
  }
  // Also typecheck packages/web so UI API-shape mismatches fail the gate (WIN-04).
  const webConfig = join(root, 'packages', 'web', 'tsconfig.json');
  if (existsSync(webConfig)) {
    const webRes = spawnSync(process.execPath, [tsc, '--noEmit', '-p', webConfig], {
      cwd: root,
      encoding: 'utf8',
    });
    output += `${webRes.stdout ?? ''}${webRes.stderr ?? ''}`;
    if (webRes.error) {
      return { code: 2, skipped: false, output: `${output}typecheck: failed to run web tsc: ${webRes.error.message}\n` };
    }
    return { code: webRes.status ?? 2, skipped: false, output };
  }
  return { code: res.status ?? 2, skipped: false, output };
}

function main(argv: string[]): number {
  let root = resolve(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i] as string;
    if (tok === '--root') {
      const value = argv[i + 1];
      if (value === undefined) {
        process.stderr.write('--root requires a value\n');
        return 2;
      }
      root = resolve(value);
      i += 1;
      continue;
    }
    if (tok.startsWith('--root=')) {
      root = resolve(tok.slice('--root='.length));
      continue;
    }
    process.stderr.write('Usage: node scripts/typecheck.ts [--root <dir>]\n');
    return 2;
  }
  const result = runTypecheck(root);
  process.stdout.write(result.output);
  return result.code;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
