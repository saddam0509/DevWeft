// Self-tests of the harness: tmux driver against tiny shell commands, SGR parser, git builder,
// fake provider. No controller needed.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { parseSgr, TmuxTui } from './tui.ts';
import { buildRepo } from './git.ts';
import { startFakeProvider } from './fake-provider.ts';

const noTmux = spawnSync('tmux', ['-V']).status !== 0 && 'tmux not installed';
const open: TmuxTui[] = [];
const tui = (script: string, cols = 80, rows = 24): TmuxTui => {
  const t = new TmuxTui({ cols, rows, command: ['sh', '-c', script] });
  open.push(t);
  return t;
};
after(() => open.forEach((t) => t.kill()));

test('parseSgr: truecolor, 256, basic, bright, reset and carry across lines', () => {
  const rows = parseSgr('\x1b[38;2;128;178;255m\x1b[48;5;24mA\nB\x1b[1;31;102mC\x1b[0mD\x1b[7mE');
  assert.deepEqual(rows[0]![0], { ch: 'A', fg: '#80b2ff', bg: '24', bold: false, inverse: false });
  assert.equal(rows[1]![0]!.fg, '#80b2ff', 'style carries over the newline');
  assert.deepEqual(rows[1]![1], { ch: 'C', fg: '1', bg: '10', bold: true, inverse: false });
  assert.deepEqual(rows[1]![2], { ch: 'D', fg: 'default', bg: 'default', bold: false, inverse: false });
  assert.equal(rows[1]![3]!.inverse, true);
});

test('driver: size, waitFor, colours, cell lookup', { skip: noTmux }, async () => {
  const t = tui(`stty size; printf '\\033[38;2;241;245;255;48;2;9;14;28mHELLO\\033[0m plain\\n'; sleep 30`, 100, 20);
  const screen = await t.waitFor('HELLO plain');
  assert.match(screen, /^20 100$/m);
  assert.deepEqual(t.find('plain'), { row: 1, col: 6 });
  assert.equal(t.styleOf('HELLO').fg, '#f1f5ff');
  assert.equal(t.styleOf('HELLO').bg, '#090e1c');
  assert.equal(t.styleOf('plain').bg, 'default');
  assert.match(t.capture({ colours: true }), /\x1b\[/);
});

test('driver: sendKeys, type, mouse click bytes and exit detection', { skip: noTmux }, async () => {
  const t = tui(`stty -echo -icanon; echo ready; read -r line; echo "got:$line"; dd bs=1 count=18 2>/dev/null | od -An -c | tr -d ' \\n'`);
  await t.waitFor('ready');
  t.type('hi there');
  t.sendKeys('Enter');
  await t.waitFor('got:hi there');
  t.click(4, 2);
  await t.waitFor('033[<0;5;3M033[<0;5;3m');
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(t.exited(), true);
});

test('driver: waitFor times out with the screen in the message', { skip: noTmux }, async () => {
  const t = tui('echo something-else; sleep 30');
  await t.waitFor('something-else');
  await assert.rejects(t.waitFor('never', 300), /never[\s\S]*something-else/);
});

test('git fixture: commits, branch and dirty tree', () => {
  const repo = buildRepo({ branch: 'trunk', uncommitted: { 'notes.txt': 'x\n' } });
  try {
    assert.equal(repo.git('symbolic-ref', '--short', 'HEAD'), 'trunk');
    assert.equal(repo.dirty(), '?? notes.txt');
    const before = repo.head();
    assert.notEqual(repo.commit('two', { 'src/a.txt': 'a\n' }), before);
    assert.equal(repo.dirty(), '');
  } finally { repo.remove(); }
});

test('fake provider: models and streamed chat', async () => {
  const p = await startFakeProvider('abcdefghij');
  try {
    assert.equal((await (await fetch(`${p.baseUrl}/models`)).json() as { data: unknown[] }).data.length, 1);
    const sse = await (await fetch(`${p.baseUrl}/chat/completions`, { method: 'POST', body: JSON.stringify({ model: 'm', stream: true, messages: [] }) })).text();
    assert.match(sse, /"abcdefgh"[\s\S]*"ij"[\s\S]*\[DONE\]/);
    assert.equal(p.requests.length, 1);
  } finally { await p.close(); }
});
