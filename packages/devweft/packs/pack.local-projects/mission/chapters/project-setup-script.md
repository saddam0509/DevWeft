# Make the project repeatable

Goal: let someone else set up and run your project with one command.

## The idea

"It works on my machine" usually means hidden steps in your head. Write them down where the computer can run them. In a Node project that place is `package.json`, under `scripts`.

## Steps

1. Create `package.json`:

```json
{
  "name": "seed-swap",
  "private": true,
  "type": "module",
  "scripts": { "start": "node src/list.mjs" }
}
```

2. Create `src/list.mjs`:

```js
import { readFileSync } from 'node:fs';

const rows = readFileSync('data/seeds.csv', 'utf8').trim().split('\n').slice(1);
for (const row of rows) {
  const [seed, owner, packets] = row.split(',');
  console.log(`${seed}: ${packets} packet(s) from ${owner}`);
}
```

3. Run `npm start`. No install is needed; this uses only Node.
4. Put `npm start` in the README under "How to run".
5. Commit both files.

This small split-on-comma reader is fine for your own simple data. Real CSV allows commas inside quotes; use a CSV library when data comes from elsewhere.

## Evidence

Verify checks that `package.json` exists. Enter `package.json`.

## Common mistakes

- README says one command, `package.json` says another. Run the README instructions exactly.
- Absolute paths such as `/home/you/...`, which only work on your computer.
- Adding dependencies for something Node already does.

## Recap

If a step matters, script it or write it down.
