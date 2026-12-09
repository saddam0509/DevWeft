import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { checkFile, importsOf } from './check-boundaries.ts';

const src = join('/r', 'packages', 'p', 'src');
const store = join(src, 'store', 'db.ts');
const none = new Set<string>();

test('deep import across modules is rejected', () => {
  const v = checkFile(store, "import { redact } from '../log/redactor.ts';", src, none);
  assert.equal(v.length, 1);
  assert.match(v[0]!.reason, /log/);
});

test('port import is accepted', () => {
  assert.deepEqual(checkFile(store, "import { log } from '../log/index.ts';", src, none), []);
});

test('imports inside the same module are accepted', () => {
  assert.deepEqual(checkFile(store, "import { x } from './schema/v1.ts';", src, none), []);
});

test('undeclared package import is rejected; node built-ins and declared packages pass', () => {
  const text = "import a from 'left-pad';\nimport fs from 'node:fs';\nimport path from 'path';\nimport b from '@scope/pkg/sub';";
  assert.deepEqual(checkFile(store, text, src, new Set(['@scope/pkg'])).map((v) => v.spec), ['left-pad']);
});

test('importsOf finds static, re-export, side-effect and dynamic imports', () => {
  const text = "import a from './a.ts';\nexport { b } from './b.ts';\nimport './c.ts';\nconst d = await import('./d.ts');";
  assert.deepEqual(importsOf(text), ['./a.ts', './b.ts', './c.ts', './d.ts']);
});
