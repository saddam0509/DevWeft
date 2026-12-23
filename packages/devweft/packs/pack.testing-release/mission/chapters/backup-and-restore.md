# Back up, then prove you can restore

Goal: protect data that Git does not hold.

## The idea

Git protects your code. It does not protect the order file your app writes while running. A backup you have never restored is only a hope. The proof is a restore that matches the original.

## Steps

1. Create `orders.json` with invented data: `[{"order":1,"cents":500},{"order":2,"cents":1800}]`.
2. Create `backup.mjs`:

```js
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const hash = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

mkdirSync('backups', { recursive: true });
const copy = `backups/orders-${Date.now()}.json`;
copyFileSync('orders.json', copy);
if (hash(copy) !== hash('orders.json')) throw new Error('backup differs');
console.log(`${copy} ${hash(copy)}`);
```

3. Run `node backup.mjs` and note the file name and hash.
4. Damage the original: delete `orders.json`.
5. Restore it by copying your backup to `orders.json`. Compare the hash again (`sha256sum orders.json`, or rerun the script).
6. Write `restore-log.md`: date, backup file, hash, the steps and the result.

## Evidence

Verify checks that `restore-log.md` exists. Enter `restore-log.md`.

## Common mistakes

- Keeping the only backup beside the original on the same disk.
- Overwriting one backup file, so a damaged original replaces the good copy.
- Committing backups with personal data to Git.
- Writing restore steps for the first time during an emergency.

## Recap

Copy, verify, restore, write it down.
