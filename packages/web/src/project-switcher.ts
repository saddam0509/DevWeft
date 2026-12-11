// Project switcher dropdown (M9-01 correction 1): a header menu
// listing `GET /v1/projects` (read scope) plus "Add project…". Hand-
// rolled menu semantics (button + menu/menuitem, arrow keys, Escape,
// focus restore) — the same pattern as the command palette; radix
// primitives stay blocked by the licence gate (design.md D5: radix's
// tslib chain is 0BSD, outside the ADR-028 allowlist). JSX-free like
// plugins-view.ts so the render test imports it under node --test.
// Selecting a project re-points the task views at its id; the Add
// form keeps the existing free-id behaviour (no new write route).
import { createElement, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Check, ChevronDown, FolderOpen, Plus } from 'lucide-react';
import { NO_PROJECT_LABEL, type ProjectSummary } from './projects.ts';

const h = createElement;

export interface ProjectSwitcherProps {
  projects: readonly ProjectSummary[];
  /** Selected project id ('' when nothing is registered — correction 3). */
  current: string;
  /** True while the registry fetch is in flight or failed. */
  loading?: boolean;
  onSelect: (projectId: string) => void;
  onAddProject: () => void;
}

export function ProjectSwitcher({
  projects, current, loading = false, onSelect, onAddProject,
}: ProjectSwitcherProps): ReactElement {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  const close = (): void => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e: PointerEvent): void => {
      const root = rootRef.current;
      if (root && e.target instanceof Node && !root.contains(e.target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const activate = (index: number): void => {
    const project = projects[index];
    if (project) onSelect(project.id);
    else onAddProject();
    setOpen(false);
    buttonRef.current?.focus();
  };

  const onMenuKeyDown = (e: React.KeyboardEvent): void => {
    const last = projects.length; // index of the Add-project item
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((i) => Math.min(last, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      activate(highlight);
    } else if (e.key === 'Escape') {
      close();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setHighlight(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setHighlight(last);
    }
  };

  const menuItems: ReactNode[] = projects.map((project, i) =>
    h(
      'div',
      {
        key: project.id,
        role: 'menuitemradio',
        'aria-checked': project.id === current ? 'true' : 'false',
        tabIndex: -1,
        id: `project-item-${i}`,
        className: 'dropdown-item',
        'data-highlighted': i === highlight ? 'true' : 'false',
        onClick: () => activate(i),
        onMouseEnter: () => setHighlight(i),
      },
      h(Check, { size: 14, 'aria-hidden': 'true', className: project.id === current ? 'item-check' : 'item-check item-check-empty' }),
      h('span', { className: 'dropdown-item-label' }, project.id),
      project.targetBranch
        ? h('span', { className: 'dropdown-item-detail' }, project.targetBranch)
        : null,
    ),
  );

  menuItems.push(
    h(
      'div',
      {
        key: '__add__',
        role: 'menuitem',
        tabIndex: -1,
        id: `project-item-${projects.length}`,
        className: 'dropdown-item',
        'data-highlighted': projects.length === highlight ? 'true' : 'false',
        onClick: () => activate(projects.length),
        onMouseEnter: () => setHighlight(projects.length),
      },
      h(Plus, { size: 14, 'aria-hidden': 'true' }),
      h('span', { className: 'dropdown-item-label' }, 'Add project…'),
    ),
  );

  return h(
    'div',
    { className: 'project-switcher-dropdown', ref: rootRef },
    h(
      'button',
      {
        key: 'trigger',
        ref: buttonRef,
        type: 'button',
        className: 'project-trigger',
        'aria-haspopup': 'menu',
        'aria-expanded': open ? 'true' : 'false',
        'aria-controls': 'project-menu',
        // Correction 3: with no registration and no selection the
        // trigger says so instead of showing an unregistered id.
        'aria-label': `Project: ${current || NO_PROJECT_LABEL}${loading ? ' (loading)' : ''}`,
        onClick: () => { setOpen((v) => !v); setHighlight(Math.max(0, projects.findIndex((p) => p.id === current))); },
      },
      h(FolderOpen, { size: 15, 'aria-hidden': 'true' }),
      h('span', { className: 'project-trigger-label' }, current || NO_PROJECT_LABEL),
      h(ChevronDown, { size: 14, 'aria-hidden': 'true' }),
    ),
    open
      ? h(
          'div',
          {
            key: 'menu',
            id: 'project-menu',
            role: 'menu',
            'aria-label': 'Switch project',
            'aria-activedescendant': `project-item-${highlight}`,
            className: 'dropdown-menu',
            onKeyDown: onMenuKeyDown,
          },
          h('div', { className: 'dropdown-heading' }, 'Projects'),
          menuItems,
        )
      : null,
  );
}
