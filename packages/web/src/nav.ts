// Guide shell navigation (R-H16; brand guide §03 Web UI mock, DESIGN
// §06): the sidebar lists exactly the eight areas under a mono
// "WORKSPACE" label — text only, no icons — and an area holding more
// than one section shows quiet text tabs above its page. JSX-free like
// bottom-bar.ts so node --test can server-render it.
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

/** Tab strip for multi-section areas; renders nothing for single-section areas. */
export function AreaTabs({
  current, onSelect,
}: {
  current: SectionId;
  onSelect: (id: SectionId) => void;
}): ReactElement | null {
  const area = areaOf(current);
  if (area.sections.length < 2) return null;
  return h(
    // A labelled nav with aria-current, not role=tablist: these switch
    // pages, and a half-built ARIA tabs pattern would mislead AT.
    'nav',
    { className: 'area-tabs', 'aria-label': `${area.label} pages` },
    area.sections.map((id) =>
      h(
        'button',
        {
          key: id,
          type: 'button',
          className: 'area-tab br-tab',
          'aria-current': id === current ? 'page' : undefined,
          onClick: () => onSelect(id),
        },
        tabLabel(id),
      ),
    ),
  );
}
