// Classifier tests for session waiting detection (live-agent-sessions).
// Fixture screens: Claude permission prompt, Codex approval, plain output → running.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifySessionWaiting } from './index.ts';

test('classifySessionWaiting: plain output is not waiting', () => {
  const output = `
$ ls -la
total 0
$ git status
M	packages/foo.ts
nothing to commit, working tree clean
`;
  assert.equal(classifySessionWaiting(output), false);
});

test('classifySessionWaiting: Claude permission prompt is waiting', () => {
  const output = `
▌ devweft
─
DevWeft execution started
▌
▌
▌ Run shell in project?
▌ [Y/n] ▌
`;
  assert.equal(classifySessionWaiting(output), true);
});

test('classifySessionWaiting: Claude "Do you want to" prompt is waiting', () => {
  const output = `
▌ devweft
─
Would you like to continue?
▌ [Y/n] ▌
`;
  assert.equal(classifySessionWaiting(output), true);
});

test('classifySessionWaiting: Codex approval prompt is waiting', () => {
  const output = `
▌ devweft
─
Allow the agent to edit files?
▌ [Y/n] ▌
`;
  assert.equal(classifySessionWaiting(output), true);
});

test('classifySessionWaiting: Press Enter prompt is waiting', () => {
  const output = `
▌ devweft
─
Press Enter to continue...
`;
  assert.equal(classifySessionWaiting(output), true);
});

test('classifySessionWaiting: Waiting for input text is waiting', () => {
  const output = `
▌ devweft
─
Waiting for your input...
`;
  assert.equal(classifySessionWaiting(output), true);
});

test('classifySessionWaiting: Yes/no variation is waiting', () => {
  const output = `
▌ devweft
─
Continue? (y/n) ▌
`;
  assert.equal(classifySessionWaiting(output), true);
});

test('classifySessionWaiting: [y/n] variation is waiting', () => {
  const output = `
▌ devweft
─
Continue? [y/n] ▌
`;
  assert.equal(classifySessionWaiting(output), true);
});

test('classifySessionWaiting: Empty or whitespace is not waiting', () => {
  assert.equal(classifySessionWaiting(''), false);
  assert.equal(classifySessionWaiting('   '), false);
  assert.equal(classifySessionWaiting('\n\n'), false);
});

test('classifySessionWaiting: Spinner output is not waiting', () => {
  // Spinners show activity; absence of prompt means running
  const output = `
▌ devweft
─
• Executing task...
• Fetching results...
• Processing...
`;
  assert.equal(classifySessionWaiting(output), false);
});

test('classifySessionWaiting: Idle bash prompt is not waiting', () => {
  // A shell with just a prompt waiting for input is NOT waiting for user approval
  const output = `
$ _
`;
  assert.equal(classifySessionWaiting(output), false);
});

test('classifySessionWaiting: Multiple trailing prompt lines', () => {
  // The last meaningful prompt line determines waiting state
  const output = `
▌ devweft
─
Analysis complete.
▌ [Y/n] ▌
`;
  assert.equal(classifySessionWaiting(output), true);
});

test('classifySessionWaiting: Output after prompt is running', () => {
  // Once the prompt disappears, it's running again
  const output = `
▌ devweft
─
✓ Changes made.
`;
  assert.equal(classifySessionWaiting(output), false);
});
test('a Claude-style prompt that ends in option rows is still waiting', () => {
  const screen = ['● Update(src/a.ts)', '', ' Do you want to make this edit to a.ts?', ' ❯ 1. Yes', '   2. Yes, allow all edits during this session', '   3. No, and tell Claude what to do differently (esc)', '', ' Esc to cancel'].join('\n');
  assert.equal(classifySessionWaiting(screen), true);
});

test('first-run folder trust screens count as waiting (Claude Code, Antigravity — captured in the 2026-12-23 E2E)', () => {
  const claude = [
    'Trust this folder?',
    '/tmp/x/notes-app',
    'Files here can run code without asking. Learn more',
    '❯ No, exit',
    '  Yes, I trust this folder',
    'enter to confirm · esc to cancel',
  ].join('\n');
  const agy = [
    'Accessing workspace:',
    '/tmp/x/notes-app',
    'Do you trust the contents of this project?',
    'Antigravity CLI requires permission to read, edit, and execute files here.',
    '> Yes, I trust this folder',
    '  No, exit',
    '  ↑/↓ Navigate · enter Confirm',
    '                                     Gemini Helium · high',
  ].join('\n');
  assert.equal(classifySessionWaiting(claude), true);
  assert.equal(classifySessionWaiting(agy), true);
  assert.equal(classifySessionWaiting('Edited index.html\nAll tests pass.'), false);
});
