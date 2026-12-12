// Module-boundary check (ADR-029), standing in for a lint import rule until OA-1 approves a lint tool.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { builtinModules } from 'node:module';
import { fileURLToPath } from 'node:url';

export interface Violation { file: string; spec: string; reason: string }

const IMPORT_RE = /(?:import|export)\s[^'";]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g;

export function importsOf(text: string): string[] {
  return [...text.matchAll(IMPORT_RE)].map((m) => (m[1] ?? m[2] ?? m[3]) as string);
}

function packageName(spec: string): string {
  const parts = spec.split('/');
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] as string);
}

/** `srcRoot` is a package's src folder; `deps` are the package's declared dependency names. */
export function checkFile(file: string, text: string, srcRoot: string, deps: ReadonlySet<string>): Violation[] {
  const out: Violation[] = [];
  const fromModule = relative(srcRoot, file).split(sep);
  const ownModule = fromModule.length > 1 ? fromModule[0] : null; // null: a file directly in src/
  for (const spec of importsOf(text)) {
    if (spec.startsWith('.')) {
      const target = relative(srcRoot, resolve(dirname(file), spec)).split(sep);
      if (target[0] === '..' || target.length === 1) continue; // outside src, or a src/ root file
      if (target[0] !== ownModule && !(target.length === 2 && (target[1] === 'index.ts' || target[1] === 'pure.ts'))) {
        out.push({ file, spec, reason: `imports module "${target[0]}" past its index.ts` });
      }
    } else if (!spec.startsWith('node:') && !builtinModules.includes(spec)) {
      if (!deps.has(packageName(spec))) out.push({ file, spec, reason: 'undeclared package' });
    }
  }
  return out;
}

function tsFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? tsFiles(p) : p.endsWith('.ts') ? [p] : [];
  });
}

export function checkRepo(root: string): Violation[] {
  const pkgsDir = join(root, 'packages');
  return readdirSync(pkgsDir).flatMap((name) => {
    const pkgDir = join(pkgsDir, name);
    const pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8')) as Record<string, Record<string, string> | undefined>;
    const deps = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {}), ...Object.keys(pkg.optionalDependencies ?? {})]);
    const srcRoot = join(pkgDir, 'src');
    return tsFiles(srcRoot).flatMap((f) => checkFile(f, readFileSync(f, 'utf8'), srcRoot, deps));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const v = checkRepo(root);
  for (const x of v) console.error(`${relative(root, x.file)}: "${x.spec}" — ${x.reason}`);
  if (v.length > 0) process.exit(1);
  console.log('boundary check: ok');
}
