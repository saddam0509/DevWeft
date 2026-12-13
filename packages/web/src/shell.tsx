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
import {
  SECTION_GROUPS,
  SECTION_PINNED_FIRST,
  SECTION_PINNED_LAST,
  BOTTOM_BAR_REST,
  type SectionId,
} from './sections.ts';
import { SECTION_LABELS, sectionEyebrow } from './palette.ts';
import { SECTION_ICONS } from './section-icons.ts';
import { BottomBar } from './bottom-bar.ts';
import { ProjectSwitcher } from './project-switcher.ts';
import { registerProject } from './api.ts';
import {
  loadProjects,
  readStoredProject,
  resolveProjectSelection,
  type ProjectRegistrationInput,
  type ProjectSummary,
} from './projects.ts';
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
  // R-H01 / MM-14: DESIGN §06 groups. Headings are landmarks only —
  // they never hide a section; collapsed mode drops the headings and
  // keeps the aria labels on the icon buttons.
  const item = (id: SectionId) => (
    <NavItem key={id} id={id} current={current === id} collapsed={collapsed} onSelect={onSelect} />
  );
  return (
    <nav className="sidebar" data-collapsed={collapsed ? 'true' : 'false'} aria-label="Primary">
      {SECTION_PINNED_FIRST.map(item)}
      {SECTION_GROUPS.map((group) => (
        <div key={group.id} role="group" aria-label={group.label} className="nav-group">
          {collapsed ? null : <p className="nav-group-heading" aria-hidden="true">{group.label}</p>}
          {group.sections.map(item)}
        </div>
      ))}
      {SECTION_PINNED_LAST.map(item)}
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

export function TopBar({
  projects, currentProject, projectsLoading, onSelectProject, onAddProject, onRegisterProject, registerError, registering, registrationInput, onRegistrationChange, projectRegistrationDisabledReason, showAddProjectForm, onCloseAddProjectForm,
  connection, theme, onToggleTheme, onOpenPalette,
}: {
  projects: readonly ProjectSummary[];
  currentProject: string;
  projectsLoading: boolean;
  onSelectProject: (id: string) => void;
  onAddProject: () => void;
  /** Register through the controller (m12 task 1.1); the shell selects only the confirmed row. */
  onRegisterProject: (input: ProjectRegistrationInput) => void;
  /** Verbatim controller refusal for the open form, if any (m12 task 1.1). */
  registerError: string | null;
  /** True while the registration POST is in flight (single-flight). */
  registering: boolean;
  /** Controlled form values — preserved across refusals (m12 task 1.1). */
  registrationInput: ProjectRegistrationInput;
  onRegistrationChange: (input: ProjectRegistrationInput) => void;
  /** Why the register action is unavailable (scope/locked), if it is (m12 task 1.1). */
  projectRegistrationDisabledReason: string | null;
  showAddProjectForm: boolean;
  onCloseAddProjectForm: () => void;
  connection: ConnectionState;
  theme: ThemeName;
  onToggleTheme: () => void;
  onOpenPalette: () => void;
}) {
  const registrationDisabled = projectRegistrationDisabledReason !== null || registering;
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
          className="project-register-form"
          aria-describedby={registerError ? 'project-register-error' : undefined}
          onSubmit={(e) => {
            e.preventDefault();
            if (!registrationDisabled) onRegisterProject(registrationInput);
          }}
        >
          <span className="project-register-field">
            <label htmlFor="project-register-id">Project id</label>
            <input
              id="project-register-id"
              autoFocus
              placeholder="project id"
              value={registrationInput.id}
              disabled={registering}
              onChange={(e) => onRegistrationChange({ ...registrationInput, id: e.target.value })}
            />
          </span>
          <span className="project-register-field">
            <label htmlFor="project-register-path">Repository path</label>
            <input
              id="project-register-path"
              placeholder="/absolute/path/to/repo"
              value={registrationInput.repositoryPath}
              disabled={registering}
              onChange={(e) => onRegistrationChange({ ...registrationInput, repositoryPath: e.target.value })}
            />
          </span>
          <span className="project-register-field">
            <label htmlFor="project-register-branch">Target branch</label>
            <input
              id="project-register-branch"
              placeholder="main"
              value={registrationInput.targetBranch}
              disabled={registering}
              onChange={(e) => onRegistrationChange({ ...registrationInput, targetBranch: e.target.value })}
            />
          </span>
          <button type="submit" className="btn-primary" disabled={registrationDisabled} aria-describedby={projectRegistrationDisabledReason ? 'project-register-scope-note' : undefined}>
            {registering ? 'Registering…' : 'Register project'}
          </button>
          <button type="button" onClick={onCloseAddProjectForm}>Cancel</button>
          {projectRegistrationDisabledReason ? (
            <p id="project-register-scope-note" className="project-register-note" role="note">{projectRegistrationDisabledReason}</p>
          ) : null}
          {registerError ? (
            <p id="project-register-error" className="project-register-error" role="alert">{registerError}</p>
          ) : null}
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
  /**
   * Why project registration is unavailable in this session (no local
   * scope, m12 task 1.1), or null when registration may be offered.
   * Presentation only — the controller still authorises every POST.
   */
  projectRegistrationDisabledReason?: string | null;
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
          {/* R-H01: the More sheet follows the sidebar groups (pinned
              Overview first, groups, pinned About last). BOTTOM_BAR_REST
              membership is unchanged — only the presentation groups. */}
          {[
            ...SECTION_PINNED_FIRST,
            ...SECTION_GROUPS.flatMap((g) => g.sections),
            ...SECTION_PINNED_LAST,
          ]
            .filter((id) => (BOTTOM_BAR_REST as readonly SectionId[]).includes(id))
            .map((id) => {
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
  section, onSelectSection, projectId, onSelectProject, projectRegistrationDisabledReason,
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
  // m12 task 1.1: controlled registration form. Values survive a
  // refusal so the user edits and retries; only a controller-confirmed
  // row (exactly validated in projects.ts) is ever selected.
  const [registrationInput, setRegistrationInput] = useState<ProjectRegistrationInput>({
    id: '',
    repositoryPath: '',
    targetBranch: '',
  });
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);
  const registeringRef = useRef(false);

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
    setRegisterError(null);
    setShowAddProjectForm((v) => !v);
  }, []);

  const closeAddProjectForm = useCallback((): void => {
    setShowAddProjectForm(false);
    setRegisterError(null);
  }, []);

  const handleRegistrationChange = useCallback((input: ProjectRegistrationInput): void => {
    setRegistrationInput(input);
    setRegisterError(null);
  }, []);

  const register = useCallback(async (input: ProjectRegistrationInput): Promise<void> => {
    // Single-flight (m12 task 1.1): a second submit while the POST is
    // pending sends nothing — the form's button is also disabled.
    if (registeringRef.current) return;
    registeringRef.current = true;
    setRegistering(true);
    setRegisterError(null);
    try {
      const result = await registerProject(input);
      if (!result.ok) {
        // Refusal (scope, duplicate, malformed input, network): show
        // the verbatim controller message, keep every field, and
        // select nothing — entered ids are never trusted locally.
        setRegisterError(result.serverMessage ?? result.failure.message);
        return;
      }
      const confirmed = result.value;
      // Merge the canonical row into the registry (dedup by id), then
      // select exactly the returned id. The reconciliation effect
      // above sees the id in the registry and keeps it; a reload that
      // fails afterwards cannot un-confirm this registration.
      setProjects((prev) => [...prev.filter((p) => p.id !== confirmed.id), confirmed]);
      setShowAddProjectForm(false);
      setRegisterError(null);
      setRegistrationInput({ id: '', repositoryPath: '', targetBranch: '' });
      onSelectProject(confirmed.id);
    } finally {
      registeringRef.current = false;
      setRegistering(false);
    }
  }, [onSelectProject]);

  return (
    <div className="app-shell" data-sidebar={collapsed ? 'collapsed' : 'expanded'}>
      {/* M12-01 skip link (WCAG 2.2 Bypass Blocks): first tab stop,
          visually hidden until focused, moves focus to <main>. */}
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <TopBar
        projects={projects}
        currentProject={currentProject}
        projectsLoading={projectsLoading}
        onSelectProject={(id) => { onSelectProject(id); closeAddProjectForm(); }}
        onAddProject={addProject}
        onRegisterProject={(input) => void register(input)}
        registerError={registerError}
        registering={registering}
        registrationInput={registrationInput}
        onRegistrationChange={handleRegistrationChange}
        projectRegistrationDisabledReason={projectRegistrationDisabledReason ?? null}
        showAddProjectForm={showAddProjectForm}
        onCloseAddProjectForm={closeAddProjectForm}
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
      <main id="main-content" className="shell-main" tabIndex={-1}>
        {/* R-H12: one shared eyebrow; Overview renders its own richer one. */}
        {section === 'dashboard' ? null : <p className="overview-eyebrow">{sectionEyebrow(section)}</p>}
        {children}
      </main>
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
