// Sidebar navigation (web-premium-shell, WEB-UX-REVIEW §4, WUX-39):
// 16 px icons + labels in three groups (Project, Workspace, System),
// live count badges, and a collapse toggle that shrinks the rail to
// 56 px icons. JSX-free so node --test can server-render it.
import { createElement, type ReactElement } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { AREAS, AREA_GROUP_LABELS, areaOf, type AreaGroup, type AreaId, type SectionId } from './sections.ts';
import { AREA_ICONS, SECTION_ICONS } from './section-icons.ts';
import { tabLabel } from './palette.ts';

const h = createElement;

export interface SidebarCounts {
  /** Open tasks in the selected project. */
  tasks?: number | null;
  /** Tasks awaiting review in the selected project. */
  reviews?: number | null;
  /** Workers running now. */
  running?: number | null;
  /** Connections needing attention (warning dot). */
  connectionsWarning?: boolean;
}

function countFor(id: AreaId, counts: SidebarCounts): { text: string; tone: 'neutral' | 'review' | 'running' } | null {
  const n = id === 'tasks' ? counts.tasks : id === 'reviews' ? counts.reviews : id === 'agents' ? counts.running : null;
  if (typeof n !== 'number' || n <= 0) return null;
  return { text: n > 99 ? '99+' : String(n), tone: id === 'reviews' ? 'review' : id === 'agents' ? 'running' : 'neutral' };
}

export function Sidebar({
  current, onSelect, counts = {}, collapsed = false, onToggleCollapsed, hrefFor,
}: {
  current: SectionId;
  onSelect: (id: SectionId) => void;
  counts?: SidebarCounts;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  /** Real hrefs so middle-click / copy link work (hash routes). */
  hrefFor?: (id: SectionId) => string;
}): ReactElement {
  const active = areaOf(current).id;
  const groups: AreaGroup[] = ['project', 'workspace', 'system'];
  return h(
    'nav',
    { className: collapsed ? 'sidebar collapsed' : 'sidebar', 'aria-label': 'Primary' },
    groups.map((group) => h('div', { key: group, className: `nav-group nav-group-${group}` },
      group === 'system' ? null : h('p', { className: 'nav-label', 'aria-hidden': 'true' }, AREA_GROUP_LABELS[group]),
      AREAS.filter((a) => a.group === group).map((area) => {
        const Icon = AREA_ICONS[area.id];
        const count = countFor(area.id, counts);
        const landing = area.sections[0]!;
        return h(
          'a',
          {
            key: area.id,
            href: hrefFor ? hrefFor(landing) : '#',
            className: area.id === active ? 'nav-item selected' : 'nav-item',
            'aria-current': area.id === active ? 'page' : undefined,
            title: collapsed ? area.label : undefined,
            onClick: (e: { preventDefault: () => void; metaKey?: boolean; ctrlKey?: boolean }) => {
              if (e.metaKey || e.ctrlKey) return;
              e.preventDefault();
              onSelect(landing);
            },
          },
          h(Icon as never, { size: 16, 'aria-hidden': 'true', className: 'nav-icon' }),
          h('span', { className: 'nav-text' }, area.label),
          count ? h('span', { className: `nav-count nav-count-${count.tone}`, 'aria-label': `${count.text} ${area.id === 'reviews' ? 'awaiting review' : area.id === 'agents' ? 'running' : 'open'}` }, count.text) : null,
          area.id === 'connections' && counts.connectionsWarning ? h('span', { className: 'nav-dot', 'aria-label': 'needs attention' }) : null,
        );
      }),
      group === 'system' && onToggleCollapsed
        ? h('button', {
            type: 'button',
            className: 'nav-item nav-collapse',
            'aria-label': collapsed ? 'Expand sidebar' : 'Collapse sidebar',
            'aria-expanded': collapsed ? 'false' : 'true',
            title: collapsed ? 'Expand sidebar' : 'Collapse sidebar',
            onClick: onToggleCollapsed,
          },
          h((collapsed ? PanelLeftOpen : PanelLeftClose) as never, { size: 16, 'aria-hidden': 'true', className: 'nav-icon' }),
          h('span', { className: 'nav-text' }, 'Collapse'))
        : null,
    )),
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
    { className: 'area-tabs tabs', role: 'tablist', 'aria-label': `${area.label} pages` },
    area.sections.map((id, i) =>
      h(
        'button',
        {
          key: id,
          type: 'button',
          role: 'tab',
          id: `area-tab-${id}`,
          className: 'area-tab tab',
          'aria-selected': id === current ? 'true' : 'false',
          'aria-current': id === current ? 'page' : undefined,
          tabIndex: tabTabIndex(i, activeIndex),
          onClick: () => onSelect(id),
          onKeyDown,
        },
        SECTION_ICONS[id] ? h(SECTION_ICONS[id] as never, { size: 14, 'aria-hidden': 'true', className: 'tab-icon' }) : null,
        tabLabel(id),
      ),
    ),
  );
}
