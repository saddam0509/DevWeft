// App shell (M9-01, DW-003/DW-021; ADR-041/019/018; premium
// correction 1): collapsible sidebar, phone bottom bar (five primary
// items + a More sheet), topbar with a project dropdown switcher,
// connection pill, theme toggle and a palette trigger showing the
// ⌘K/Ctrl-K hint, skeleton loaders and the toast stack. On phones
// the header is compact — logo, project switcher and an overflow
// menu carrying the connection pill, search and theme toggle.
// Same-origin, inert content only; the strict CSP is untouched (no
// inline style/script — motion animates transform and opacity only).
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Command,
  MoreHorizontal,
  Moon,
  Sun,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { SECTION_IDS, BOTTOM_BAR_REST, type SectionId } from './sections.ts';
import { SECTION_LABELS } from './palette.ts';
import { SECTION_ICONS } from './section-icons.ts';
import { BottomBar } from './bottom-bar.ts';
import { ProjectSwitcher } from './project-switcher.ts';
import { loadProjects, readStoredProject, resolveProjectSelection, type ProjectSummary } from './projects.ts';
import { initialTheme, nextTheme, storeTheme, type ThemeName } from './theme.ts';

export { SECTION_ICONS };

const SIDEBAR_KEY = 'devweft-sidebar-collapsed';

export type ConnectionState = 'online' | 'unreachable' | 'checking';

export interface ToastItem {
  id: number;
  text: string;
}

let toastSeq = 0;

function readCollapsed(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(SIDEBAR_KEY) === 'true';
  } catch {
    return false;
  }
}

function NavItem({
  id, current, collapsed, onSelect,
}: {
  id: SectionId;
  current: boolean;
  collapsed?: boolean;
  onSelect: (id: SectionId) => void;
}) {
  const Icon = SECTION_ICONS[id];
  const label = SECTION_LABELS[id];
  return (
    <button
      type="button"
      className="nav-item"
      aria-current={current ? 'page' : undefined}
      aria-label={collapsed ? label : undefined}
      title={collapsed ? label : undefined}
      onClick={() => onSelect(id)}
    >
      <Icon size={18} aria-hidden="true" />
      {collapsed ? null : <span className="nav-label">{label}</span>}
    </button>
  );
}

export function Sidebar({
  current, collapsed, onToggleCollapse, onSelect,
}: {
  current: SectionId;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelect: (id: SectionId) => void;
}) {
  return (
    <nav className="sidebar" data-collapsed={collapsed ? 'true' : 'false'} aria-label="Primary">
      {SECTION_IDS.map((id) => (
        <NavItem key={id} id={id} current={current === id} collapsed={collapsed} onSelect={onSelect} />
      ))}
      <button
        type="button"
        className="nav-item collapse-toggle"
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        onClick={onToggleCollapse}
      >
        {collapsed ? <ChevronRight size={18} aria-hidden="true" /> : <ChevronLeft size={18} aria-hidden="true" />}
        {collapsed ? null : <span className="nav-label">Collapse</span>}
      </button>
    </nav>
  );
}

export function ConnectionPill({ state }: { state: ConnectionState }) {
  const Icon = state === 'unreachable' ? WifiOff : Wifi;
  const label = state === 'online' ? 'Connected' : state === 'unreachable' ? 'Controller unreachable' : 'Checking connection';
  return (
    <span className="connection-pill" data-state={state} role="status" aria-label={`Connection: ${label}`}>
      <Icon size={14} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function ThemeToggle({
  theme, onToggle,
}: {
  theme: ThemeName;
  onToggle: () => void;
}) {
  const Icon = theme === 'dark' ? Sun : Moon;
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      aria-pressed={theme === 'dark'}
      onClick={onToggle}
    >
      <Icon size={16} aria-hidden="true" /> {theme === 'dark' ? 'Light' : 'Dark'}
    </button>
  );
}

/**
 * Phone header overflow menu (correction 1): the compact header
 * (logo, project switcher, overflow) carries the connection pill,
 * palette trigger and theme toggle here. CSS shows it only ≤720 px;
 * the desktop topbar keeps the inline controls.
 */
function HeaderOverflow({
  connection, theme, onToggleTheme, onOpenPalette,
}: {
  connection: ConnectionState;
  theme: ThemeName;
  onToggleTheme: () => void;
  onOpenPalette: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e: PointerEvent): void => {
      const root = rootRef.current;
      if (root && e.target instanceof Node && !root.contains(e.target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="header-overflow" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        aria-label="More header actions"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="header-overflow-menu"
        onClick={() => setOpen((v) => !v)}
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>
      {open ? (
        <div id="header-overflow-menu" role="menu" aria-label="Header actions" className="dropdown-menu header-overflow-menu">
          <ConnectionPill state={connection} />
          <button
            type="button"
            role="menuitem"
            className="dropdown-item"
            onClick={() => { setOpen(false); onOpenPalette(); }}
          >
            <Command size={15} aria-hidden="true" /> Search <span className="palette-kbd">⌘K</span>
          </button>
          <ThemeToggle theme={theme} onToggle={() => { onToggleTheme(); setOpen(false); }} />
        </div>
      ) : null}
    </div>
  );
}

/** Fixed aurora background layer (correction 1). */
export function AuroraLayer() {
  return (
    <div className="aurora-layer" aria-hidden="true">
      <div className="aurora-blob aurora-violet" />
      <div className="aurora-blob aurora-teal" />
    </div>
  );
}

export function TopBar({
  projects, currentProject, projectsLoading, onSelectProject, onAddProject, onSubmitNewProject, showAddProjectForm,
  connection, theme, onToggleTheme, onOpenPalette,
}: {
  projects: readonly ProjectSummary[];
  currentProject: string;
  projectsLoading: boolean;
  onSelectProject: (id: string) => void;
  onAddProject: () => void;
  onSubmitNewProject: (id: string) => void;
  showAddProjectForm: boolean;
  connection: ConnectionState;
  theme: ThemeName;
  onToggleTheme: () => void;
  onOpenPalette: () => void;
}) {
  const newProjectRef = useRef<HTMLInputElement | null>(null);
  return (
    <header className="topbar">
      <h1>DevWeft</h1>
      <ProjectSwitcher
        projects={projects}
        current={currentProject}
        loading={projectsLoading}
        onSelect={onSelectProject}
        onAddProject={onAddProject}
      />
      {showAddProjectForm ? (
        <form
          className="project-switcher"
          onSubmit={(e) => {
            e.preventDefault();
            const id = newProjectRef.current?.value.trim();
            if (id) onSubmitNewProject(id);
          }}
        >
          <label htmlFor="project-id">Project</label>
          <input id="project-id" ref={newProjectRef} autoFocus placeholder="project id" />
          <button type="submit">Load project</button>
        </form>
      ) : null}
      <ConnectionPill state={connection} />
      <button type="button" className="palette-trigger" onClick={onOpenPalette} aria-label="Open command palette (Control K)">
        <Command size={14} aria-hidden="true" /> Search{' '}
        <span className="palette-kbd" aria-hidden="true">⌘K</span>
        <span className="sr-only">Shortcut: Control or Command plus K</span>
      </button>
      <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      <HeaderOverflow
        connection={connection}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onOpenPalette={onOpenPalette}
      />
    </header>
  );
}

export function SkeletonRows({ count = 3, label }: { count?: number; label: string }) {
  // M11-02: the loading label must sit OUTSIDE the aria-hidden
  // decoration — inside it, assistive tech never reaches the status.
  return (
    <>
      <div aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="skeleton skeleton-row" />
        ))}
      </div>
      <span className="sr-only" role="status">{label}</span>
    </>
  );
}

export function ToastStack({ toasts }: { toasts: readonly ToastItem[] }) {
  if (toasts.length === 0) return null;
  // M11-02: toasts carry save/load notices, so they must announce —
  // a polite live region that never moves focus (no focusable
  // content inside). Previously aria-hidden: visual-only feedback.
  return (
    <div className="toast-stack" role="status" aria-live="polite" aria-label="Notifications">
      {toasts.map((t) => (
        <div key={t.id} className="toast">{t.text}</div>
      ))}
    </div>
  );
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const push = useCallback((text: string) => {
    const id = ++toastSeq;
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    const timer = setTimeout(() => {
      timers.current.delete(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
    timers.current.set(id, timer);
  }, []);
  useEffect(() => {
    const map = timers.current;
    return () => { for (const t of map.values()) clearTimeout(t); };
  }, []);
  return { toasts, push };
}

export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsed);
  const toggle = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        if (typeof localStorage !== 'undefined') localStorage.setItem(SIDEBAR_KEY, String(next));
      } catch { /* private mode: state still applies for the session */ }
      return next;
    });
  }, []);
  return { collapsed, toggle };
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemeName>(() => initialTheme());
  const toggle = useCallback(() => {
    setTheme((prev) => {
      const next = nextTheme(prev);
      storeTheme(next);
      return next;
    });
  }, []);
  return { theme, toggle, setTheme };
}

export interface AppShellProps {
  section: SectionId;
  onSelectSection: (id: SectionId) => void;
  /** Loaded project id (the Tasks/Approvals views read this project). */
  projectId: string;
  onSelectProject: (id: string) => void;
  connection: ConnectionState;
  onOpenPalette: () => void;
  /** Theme state lifted to App so the palette's toggle shares one path. */
  theme?: ThemeName;
  onToggleTheme?: () => void;
  children: ReactNode;
}

const SHEET_FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Right-side sheet listing the sections the bottom bar does not show. */
export function MoreSheet({
  current, onSelect, onClose, onOpenPalette,
}: {
  current: SectionId;
  onSelect: (id: SectionId) => void;
  onClose: () => void;
  onOpenPalette: () => void;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const returnFocusRef = useRef<Element | null>(null);

  useEffect(() => {
    returnFocusRef.current = document.activeElement;
    const root = rootRef.current;
    root?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      // M11-02: aria-modal="true" must hold focus — trap Tab inside
      // the sheet exactly like the palette and the task sheet do,
      // instead of tabbing into the page behind the overlay.
      if (e.key !== 'Tab' || !root) return;
      const els = Array.from(root.querySelectorAll<HTMLElement>(SHEET_FOCUSABLE))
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
      const target = returnFocusRef.current;
      if (target instanceof HTMLElement) target.focus();
      returnFocusRef.current = null;
    };
  }, [onClose]);

  return (
    <div ref={rootRef}>
      <div className="sheet-overlay" aria-hidden="true" onClick={onClose} />
      <div className="sheet-content" role="dialog" aria-modal="true" aria-labelledby="more-sheet-heading">
        <div className="sheet-head">
          <h2 id="more-sheet-heading">More</h2>
          <button type="button" className="sheet-close" aria-label="Close more menu" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <ul className="more-sheet-list">
          {BOTTOM_BAR_REST.map((id) => {
            const Icon = SECTION_ICONS[id];
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-current={current === id ? 'page' : undefined}
                  onClick={() => { onSelect(id); onClose(); }}
                >
                  <Icon size={18} aria-hidden="true" /> {SECTION_LABELS[id]}
                </button>
              </li>
            );
          })}
          <li>
            <button type="button" onClick={() => { onClose(); onOpenPalette(); }}>
              <Command size={18} aria-hidden="true" /> Search <span className="palette-kbd">⌘K</span>
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}

export function AppShell({
  section, onSelectSection, projectId, onSelectProject,
  connection, onOpenPalette, theme: themeProp, onToggleTheme: onToggleThemeProp,
  children,
}: AppShellProps) {
  const { collapsed, toggle: toggleCollapsed } = useSidebarCollapsed();
  const internal = useTheme();
  const theme = themeProp ?? internal.theme;
  const toggleTheme = onToggleThemeProp ?? internal.toggle;
  const [moreOpen, setMoreOpen] = useState(false);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [showAddProjectForm, setShowAddProjectForm] = useState(false);

  const reloadProjects = useCallback(async (): Promise<void> => {
    setProjectsLoading(true);
    const result = await loadProjects();
    setProjectsLoading(false);
    if (result.ok) setProjects(result.projects);
    // Failure keeps the current project selectable via Add — never a
    // fabricated registry. The connection pill already says unreachable.
  }, []);

  useEffect(() => { void reloadProjects(); }, [reloadProjects]);

  // Correction 3: keep the selection inside the registry whenever the
  // list (re)loads — remembered-valid stays, stale falls back to the
  // first project, empty registry clears to '' ("No projects yet").
  // Never selects an id that isn't registered; re-checks on every
  // registry change, not only at first load.
  useEffect(() => {
    if (projectsLoading) return;
    const resolved = resolveProjectSelection(
      projectId && projectId !== '' ? projectId : readStoredProject(),
      projects,
    );
    if (resolved !== projectId) onSelectProject(resolved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, projectsLoading]);

  const currentProject = projectId;
  const addProject = useCallback((): void => {
    setShowAddProjectForm((v) => !v);
  }, []);

  return (
    <div className="app-shell" data-sidebar={collapsed ? 'collapsed' : 'expanded'}>
      {/* M12-01 skip link (WCAG 2.2 Bypass Blocks): first tab stop,
          visually hidden until focused, moves focus to <main>. */}
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <AuroraLayer />
      <TopBar
        projects={projects}
        currentProject={currentProject}
        projectsLoading={projectsLoading}
        onSelectProject={(id) => { onSelectProject(id); setShowAddProjectForm(false); }}
        onAddProject={addProject}
        onSubmitNewProject={(id) => { onSelectProject(id); setShowAddProjectForm(false); }}
        showAddProjectForm={showAddProjectForm}
        connection={connection}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenPalette={onOpenPalette}
      />
      <Sidebar
        current={section}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapsed}
        onSelect={onSelectSection}
      />
      <main id="main-content" className="shell-main" tabIndex={-1}>{children}</main>
      <BottomBar current={section} onSelect={onSelectSection} onMore={() => setMoreOpen(true)} moreOpen={moreOpen} />
      {moreOpen ? (
        <MoreSheet
          current={section}
          onSelect={onSelectSection}
          onClose={() => setMoreOpen(false)}
          onOpenPalette={onOpenPalette}
        />
      ) : null}
    </div>
  );
}
