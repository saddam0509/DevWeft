// Phone bottom bar (M9-01 correction 1; R-H16): the first four of the
// eight areas plus a "More" button that opens the sheet with the rest.
// Fixed to the viewport bottom (`.bottom-bar` in styles.css carries
// `position: fixed; bottom: 0` + safe-area padding; main content is
// padded so nothing is covered). JSX-free like plugins-view.ts so
// the render test can import it under node --test.
import { createElement, type ReactElement, type ReactNode } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { AREA_ICONS } from './section-icons.ts';
import { AREAS, BOTTOM_BAR_PRIMARY, areaOf, type SectionId } from './sections.ts';

const h = createElement;

export { BOTTOM_BAR_PRIMARY };

export interface BottomBarProps {
  current: SectionId;
  /** Receives the area's landing section. */
  onSelect: (id: SectionId) => void;
  /** Opens the More sheet (remaining areas + palette). */
  onMore: () => void;
  /** M11-02: More-sheet state, so aria-expanded tracks the sheet. */
  moreOpen?: boolean;
}

export function BottomBar({ current, onSelect, onMore, moreOpen = false }: BottomBarProps): ReactElement {
  const active = areaOf(current).id;
  const items: ReactNode[] = AREAS.filter((a) => BOTTOM_BAR_PRIMARY.includes(a.id)).map((area) => {
    const Icon = AREA_ICONS[area.id];
    return h(
      'button',
      {
        key: area.id,
        type: 'button',
        className: 'nav-item',
        'aria-current': active === area.id ? 'page' : undefined,
        onClick: () => onSelect(area.sections[0]!),
      },
      h(Icon, { size: 20, 'aria-hidden': 'true' }),
      h('span', null, area.label),
    );
  });
  items.push(
    h(
      'button',
      {
        key: 'more',
        type: 'button',
        className: 'nav-item',
        'aria-haspopup': 'dialog',
        'aria-expanded': moreOpen ? 'true' : 'false',
        onClick: onMore,
      },
      h(MoreHorizontal, { size: 20, 'aria-hidden': 'true' }),
      h('span', null, 'More'),
    ),
  );
  return h('nav', { className: 'bottom-bar br-glass-bar', 'aria-label': 'Primary mobile' }, items);
}
