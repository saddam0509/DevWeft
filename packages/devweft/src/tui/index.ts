// TUI port (ADR-020): the Ink 8 bounded live view. Other modules import
// only this file (ADR-029); the pure model and the Ink renderer sit behind
// it, and `cli/tui.ts` is the only wiring into the loopback client.
export {
  TUI_WINDOW,
  TUI_HELP_LINE,
  TUI_KEYS,
  createTuiModel,
  appendEvents,
  visibleLines,
  scrollBy,
  focusPane,
  setConnection,
  setTasks,
  insertPaste,
  canApproveInTui,
  approvalItemFor,
  beginApproval,
  cancelApproval,
  recordApprovalOutcome,
  tuiActionForKey,
  formatEventLine,
  formatPlainLine,
  statusLine,
  helpLine,
  paneMarker,
} from './model.ts';
export type {
  TuiConnection,
  TuiPaneId,
  TuiLine,
  TuiTaskRow,
  TuiApprovalItem,
  TuiAction,
  TuiModelState,
} from './model.ts';
export { TuiApp, renderTui } from './app.ts';
export type { TuiEventSource, TuiTaskSource, TuiApprover, TuiAppProps } from './app.ts';
