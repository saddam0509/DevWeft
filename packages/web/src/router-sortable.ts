// Drag-to-reorder for the Free router "My order" list (free-model-router 7.6, OA-50).
// Only the handle starts a drag, so the row's buttons and switch keep working; the
// keyboard sensor makes the handle usable without a mouse. One save per drop.
import { createElement as h, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

/** The new order after dropping `active` on `over`, or null when nothing moved. */
export function reorderIds(ids: readonly string[], active: string, over: string | null): string[] | null {
  if (over === null || active === over) return null;
  const from = ids.indexOf(active);
  const to = ids.indexOf(over);
  return from < 0 || to < 0 ? null : arrayMove([...ids], from, to);
}

function SortableItem(props: { id: string; label: string; children: ReactNode }): ReactElement {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: props.id });
  return h('li', {
    ref: setNodeRef,
    className: isDragging ? 'fr-source fr-sortable fr-dragging' : 'fr-source fr-sortable',
    role: 'listitem',
    style: { transform: CSS.Transform.toString(transform), transition },
  },
  h('button', {
    ...attributes,
    ...listeners,
    ref: setActivatorNodeRef,
    type: 'button',
    className: 'fr-drag-handle',
    'aria-label': `Drag ${props.label} to reorder`,
    title: 'Drag to reorder',
  }, h('span', { 'aria-hidden': 'true' }, '⠿')),
  props.children);
}

export interface SortableSourceListProps {
  ids: string[];
  labels: Record<string, string>;
  items: Record<string, ReactNode>;
  onReorder: (ids: string[]) => void;
}

export function SortableSourceList(props: SortableSourceListProps): ReactElement {
  // Hold the dropped order until the server's order arrives, so the row does not jump back.
  const [local, setLocal] = useState<string[] | null>(null);
  const key = props.ids.join('\n');
  useEffect(() => { setLocal(null); }, [key]);
  const ids = local ?? props.ids;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = (e: DragEndEvent): void => {
    const next = reorderIds(ids, String(e.active.id), e.over ? String(e.over.id) : null);
    if (next === null) return;
    setLocal(next);
    props.onReorder(next);
  };
  return h(DndContext, {
    sensors,
    collisionDetection: closestCenter,
    onDragEnd,
    accessibility: { screenReaderInstructions: { draggable: 'To reorder, press Space or Enter, move with the arrow keys, then press Space or Enter again. Escape cancels.' } },
  },
  h(SortableContext, {
    items: ids,
    strategy: verticalListSortingStrategy,
    children: h('ul', { className: 'fr-sources', role: 'list', 'aria-label': 'Free router sources' },
      ids.map((id) => h(SortableItem, { key: id, id, label: props.labels[id] ?? id, children: props.items[id] }))),
  }));
}
