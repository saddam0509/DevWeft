// Sidebar navigation (web-premium-shell, WEB-UX-REVIEW §4, WUX-39):
// 16 px icons + labels in three groups (Project, Workspace, System),
// live count badges, and a collapse toggle that shrinks the rail to
// 56 px icons. JSX-free so node --test can server-render it.
import { createElement, type ReactElement } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { AREAS, AREA_GROUP_LABELS, areaOf, type AreaGroup, type AreaId, type SectionId } from './sections.ts';
import { AREA_ICONS, SECTION_ICONS } from './section-icons.ts';
import { tabLabel } from './palette.ts';
import { Tabs } from './ui.ts';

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

export { nextTabIndex, tabTabIndex } from './ui.ts';

/** Tab strip for multi-section areas; renders nothing for single-section areas. */
export function AreaTabs({
  current, onSelect,
}: {
  current: SectionId;
  onSelect: (id: SectionId) => void;
}): ReactElement | null {
  const area = areaOf(current);
  if (area.sections.length < 2) return null;
  return h(Tabs<SectionId>, {
    label: `${area.label} pages`,
    value: current,
    items: area.sections.map((id) => ({ id, label: tabLabel(id), icon: SECTION_ICONS[id] })),
    onChange: onSelect,
    idPrefix: 'area-tab-',
    className: 'area-tabs tabs',
    tabClassName: 'area-tab tab',
    currentPage: true,
  });
}
