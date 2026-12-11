// Phone bottom bar (M9-01 correction 1): five primary sections plus
// a "More" button that opens the sheet with the remaining sections.
// Fixed to the viewport bottom (`.bottom-bar` in styles.css carries
// `position: fixed; bottom: 0` + safe-area padding; main content is
// padded so nothing is covered). JSX-free like plugins-view.ts so
// the render test can import it under node --test.
import { createElement, type ReactElement, type ReactNode } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { SECTION_ICONS } from './section-icons.ts';
import { SECTION_LABELS } from './palette.ts';
import { BOTTOM_BAR_PRIMARY, type SectionId } from './sections.ts';

const h = createElement;

export { BOTTOM_BAR_PRIMARY };

export interface BottomBarProps {
  current: SectionId;
  onSelect: (id: SectionId) => void;
  /** Opens the More sheet (remaining sections + palette). */
  onMore: () => void;
}

export function BottomBar({ current, onSelect, onMore }: BottomBarProps): ReactElement {
  const items: ReactNode[] = BOTTOM_BAR_PRIMARY.map((id) => {
    const Icon = SECTION_ICONS[id];
    return h(
      'button',
      {
        key: id,
        type: 'button',
        className: 'nav-item',
        'aria-current': current === id ? 'page' : undefined,
        onClick: () => onSelect(id),
      },
      h(Icon, { size: 20, 'aria-hidden': 'true' }),
      h('span', null, SECTION_LABELS[id]),
    );
  });
  const MoreIcon = MoreHorizontal;
  items.push(
    h(
      'button',
      {
        key: 'more',
        type: 'button',
        className: 'nav-item',
        'aria-haspopup': 'dialog',
        'aria-expanded': 'false',
        onClick: onMore,
      },
      h(MoreIcon, { size: 20, 'aria-hidden': 'true' }),
      h('span', null, 'More'),
    ),
  );
  return h('nav', { className: 'bottom-bar', 'aria-label': 'Primary mobile' }, items);
}
