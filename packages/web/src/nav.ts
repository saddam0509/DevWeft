// Guide shell navigation (R-H16; brand guide §03 Web UI mock, DESIGN
// §06; Learn is the ninth area per ADR-041 amendment 1): the sidebar
// lists exactly the nine areas under a mono "WORKSPACE" label — text
// only, no icons — and an area holding more than one section shows
// quiet text tabs above its page. JSX-free like bottom-bar.ts so
// node --test can server-render it.
import { createElement, type ReactElement } from 'react';
import { AREAS, areaOf, type SectionId } from './sections.ts';
import { tabLabel } from './palette.ts';

const h = createElement;

export function Sidebar({
  current, onSelect,
}: {
  current: SectionId;
  onSelect: (id: SectionId) => void;
}): ReactElement {
  const active = areaOf(current).id;
  return h(
    'nav',
    { className: 'sidebar br-glass', 'aria-label': 'Primary' },
    h('p', { className: 'nav-label', 'aria-hidden': 'true' }, 'Workspace'),
    AREAS.map((area) =>
      h(
        'button',
        {
          key: area.id,
          type: 'button',
          className: area.id === active ? 'nav-item selected' : 'nav-item',
          'aria-current': area.id === active ? 'page' : undefined,
          // Landing tab = the area's first section.
          onClick: () => onSelect(area.sections[0]!),
        },
        area.label,
      ),
    ),
  );
}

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

/** Tab strip for multi-section areas; renders nothing for single-section areas. */
export function AreaTabs({
  current, onSelect,
}: {
  current: SectionId;
  onSelect: (id: SectionId) => void;
}): ReactElement | null {
  const area = areaOf(current);
  if (area.sections.length < 2) return null;
  const activeIndex = area.sections.indexOf(current);
  // WD-02: a real tablist — roving tabindex + arrow/Home/End navigation
  // (automatic activation) — keeping the URL/aria-current routing
  // behaviour the nav semantics had.
  const onKeyDown = (e: { key: string; preventDefault: () => void; currentTarget: EventTarget & { parentElement?: ParentNode | null } }) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const list = e.currentTarget.parentElement;
    const tabs = list ? Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]')) : [];
    const from = tabs.indexOf(e.currentTarget as unknown as HTMLElement);
    const to = nextTabIndex(e.key, from < 0 ? activeIndex : from, tabs.length);
    const target = tabs[to];
    if (target) {
      target.focus();
      const id = area.sections[to];
      if (id) onSelect(id);
    }
  };
  return h(
    'div',
    { className: 'area-tabs', role: 'tablist', 'aria-label': `${area.label} pages` },
    area.sections.map((id, i) =>
      h(
        'button',
        {
          key: id,
          type: 'button',
          role: 'tab',
          id: `area-tab-${id}`,
          className: 'area-tab br-tab',
          'aria-selected': id === current ? 'true' : 'false',
          'aria-current': id === current ? 'page' : undefined,
          tabIndex: tabTabIndex(i, activeIndex),
          onClick: () => onSelect(id),
          onKeyDown,
        },
        tabLabel(id),
      ),
    ),
  );
}
