// Foundation-source probe (not PTY evidence): confirms the board-cursor
// gate in tui/app.ts is unreachable for j/k because tuiActionForKey maps
// them to `scroll`, using only the Ink-free pure model (no fake streams).
import {
  createTuiModel,
  setTasks,
  tuiActionForKey,
  moveTaskSelection,
  filteredTasks,
} from '/home/sadi/Projects/DevWeft-worktrees/tui-pty-evidence/packages/devweft/src/tui/pure.ts';

const tasks = [
  { id: 'pty-a', status: 'draft', projectId: 'demo', title: 'Alpha bravo task', branch: 'task/pty-a-pty', attempt: 0 },
  { id: 'pty-b', status: 'draft', projectId: 'demo', title: 'Bravo charlie task', branch: 'task/pty-b-pty', attempt: 0 },
  { id: 'pty-c', status: 'draft', projectId: 'demo', title: 'Charlie delta task', branch: 'task/pty-c-pty', attempt: 0 },
];
let state = setTasks(createTuiModel(), tasks);
console.log('selected after setTasks:', state.selectedTaskId);
console.log('filteredTasks order:', filteredTasks(state).map((t) => t.id).join(','));

for (const [label, input, key] of [
  ['j', 'j', {}],
  ['k', 'k', {}],
  ['down-arrow', '', { downArrow: true }],
  ['up-arrow', '', { upArrow: true }],
] as const) {
  const action = tuiActionForKey(input, key, state.focus, false, {
    paletteOpen: false, filtering: false, helpOpen: false, detailOpen: false,
    mcFocus: state.mcFocus,
  });
  console.log(`${label}: tuiActionForKey ->`, JSON.stringify(action),
    '| app.ts cursor gate (action.type === "none") reachable:',
    action.type === 'none');
}

const moved = moveTaskSelection(state, 1);
console.log('moveTaskSelection(+1) from first ->', moved.selectedTaskId,
  '(the transition app.ts:652-655 intends but never reaches for j/k)');
