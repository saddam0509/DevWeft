// Install picker (M8, R-J05f; openspec/changes/website-v2-story
// tasks.md 3.3; DW-002; ADR-021/022/023/028). OS tabs (Linux, macOS,
// Windows) with a copy control over commands that appear verbatim in
// the repository README quick start or the install documentation
// (docs/operations/SEA-PACKAGING.md, FIRST-10-MINUTES.md). The
// verified-commands test in test/modules-m7m8.test.ts fails if any
// command drifts from that corpus — never invent install syntax here.
//
// Honesty notes: Linux is the only OS verified on real hardware
// (README); macOS L1/L2 evidence is CI-only; Windows native runs at
// sandbox L0 "reduced isolation" (ADR-022), so the Windows tab uses
// the documented WSL2 (Linux) path with the same verbatim commands —
// no PowerShell incantation is claimed because none is documented.
//
// Data and copy helpers live in ./install-options.ts (pure,
// node-testable); this component renders from it. Styles live in
// ./modules.css. No network calls: clipboard write only.
import { useState } from 'react';
import './modules.css';
import {
  INSTALL_OPTIONS,
  copyCommandText,
  initialCopyState,
  markCopied,
} from './install-options.ts';
import type { CopyState, InstallOptionId } from './install-options.ts';

export { INSTALL_OPTIONS, copyCommandText, initialCopyState, markCopied };
export type { CopyState, InstallOption, InstallOptionId } from './install-options.ts';

export function InstallPicker() {
  const [activeId, setActiveId] = useState<InstallOptionId>('linux');
  const [copyState, setCopyState] = useState<CopyState>(initialCopyState);
  const active =
    INSTALL_OPTIONS.find((option) => option.id === activeId) ?? INSTALL_OPTIONS[0]!;
  const activeIndex = INSTALL_OPTIONS.findIndex((option) => option.id === activeId);

  const select = (id: InstallOptionId) => {
    setActiveId(id);
    setCopyState('idle');
  };

  const onTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const next =
      (activeIndex + delta + INSTALL_OPTIONS.length) % INSTALL_OPTIONS.length;
    const option = INSTALL_OPTIONS[next]!;
    select(option.id);
    document.getElementById(`install-tab-${option.id}`)?.focus();
  };

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(copyCommandText(active));
      setCopyState(markCopied(copyState));
    } catch {
      // Clipboard denied (insecure context / permission): stay idle so
      // the visible commands remain the manual fallback; never claim a
      // copy that did not happen.
      setCopyState('idle');
    }
  };

  return (
    <figure className="install-picker app-frame" data-install-picker data-module="m8">
      <div className="install-picker-bar" aria-hidden="true">
        <span className="install-picker-title">Install DevWeft — pick your operating system</span>
        <span className="install-picker-status">local · loopback</span>
      </div>

      <div
        className="install-picker-tabs"
        role="tablist"
        aria-label="Operating system"
        onKeyDown={onTabKeyDown}
      >
        {INSTALL_OPTIONS.map((option) => (
          <button
            key={option.id}
            id={`install-tab-${option.id}`}
            type="button"
            role="tab"
            aria-selected={activeId === option.id}
            aria-controls="install-panel"
            data-install-tab={option.id}
            className={
              activeId === option.id
                ? 'install-picker-tab is-active'
                : 'install-picker-tab'
            }
            onClick={() => select(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div
        id="install-panel"
        role="tabpanel"
        aria-labelledby={`install-tab-${active.id}`}
        data-install-panel={active.id}
        className="install-picker-panel"
      >
        <p className="install-picker-note" data-install-note={active.id}>
          {active.note}
        </p>
        <pre className="install-picker-commands" tabIndex={0}>
          <code>{active.commands.join('\n')}</code>
        </pre>
        <div className="install-picker-actions">
          <button
            type="button"
            className="install-picker-copy"
            data-install-copy
            onClick={onCopy}
          >
            Copy commands
          </button>
          <span className="install-picker-copy-status" aria-live="polite">
            {copyState === 'copied' ? 'Copied' : ''}
          </span>
        </div>
        <p className="install-picker-hint">
          Source build from a fresh clone: Node.js 24 and Git first, then the
          commands above. The README quick start has the full walkthrough.
        </p>
      </div>

      <figcaption>
        Commands copied verbatim from the README quick start and install
        documentation — the picker test fails if any line drifts from them.
      </figcaption>
    </figure>
  );
}
