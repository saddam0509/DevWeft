// The component system (web-premium-shell 1.3): one import surface for
// every shared control, so a page never hand-rolls its own tab strip or
// loading placeholder. JSX-free so `node --test` can server-render it.
// Buttons, PageHeader, Field, ModalDialog, EmptyState, SegmentedControl
// and the row menu live in primitives-view.ts; StatusBadge in
// state-chip.ts; the Radix Tooltip wrapper stays in shell.tsx (it needs
// the provider the shell mounts).
import { createElement, Fragment, type ReactElement, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export {
  btnClass, PageHeader, Field, ModalDialog, EmptyStateView as EmptyState,
  SegmentedControl, RowMenu as Menu, CodeBlock, CodeHint, type ButtonVariant,
} from './primitives-view.ts';
export { StatusBadge } from './state-chip.ts';

const h = createElement;

// ------------------------------------------------------------------ tabs

/** Next tab index for a navigation key (WD-02): arrows wrap, Home/End jump. */
export function nextTabIndex(key: string, currentIndex: number, count: number): number {
  if (count <= 0) return currentIndex;
  const wrap = (n: number): number => ((n % count) + count) % count;
  switch (key) {
    case 'ArrowRight': return wrap(currentIndex + 1);
    case 'ArrowLeft': return wrap(currentIndex - 1);
    case 'Home': return 0;
    case 'End': return count - 1;
    default: return currentIndex;
  }
}

/** Roving tabindex (WD-02): only the active tab stays in the tab order. */
export function tabTabIndex(index: number, activeIndex: number): number {
  return index === activeIndex ? 0 : -1;
}

export interface TabItem<T extends string> {
  id: T;
  label: ReactNode;
  icon?: LucideIcon | undefined;
  /** Shown as a count pill when above zero. */
  count?: number | undefined;
}

export interface TabsProps<T extends string> {
  label: string;
  value: T;
  items: readonly TabItem<T>[];
  onChange: (id: T) => void;
  /** Each tab's element id is `idPrefix + id` (arrow keys move focus by id). */
  idPrefix: string;
  /** The tabpanel each tab controls: one shared id, or one per tab. */
  panelId?: string | ((id: T) => string) | undefined;
  className?: string | undefined;
  tabClassName?: string | undefined;
  /** Route tabs also mark the active tab `aria-current="page"`. */
  currentPage?: boolean | undefined;
}

/** WAI-ARIA tablist: roving tabindex, automatic activation, arrows/Home/End. */
export function Tabs<T extends string>({
  label, value, items, onChange, idPrefix, panelId, className = 'tabs', tabClassName = 'tab', currentPage = false,
}: TabsProps<T>): ReactElement {
  const active = items.findIndex((t) => t.id === value);
  const onKeyDown = (e: { key: string; preventDefault: () => void }): void => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
    const next = items[nextTabIndex(e.key, active < 0 ? 0 : active, items.length)];
    if (!next) return;
    e.preventDefault();
    onChange(next.id);
    document.getElementById(`${idPrefix}${next.id}`)?.focus();
  };
  return h('div', { className, role: 'tablist', 'aria-label': label },
    items.map((t, i) => h('button', {
      key: t.id,
      type: 'button',
      role: 'tab',
      id: `${idPrefix}${t.id}`,
      className: tabClassName,
      'aria-selected': t.id === value ? 'true' : 'false',
      'aria-controls': typeof panelId === 'function' ? panelId(t.id) : panelId,
      'aria-current': currentPage && t.id === value ? 'page' : undefined,
      tabIndex: tabTabIndex(i, active < 0 ? 0 : active),
      onClick: () => onChange(t.id),
      onKeyDown,
    },
    t.icon ? h(t.icon as never, { size: 14, 'aria-hidden': 'true', className: 'tab-icon' }) : null,
    t.label,
    t.count !== undefined && t.count > 0 ? h('span', { className: 'tab-count' }, t.count) : null)));
}

// ------------------------------------------------------------------ skeleton

/**
 * Loading placeholder: shimmer bars shown after 150 ms (review §2). The
 * label is a live status OUTSIDE the aria-hidden bars (M11-02), so screen
 * readers hear "Loading…" instead of nothing.
 */
export function SkeletonRows({ count = 3, label, variant = 'row' }: {
  count?: number;
  label: string;
  /** `row` matches the 40 px table rhythm; `line` is a text line. */
  variant?: 'row' | 'line';
}): ReactElement {
  return h(Fragment, null,
    h('div', { 'aria-hidden': 'true', className: 'skeleton-group' },
      Array.from({ length: count }, (_, i) => h('div', { key: i, className: `skeleton skeleton-${variant}` }))),
    h('span', { className: 'sr-only', role: 'status' }, label));
}
