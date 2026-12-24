// Command palette (M9-01, DW-003/DW-021; ADR-041/019/028): a modal
// dialog (focus trap, escape, focus restore, aria-modal) over the
// pure result model in `palette.ts`. Ctrl/Cmd-K opens it; arrow keys
// + Enter operate the list (roving highlight with
// aria-activedescendant); Escape and selection close it. Hand-rolled
// instead of `@radix-ui/react-dialog`: radix's scroll-lock chain
// bundles `tslib` (0BSD), outside the ADR-028 allowlist, and licence
// exceptions are owner-recorded only (design.md D5). No inline
// scripts/styles — overlay and content are styled from the external
// stylesheet, so the strict CSP is untouched.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { paletteIcon } from './section-icons.ts';
import { buildPaletteResults, searchPaletteItems, SEARCH_KIND_LABELS, type PaletteItem } from './palette.ts';
import type { GlobalSearchResult, TaskSummary } from './api.ts';
import { SECTION_LABELS } from './palette.ts';
import { AREA_GROUP_LABELS, type AreaGroup, type SectionId } from './sections.ts';

export interface PaletteActions {
  goToSection: (id: SectionId) => void;
  openTask: (taskId: string) => void;
  toggleTheme: () => void;
  retryView: () => void;
  /** M11-04: opens the New-task dialog on the Tasks view. */
  openNewTask: () => void;
  /** Global search (§4.2): a file hit opens the Files view at its path
   *  (R-U04b project-files listing; no copy-path fallback). */
  openFile: (path: string) => void;
  /** Server search fetcher (read scope); palette debounces the query. */
  searchGlobal: (query: string) => Promise<GlobalSearchResult | null>;
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function CommandPalette({
  open, onOpenChange, tasks, actions, mode, projectId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: readonly TaskSummary[] | null;
  actions: PaletteActions;
  /** 'palette' (Ctrl/Cmd-K) or 'search' (`/` — global search mode). */
  mode?: 'palette' | 'search';
  projectId?: string;
}) {
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const [searchResult, setSearchResult] = useState<GlobalSearchResult | null>(null);
  const [searchState, setSearchState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [searchError, setSearchError] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const returnFocusRef = useRef<Element | null>(null);
  const searchSeqRef = useRef(0);
  const searchMode = mode === 'search';

  const results = useMemo(
    () => buildPaletteResults({ query, tasks, projectId, search: searchResult, searchMode }),
    [query, tasks, projectId, searchResult, searchMode],
  );

  // Global search (§4.2): debounce the typed query into one server
  // call (aborted by sequence number so stale results never render).
  useEffect(() => {
    const q = query.trim();
    if (!open || q === '' || projectId === undefined || projectId === '') {
      setSearchResult(null);
      setSearchState('idle');
      return undefined;
    }
    setSearchState('loading');
    const seq = ++searchSeqRef.current;
    const timer = setTimeout(() => {
      void actions.searchGlobal(q).then((res) => {
        if (searchSeqRef.current !== seq) return;
        if (res === null) {
          setSearchState('error');
          setSearchError('Search is unavailable right now.');
          setSearchResult(null);
        } else {
          setSearchState('idle');
          setSearchResult(res);
        }
      }).catch(() => {
        if (searchSeqRef.current !== seq) return;
        setSearchState('error');
        setSearchError('Search is unavailable right now.');
        setSearchResult(null);
      });
    }, 180);
    return () => clearTimeout(timer);
  }, [query, open, projectId, actions]);

  // R-H12: keep the highlighted row visible so the last sections
  // (Plugins, Settings, About) are reachable by keyboard.
  useEffect(() => {
    document.getElementById(`palette-item-${highlight}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [highlight, results]);

  const close = useCallback(() => {
    onOpenChange(false);
    const target = returnFocusRef.current;
    if (target instanceof HTMLElement) target.focus();
    returnFocusRef.current = null;
  }, [onOpenChange]);

  useEffect(() => {
    if (!open) return undefined;
    returnFocusRef.current = document.activeElement;
    setQuery('');
    setHighlight(0);
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      const target = returnFocusRef.current;
      if (target instanceof HTMLElement) target.focus();
      returnFocusRef.current = null;
    };
  }, [open, close]);

  // Keep Tab inside the dialog while it is open (focus trap).
  const onTabTrap = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const root = dialogRef.current;
    if (!root) return;
    const focusable = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE))
      .filter((el) => !el.hasAttribute('disabled'));
    if (focusable.length === 0) return;
    const first = focusable[0]!;
    const last = focusable[focusable.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const activate = useCallback((item: PaletteItem) => {
    if (item.kind === 'section') {
      actions.goToSection(item.id as SectionId);
    } else if (item.kind === 'task') {
      if (item.id === '__tasks-not-loaded__') {
        actions.goToSection('tasks');
      } else {
        actions.openTask(item.id);
      }
      close();
      return;
    } else if (item.kind === 'search') {
      // §4.2 routing: task opens its sheet; spec navigates to Knowledge;
      // file opens the Files view at its path (R-U04b); agent/provider
      // navigate to their hubs; 501/empty rows are informational only.
      if (item.id.startsWith('__search-')) return;
      const kind = item.searchKind;
      if (kind === 'tasks') {
        actions.openTask(item.id);
      } else if (kind === 'specs') {
        actions.goToSection('knowledge');
      } else if (kind === 'files') {
        if (item.path !== undefined) actions.openFile(item.path);
      } else if (kind === 'agents') {
        actions.goToSection('agents');
      } else if (kind === 'providers') {
        actions.goToSection('providers');
      }
      close();
      return;
    } else if (item.id === 'toggle-theme') {
      actions.toggleTheme();
    } else if (item.id === 'retry-view') {
      actions.retryView();
    } else if (item.id === 'new-task') {
      actions.openNewTask();
    } else if (item.id === 'open-palette') {
      return; // already open
    }
    close();
  }, [actions, close]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((h) => Math.min(results.length - 1, h + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(0, h - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = results[highlight];
      if (item) activate(item);
    }
  };

  if (!open) return null;

  const title = searchMode ? 'Search' : 'Command palette';
  const groupedSearchItems = searchResult !== null ? searchPaletteItems(searchResult) : [];
  const serverStart = results.length - groupedSearchItems.length;

  return (
    <>
      <div className="palette-overlay" onClick={close} aria-hidden="true" />
      <div
        ref={dialogRef}
        className="palette-content br-glass"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={(e) => { onTabTrap(e); onKeyDown(e); }}
      >
        <h2 className="sr-only">{title}</h2>
        <p className="sr-only">
          {searchMode
            ? 'Search tasks, specs, files, agents and providers. Use arrow keys and Enter.'
            : 'Search sections, tasks and actions. Use arrow keys and Enter.'}
        </p>
        <div className="palette-head">
          <Search size={18} aria-hidden="true" />
          <input
            ref={inputRef}
            className="palette-input"
            type="search"
            value={query}
            placeholder={searchMode
              ? 'Search tasks, specs, files, agents, providers…'
              : 'Jump to a section, search tasks, run an action…'}
            aria-label={searchMode ? 'Global search' : 'Command palette search'}
            aria-activedescendant={results[highlight] ? `palette-item-${highlight}` : undefined}
            role="combobox"
            aria-expanded={results.length > 0 ? 'true' : 'false'}
            aria-controls={results.length > 0 ? 'palette-list' : undefined}
            onChange={(e) => { setQuery(e.target.value); setHighlight(0); }}
          />
          <button className="btn btn-ghost btn-icon btn-sm" type="button" aria-label={`Close ${title.toLowerCase()}`} onClick={close}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        {searchState === 'loading' ? <p role="status">Searching…</p> : null}
        {searchState === 'error' ? <p role="alert">{searchError}</p> : null}
        {results.length === 0 && searchState !== 'loading' ? (
          <p role="status">No matches.</p>
        ) : (
          <ul className="palette-list" id="palette-list" role="listbox" aria-label="Results">
            {results.map((item, i) => {
              const isServerRow = i >= serverStart && groupedSearchItems.length > 0;
              const prevItem = results[i - 1];
              const prevGroup = prevItem?.group ?? null;
              // Section-group headings render as non-focusable group labels
              // when the group changes from the previous item. Only real
              // option rows get `palette-item-${i}` ids.
              const headingLabel =
                item.group !== undefined && item.group !== prevGroup
                  ? AREA_GROUP_LABELS[item.group as AreaGroup]
                  : isServerRow && i === serverStart
                    ? `Search results`
                    : null;
              return [
                headingLabel !== null ? (
                  <li key={`__palette-heading-${item.group ?? i}__`} className="palette-group-heading" aria-hidden="true">
                    {headingLabel}
                  </li>
                ) : null,
                <li
                  key={`${item.kind}-${item.id}`}
                  id={`palette-item-${i}`}
                  role="option"
                  aria-selected={i === highlight}
                  className="palette-item"
                  data-highlighted={i === highlight ? 'true' : 'false'}
                  onMouseEnter={() => setHighlight(i)}
                  onClick={() => activate(item)}
                >
                  {(() => { const Icon = paletteIcon(item); return <Icon size={14} aria-hidden="true" />; })()}
                  <span>{item.kind === 'section' ? `${SECTION_LABELS[item.id as SectionId] ?? item.label}` : item.label}</span>
                  {item.kind === 'search' && item.searchKind !== undefined ? (
                    <span className="palette-kind">{SEARCH_KIND_LABELS[item.searchKind]} · {item.detail}</span>
                  ) : (
                    <span className="palette-kind">{item.detail}</span>
                  )}
                </li>,
              ];
            })}
          </ul>
        )}
        {/* WUX-35: a short key-hint bar of its own, below the list instead of a tip over it. */}
        <p className="palette-foot" aria-hidden="true">
          <span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span>
          {searchMode ? null : <span><kbd>/</kbd> search everything</span>}
        </p>
      </div>
    </>
  );
}

