# Accept files safely

Goal: accept a score sheet without letting a file name or content cause harm.

## The idea

An uploaded file is untrusted: its name, type and contents. Limit the size, allow only what you need, check the content itself, and choose the stored name yourself.

## Steps

1. Create `upload.mjs`:

```js
import { randomUUID } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const MAX_BYTES = 100 * 1024;

export function saveSheet(originalName, bytes, folder = 'uploads') {
  if (bytes.length === 0 || bytes.length > MAX_BYTES) return { ok: false, reason: 'size' };
  if (!originalName.toLowerCase().endsWith('.csv')) return { ok: false, reason: 'type' };
  if (bytes.includes(0)) return { ok: false, reason: 'content' };
  mkdirSync(folder, { recursive: true });
  const stored = `${randomUUID()}.csv`;
  writeFileSync(join(folder, stored), bytes, { flag: 'wx', mode: 0o600 });
  return { ok: true, stored };
}
```

2. Note that `originalName` never becomes part of the path, so `../../x.csv` cannot escape the folder.
3. Keep `uploads/` outside anything a web server serves directly, and in `.gitignore`.

## Evidence

Verify checks that `upload.mjs` exists. Enter `upload.mjs`.

## Common mistakes

- Using the sent file name as the path.
- Trusting the browser's content type.
- No size limit, so one upload fills the disk.
- Opening CSV from strangers in a spreadsheet without care: cells starting with `=` can run as formulas.

## Recap

Limit, allow-list, inspect, rename.
