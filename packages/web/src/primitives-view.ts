// Shared visual primitives (web-ui-consistency 2.1–2.5; UF-01/02/03/04):
// JSX-free like the view modules so `node --test` can server-render them.
// One home for the button family helpers, PageHeader placement, the
// Field pattern, the shared ModalDialog and the centred-logo
// EmptyState. The `.tsx` shell imports these too (`primitives.tsx`
// keeps the motion-backed StatTile/Sparkline for the dashboard);
// presentational behaviour (focus trap, Esc, return-focus) is extracted
// from `task-dialog.tsx` into `ModalDialog` below — the palette and
// task sheet conform to the same contract without being rebuilt here.
import { createElement, useEffect, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Copy, Inbox, MoreHorizontal, X, type LucideIcon } from 'lucide-react';
import { captureReturnFocus, deferredRestoreReturnFocus } from './focus-return.ts';

const h = createElement;

// ------------------------------------------------------------------ buttons

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';

/** The one button family (2.1): `btn` base + variant, brand tokens only. */
export function btnClass(variant: ButtonVariant = 'secondary', extra?: string): string {
  const base = `btn btn-${variant}`;
  return extra ? `${base} ${extra}` : base;
}

// ------------------------------------------------------------------ header

export interface PageHeaderProps {
  /** Stable heading id the section aria-labelledby points at. */
  id: string;
  title: string;
  eyebrow?: string;
  /** The page's single top-right primary action (D2); dialog submits stay inside dialogs. */
  primary?: { label: string; onClick: () => void; disabled?: boolean | undefined; title?: string | undefined } | null | undefined;
  /** Optional quiet secondary beside the primary (e.g. Models Refresh). */
  secondary?: { label: string; onClick: () => void; disabled?: boolean | undefined } | null | undefined;
  children?: ReactNode;
  /** 1 on a standalone page; 2 (default) for a tab page under its area's h1. */
  level?: 1 | 2;
}

/** Eyebrow + title left, single primary action top-right (D2/2.2). */
export function PageHeader({ id, title, eyebrow, primary = null, secondary = null, children, level = 2 }: PageHeaderProps): ReactElement {
  const right: ReactNode[] = [];
  if (secondary) {
    right.push(h('button', {
      key: 'secondary', type: 'button', className: btnClass('secondary'),
      disabled: secondary.disabled ?? false, onClick: secondary.onClick,
    }, secondary.label));
  }
  if (primary) {
    right.push(h('button', {
      key: 'primary', type: 'button', className: btnClass('primary'),
      disabled: primary.disabled ?? false,
      title: primary.title,
      onClick: primary.onClick,
    }, primary.label));
  }
  return h('div', { className: 'page-header' },
    h('div', { className: 'page-header-title' },
      eyebrow ? h('p', { key: 'eyebrow', className: 'page-header-eyebrow' }, eyebrow) : null,
      h(level === 1 ? 'h1' : 'h2', { key: 'title', id, className: 'page-title' }, title),
      children ?? null),
    right.length > 0 ? h('div', { key: 'actions', className: 'page-header-primary' }, right) : null);
}

// ------------------------------------------------------------------ field

export interface FieldProps {
  id: string;
  label: string;
  value?: string | undefined;
  type?: string | undefined;
  required?: boolean | undefined;
  hint?: string | undefined;
  error?: string | null | undefined;
  placeholder?: string | undefined;
  autoComplete?: string | undefined;
  readOnly?: boolean | undefined;
  rows?: number | undefined;
  disabled?: boolean | undefined;
  onChange?: ((value: string) => void) | undefined;
  /** Render a textarea instead of an input when rows is set. */
  multiline?: boolean | undefined;
  /** Render a <select> with these options instead of an input. */
  options?: readonly string[] | undefined;
}

/**
 * The one field pattern (D3/2.3): label above, hint below, field-attached
 * `role="alert"` error referenced by `aria-describedby`. Focus-first-invalid
 * is the caller's submit handler: focus the first control whose error shows
 * (see `focusFirstInvalid`).
 */
export function Field(props: FieldProps): ReactElement {
  const { id, label, value, type = 'text', required = false, hint, error, placeholder, autoComplete, readOnly = false, rows = 4, disabled = false, onChange, multiline = false, options } = props;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;
  const controlProps = {
    id,
    value: value ?? '',
    disabled,
    readOnly,
    placeholder,
    autoComplete,
    required,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
    onChange: onChange
      ? (e: { target: { value: string } }) => onChange(e.target.value)
      : undefined,
  };
  const children: ReactNode[] = [
    h('label', { key: 'label', htmlFor: id, className: 'field-label' }, label, required ? h('span', { key: 'req', className: 'field-required', 'aria-hidden': 'true' }, ' *') : null),
    options !== undefined
      ? h('select', { key: 'control', id, value: value ?? '', disabled, required, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy, onChange: controlProps.onChange },
          options.map((o) => h('option', { key: o, value: o }, o)))
      : multiline
        ? h('textarea', { key: 'control', ...controlProps, rows })
        : h('input', { key: 'control', ...controlProps, type }),
  ];
  if (hint) children.push(h('p', { key: 'hint', id: hintId, className: 'field-hint' }, hint));
  if (error) children.push(h('p', { key: 'error', id: errorId, className: 'field-error', role: 'alert' }, error));
  return h('div', { className: 'field' }, children);
}

/** Focus the first `[aria-invalid="true"]` control under `root` (D3). */
export function focusFirstInvalid(root: { querySelector?: (sel: string) => { focus?: () => void } | null }): boolean {
  const el = root.querySelector?.('[aria-invalid="true"]');
  if (el?.focus) { el.focus(); return true; }
  return false;
}

// ------------------------------------------------------------------ modal

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export interface ModalDialogProps {
  /** Id of the heading element inside the dialog (aria-labelledby). */
  labelledBy: string;
  title: string;
  onClose: () => void;
  /** JSX-free callers pass children as additional createElement args. */
  children?: ReactNode;
  /** Render the dialog body as a <form> with this submit handler. */
  onSubmit?: ((e: { preventDefault: () => void }) => void) | undefined;
  className?: string | undefined;
}

/**
 * Shared modal (D4/2.4), extracted from `task-dialog.tsx`: focus moves
 * in on open, Tab traps, Escape closes without saving, focus returns
 * to the opener on unmount, overlay click closes. Refusals keep values
 * because the caller keeps the form state — this component never
 * clears fields; secret clearing stays with the container.
 */
export function ModalDialog({ labelledBy, title, onClose, children, onSubmit, className }: ModalDialogProps): ReactElement {
  const rootRef = useRef<HTMLElement | null>(null);
  const returnRef = useRef<unknown>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    returnRef.current = captureReturnFocus(document as unknown as { activeElement?: never });
    const root = rootRef.current;
    const focusables = root
      ? Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.hasAttribute('disabled'))
      : [];
    const first = focusables[0];
    if (first) first.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !root) return;
      const els = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE))
        .filter((el) => !el.hasAttribute('disabled'));
      if (els.length === 0) return;
      const head = els[0]!;
      const tail = els[els.length - 1]!;
      if (e.shiftKey && document.activeElement === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      const target = returnRef.current as HTMLElement | null;
      returnRef.current = null;
      if (target) deferredRestoreReturnFocus(target, null, document);
    };
  }, []);

  const body = onSubmit
    ? h('form', {
        ref: (el: HTMLFormElement | null) => { rootRef.current = el; },
        className: `modal-dialog-content ${className ?? ''}`.trim(),
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': labelledBy,
        onSubmit: (e: { preventDefault: () => void }) => { e.preventDefault(); onSubmit(e); },
      },
        h('div', { className: 'sheet-head' },
          h('h2', { id: labelledBy }, title),
          h('button', { type: 'button', 'aria-label': `Close ${title.toLowerCase()} dialog`, className: 'sheet-close', onClick: onClose },
            h(X as never, { size: 18, 'aria-hidden': 'true' }))),
        children)
    : h('div', {
        ref: (el: HTMLDivElement | null) => { rootRef.current = el; },
        className: `modal-dialog-content ${className ?? ''}`.trim(),
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': labelledBy,
      },
        h('div', { className: 'sheet-head' },
          h('h2', { id: labelledBy }, title),
          h('button', { type: 'button', 'aria-label': `Close ${title.toLowerCase()} dialog`, className: 'sheet-close', onClick: onClose },
            h(X as never, { size: 18, 'aria-hidden': 'true' }))),
        children);

  return h('div', { className: 'sheet-root modal-dialog-root' },
    h('div', { className: 'sheet-overlay', 'aria-hidden': 'true', onClick: onClose }),
    body);
}

/** Non-form host alias kept for callers that render their own <form> inside. */
export function ModalDialogView(props: ModalDialogProps): ReactElement {
  return h(ModalDialog, props);
}

// ------------------------------------------------------------------ empty

export interface EmptyStateViewProps {
  message: string;
  /** Optional one-line body under the title. */
  body?: string;
  hint?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Lucide icon in the tinted circle (default Inbox). Never the brand logo (WUX-27). */
  icon?: LucideIcon;
}

/**
 * The one empty state (WUX-27): a 20 px icon in a 40 px tinted circle,
 * a short title, an optional muted body, an optional CLI hint as a
 * copyable code block, and at most one primary action.
 */
export function EmptyStateView({ message, body, hint, actionLabel, onAction, icon }: EmptyStateViewProps): ReactElement {
  return h('div', { className: 'empty-state', role: 'status' },
    h('span', { className: 'empty-icon', 'aria-hidden': 'true' }, h((icon ?? Inbox) as never, { size: 20 })),
    h('p', { className: 'empty-title' }, message),
    body ? h('p', { key: 'body', className: 'empty-body' }, body) : null,
    hint ? h(CodeHint, { key: 'hint', text: hint }) : null,
    actionLabel && onAction
      ? h('button', { key: 'action', type: 'button', className: btnClass('primary'), onClick: onAction }, actionLabel)
      : null);
}

/** A copyable command (WUX-27/53): mono block + Copy button. */
export function CodeHint({ text }: { text: string }): ReactElement {
  const [copied, setCopied] = useState(false);
  return h('div', { className: 'code-hint empty-hint' },
    h('code', null, text),
    h('button', {
      type: 'button',
      className: btnClass('ghost', 'btn-sm btn-icon'),
      'aria-label': copied ? 'Copied' : `Copy ${text}`,
      title: copied ? 'Copied' : 'Copy',
      onClick: () => {
        void navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => {});
      },
    }, h(Copy as never, { size: 14, 'aria-hidden': 'true' })));
}

/**
 * Shared code block (web-visual-polish): dark mono panel with a
 * language label, a Copy button and its own horizontal scroll, so long
 * lines never widen the page. Text renders as a React text node (inert).
 */
export function CodeBlock({ code, language, label }: { code: string; language?: string | undefined; label?: string | undefined }): ReactElement {
  const [copied, setCopied] = useState(false);
  return h('figure', { className: 'code-block', 'aria-label': label ?? (language ? `${language} code` : 'Code') },
    h('figcaption', { className: 'code-block-head' },
      h('span', { className: 'code-block-lang' }, language ?? 'text'),
      h('button', {
        type: 'button',
        className: btnClass('ghost', 'btn-sm code-block-copy'),
        'aria-label': copied ? 'Copied' : 'Copy code',
        onClick: () => {
          void navigator.clipboard?.writeText(code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => {});
        },
      }, h(Copy as never, { size: 12, 'aria-hidden': 'true' }), copied ? 'Copied' : 'Copy')),
    h('pre', { className: 'code-block-body', tabIndex: 0 }, h('code', null, code)));
}

/** Segmented control (review §2): time ranges and small filters. */
export function SegmentedControl<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}): ReactElement {
  return h('div', { className: 'segmented', role: 'radiogroup', 'aria-label': label },
    options.map((o) => h('button', {
      key: o.value,
      type: 'button',
      role: 'radio',
      'aria-checked': o.value === value ? 'true' : 'false',
      className: o.value === value ? 'segmented-item selected' : 'segmented-item',
      onClick: () => onChange(o.value),
    }, o.label)));
}

// ------------------------------------------------------------------ kebab

export interface RowMenuItem {
  label: string;
  onSelect?: () => void;
  disabled?: boolean;
  /** Reason shown as title + visible text when disabled (D9b). */
  reason?: string;
  destructive?: boolean;
}

export interface RowMenuProps {
  /** Accessible name for the kebab button. */
  label: string;
  open: boolean;
  items: readonly RowMenuItem[];
  /** Disable the whole menu (e.g. in-flight command) — items keep visible reasons. */
  disabled?: boolean;
  onToggle?: () => void;
  onClose?: () => void;
}

/**
 * Generalised row kebab (D6): trailing ⋯ button, `aria-haspopup="menu"`,
 * menuitems disabled with `title` reason, Esc closes and refocuses the
 * button. Behaviour mirrors the tasks-page reference (`lc-menu`).
 */
export function RowMenu({ label, open, items, disabled = false, onToggle, onClose }: RowMenuProps): ReactElement | null {
  const wrapRef = useRef<HTMLSpanElement | null>(null);
  const [place, setPlace] = useState<{ top: number; right: number; up: boolean } | null>(null);
  // Anchor the opaque popover to the trigger with fixed positioning so
  // table overflow never clips it to a sliver (WUX-04). Measured after
  // layout; flips upward near the viewport bottom.
  useLayoutEffect(() => {
    if (!open) { setPlace(null); return; }
    const btn = wrapRef.current?.querySelector('button');
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    const up = r.bottom + 240 > window.innerHeight;
    setPlace({ top: up ? r.top - 4 : r.bottom + 4, right: Math.max(8, window.innerWidth - r.right), up });
  }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e: PointerEvent): void => {
      if (wrapRef.current && e.target instanceof Node && !wrapRef.current.contains(e.target)) onClose?.();
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') { onClose?.(); wrapRef.current?.querySelector<HTMLElement>('button')?.focus(); }
    };
    const onScroll = (): void => onClose?.();
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    // Focus the first enabled item for keyboard users.
    const first = wrapRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])');
    first?.focus();
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, onClose]);
  // Never render an empty menu (review §2, WUX-04).
  if (items.length === 0) return null;
  const menuItems = items.map((item, i) =>
    h('button', {
      key: `${item.label}-${i}`,
      type: 'button',
      role: 'menuitem',
      className: item.destructive ? 'lc-menu-item lc-destructive' : 'lc-menu-item',
      disabled: disabled || item.disabled === true,
      title: item.disabled ? item.reason : undefined,
      onClick: (e: { stopPropagation: () => void }) => {
        e.stopPropagation();
        if (!disabled && !item.disabled) { item.onSelect?.(); onClose?.(); }
      },
    }, h('span', { className: 'lc-menu-label' }, item.label),
    item.disabled && item.reason ? h('span', { className: 'lc-menu-reason' }, item.reason) : null));
  const onMenuKey = (e: { key: string; preventDefault: () => void; stopPropagation: () => void; currentTarget: HTMLElement }): void => {
    if (e.key === 'Escape') { e.stopPropagation(); onClose?.(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const els = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])'));
    const at = els.indexOf(document.activeElement as HTMLElement);
    const next = els[(at + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length];
    next?.focus();
  };
  return h('span', { className: 'lc-menu-wrap row-menu', ref: wrapRef },
    h('button', {
      type: 'button',
      className: btnClass('ghost', 'btn-sm btn-icon lc-menu-button'),
      disabled,
      'aria-haspopup': 'menu',
      'aria-expanded': open ? 'true' : 'false',
      'aria-label': label,
      title: label,
      onClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); onToggle?.(); },
    }, h(MoreHorizontal as never, { size: 16, 'aria-hidden': 'true' })),
    open
      ? h('div', {
          className: place?.up ? 'lc-menu menu-popover menu-up' : 'lc-menu menu-popover',
          role: 'menu',
          'aria-label': label,
          style: place ? { top: place.top, right: place.right } : { visibility: 'hidden' },
          onClick: (e: { stopPropagation: () => void }) => e.stopPropagation(),
          onKeyDown: onMenuKey,
        }, menuItems)
      : null);
}
